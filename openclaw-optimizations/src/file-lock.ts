/**
 * File Lock for Cron Scheduler
 *
 * Cross-platform file locking mechanism to prevent concurrent cron ticks.
 * Inspired by Hermes Agent's file lock implementation.
 */

import * as fs from 'fs';
import * as path from 'path';

// ============================================================================
// Types
// ============================================================================

export interface FileLockOptions {
  lockDir: string;
  lockFileName?: string;
  timeout?: number; // Timeout in milliseconds
}

export interface LockResult {
  acquired: boolean;
  lockFile?: string;
  error?: string;
}

// ============================================================================
// File Lock
// ============================================================================

export class FileLock {
  private lockDir: string;
  private lockFileName: string;
  private lockFilePath: string;
  private lockFd?: number;
  private timeout: number;
  private acquired: boolean = false;

  constructor(options: FileLockOptions) {
    this.lockDir = options.lockDir;
    this.lockFileName = options.lockFileName || '.tick.lock';
    this.lockFilePath = path.join(this.lockDir, this.lockFileName);
    this.timeout = options.timeout || 30000; // 30 seconds default

    // Ensure lock directory exists
    if (!fs.existsSync(this.lockDir)) {
      try {
        fs.mkdirSync(this.lockDir, { recursive: true });
      } catch (error) {
        console.error(`Failed to create lock directory: ${this.lockDir}`, error);
      }
    }
  }

  /**
   * Acquire the file lock.
   * Returns true if lock was acquired, false otherwise.
   */
  acquire(): LockResult {
    if (this.acquired) {
      return {
        acquired: true,
        lockFile: this.lockFilePath,
      };
    }

    try {
      // Try to open the file with exclusive access
      const fd = fs.openSync(this.lockFilePath, 'wx');

      // Write PID to the lock file
      const pid = process.pid;
      fs.writeSync(fd, pid.toString());

      this.lockFd = fd;
      this.acquired = true;

      return {
        acquired: true,
        lockFile: this.lockFilePath,
      };
    } catch (error: any) {
      if (error.code === 'EEXIST') {
        // Lock file already exists, check if it's stale
        if (this.isLockStale()) {
          // Lock is stale, try to remove and acquire
          try {
            fs.unlinkSync(this.lockFilePath);
            return this.acquire(); // Retry
          } catch (unlinkError) {
            return {
              acquired: false,
              error: `Failed to remove stale lock: ${unlinkError}`,
            };
          }
        }

        return {
          acquired: false,
          error: 'Lock already held by another process',
        };
      }

      return {
        acquired: false,
        error: `Failed to acquire lock: ${error.message}`,
      };
    }
  }

  /**
   * Release the file lock.
   */
  release(): void {
    if (!this.acquired) {
      return;
    }

    try {
      if (this.lockFd !== undefined) {
        fs.closeSync(this.lockFd);
        this.lockFd = undefined;
      }

      // Remove the lock file
      if (fs.existsSync(this.lockFilePath)) {
        fs.unlinkSync(this.lockFilePath);
      }

      this.acquired = false;
    } catch (error) {
      console.error(`Failed to release lock: ${error}`);
    }
  }

  /**
   * Check if the lock is stale (older than timeout).
   */
  private isLockStale(): boolean {
    try {
      const stats = fs.statSync(this.lockFilePath);
      const now = Date.now();
      const lockAge = now - stats.mtimeMs;

      return lockAge > this.timeout;
    } catch (error) {
      // If we can't stat the file, assume it's stale
      return true;
    }
  }

  /**
   * Check if the lock is currently held.
   */
  isLocked(): boolean {
    if (!fs.existsSync(this.lockFilePath)) {
      return false;
    }

    // Check if lock is stale
    if (this.isLockStale()) {
      return false;
    }

    return true;
  }

  /**
   * Get information about the current lock holder.
   */
  getLockInfo(): { pid?: number; age?: number; stale: boolean } | null {
    if (!fs.existsSync(this.lockFilePath)) {
      return null;
    }

    try {
      const stats = fs.statSync(this.lockFilePath);
      const content = fs.readFileSync(this.lockFilePath, 'utf-8');
      const pid = parseInt(content.trim(), 10);
      const now = Date.now();
      const age = now - stats.mtimeMs;
      const stale = age > this.timeout;

      return {
        pid: isNaN(pid) ? undefined : pid,
        age,
        stale,
      };
    } catch (error) {
      return null;
    }
  }

  /**
   * Clean up stale locks.
   */
  static cleanupStaleLocks(lockDir: string, timeout: number = 30000): void {
    if (!fs.existsSync(lockDir)) {
      return;
    }

    try {
      const files = fs.readdirSync(lockDir);
      const now = Date.now();

      for (const file of files) {
        if (file.endsWith('.lock')) {
          const filePath = path.join(lockDir, file);
          try {
            const stats = fs.statSync(filePath);
            const age = now - stats.mtimeMs;

            if (age > timeout) {
              console.log(`Removing stale lock: ${filePath}`);
              fs.unlinkSync(filePath);
            }
          } catch (error) {
            console.error(`Failed to check lock ${filePath}:`, error);
          }
        }
      }
    } catch (error) {
      console.error(`Failed to cleanup stale locks:`, error);
    }
  }
}

// ============================================================================
// Async File Lock Wrapper
// ============================================================================

/**
 * Async wrapper for file lock with automatic cleanup.
 */
export class AsyncFileLock {
  private lock: FileLock;
  private cleanupOnExit: boolean;

  constructor(options: FileLockOptions, cleanupOnExit: boolean = true) {
    this.lock = new FileLock(options);
    this.cleanupOnExit = cleanupOnExit;

    if (this.cleanupOnExit) {
      this.setupExitHandlers();
    }
  }

  /**
   * Acquire the lock asynchronously.
   */
  async acquire(): Promise<LockResult> {
    return this.lock.acquire();
  }

  /**
   * Release the lock asynchronously.
   */
  async release(): Promise<void> {
    this.lock.release();
  }

  /**
   * Execute a function with the lock held.
   */
  async withLock<T>(fn: () => Promise<T>): Promise<T> {
    const result = this.lock.acquire();

    if (!result.acquired) {
      throw new Error(result.error || 'Failed to acquire lock');
    }

    try {
      return await fn();
    } finally {
      this.lock.release();
    }
  }

  /**
   * Setup exit handlers to release lock on process exit.
   */
  private setupExitHandlers(): void {
    const cleanup = () => {
      this.lock.release();
    };

    process.on('exit', cleanup);
    process.on('SIGINT', cleanup);
    process.on('SIGTERM', cleanup);
    process.on('uncaughtException', cleanup);
  }
}

// ============================================================================
// Factory
// ============================================================================

/**
 * Create a file lock for cron scheduler.
 */
export function createCronLock(hermesHome: string): FileLock {
  const lockDir = path.join(hermesHome, 'cron');
  return new FileLock({
    lockDir,
    lockFileName: '.tick.lock',
    timeout: 30000, // 30 seconds
  });
}

/**
 * Create an async file lock for cron scheduler.
 */
export function createAsyncCronLock(hermesHome: string, cleanupOnExit: boolean = true): AsyncFileLock {
  const lockDir = path.join(hermesHome, 'cron');
  return new AsyncFileLock(
    {
      lockDir,
      lockFileName: '.tick.lock',
      timeout: 30000, // 30 seconds
    },
    cleanupOnExit
  );
}
