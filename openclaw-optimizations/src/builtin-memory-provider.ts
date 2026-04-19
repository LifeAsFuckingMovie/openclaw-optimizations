/**
 * Built-in Memory Provider
 *
 * Wraps OpenClaw's existing memory system (MEMORY.md, memory/*.md, memory_search, memory_get)
 * in the MemoryProvider interface.
 */

import * as fs from 'fs';
import * as path from 'path';
import { MemoryProvider, ToolSchema, MemoryMessage } from './memory-provider';

// ============================================================================
// Types
// ============================================================================

interface BuiltinMemoryConfig {
  workspacePath: string;
  memoryPath: string;
  memoryDir: string;
}

// ============================================================================
// Built-in Memory Provider
// ============================================================================

export class BuiltinMemoryProvider implements MemoryProvider {
  readonly name = 'builtin';

  private config: BuiltinMemoryConfig;
  private initialized: boolean = false;

  constructor(config?: Partial<BuiltinMemoryConfig>) {
    const workspacePath = config?.workspacePath ||
      process.env.OPENCLAW_WORKSPACE ||
      path.join(process.env.HOME || process.env.USERPROFILE || '', '.openclaw', 'workspace');

    const memoryPath = path.join(workspacePath, 'MEMORY.md');
    const memoryDir = path.join(workspacePath, 'memory');

    this.config = {
      workspacePath,
      memoryPath,
      memoryDir,
    };
  }

  // ------------------------------------------------------------------------
  // Initialization
  // ------------------------------------------------------------------------

  initialize(sessionId: string, kwargs?: any): void {
    this.initialized = true;

    // Ensure memory directory exists
    if (!fs.existsSync(this.config.memoryDir)) {
      try {
        fs.mkdirSync(this.config.memoryDir, { recursive: true });
      } catch (error) {
        console.warn(`Failed to create memory directory: ${this.config.memoryDir}`, error);
      }
    }
  }

  shutdown(): void {
    this.initialized = false;
  }

  // ------------------------------------------------------------------------
  // System Prompt
  // ------------------------------------------------------------------------

  systemPromptBlock(): string {
    if (!this.initialized) {
      return '';
    }

    // Read MEMORY.md if it exists
    if (fs.existsSync(this.config.memoryPath)) {
      try {
        const content = fs.readFileSync(this.config.memoryPath, 'utf-8');
        if (content.trim()) {
          return `## Long-term Memory\n\n${content}`;
        }
      } catch (error) {
        console.warn(`Failed to read MEMORY.md: ${this.config.memoryPath}`, error);
      }
    }

    return '';
  }

  // ------------------------------------------------------------------------
  // Prefetch
  // ------------------------------------------------------------------------

  prefetch(query: string, sessionId?: string): string {
    if (!this.initialized) {
      return '';
    }

    // For now, return empty string
    // In a full implementation, this would:
    // 1. Search memory/*.md for relevant content
    // 2. Return formatted context

    return '';
  }

  queuePrefetch(query: string, sessionId?: string): void {
    // Queue background prefetch (not implemented in this version)
  }

  // ------------------------------------------------------------------------
  // Sync
  // ------------------------------------------------------------------------

  syncTurn(userContent: string, assistantContent: string, sessionId?: string): void {
    if (!this.initialized) {
      return;
    }

    // In a full implementation, this would:
    // 1. Analyze the turn for important information
    // 2. Update MEMORY.md or create new memory/*.md files
    // 3. Track what was learned

    // For now, this is a no-op
  }

  // ------------------------------------------------------------------------
  // Tools
  // ------------------------------------------------------------------------

  getToolSchemas(): ToolSchema[] {
    return [
      {
        name: 'memory_search',
        description: 'Search MEMORY.md and memory/*.md for relevant information',
        parameters: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'Search query',
            },
            maxResults: {
              type: 'number',
              description: 'Maximum number of results to return',
              default: 5,
            },
            minScore: {
              type: 'number',
              description: 'Minimum relevance score (0-1)',
              default: 0.3,
            },
          },
          required: ['query'],
        },
      },
      {
        name: 'memory_get',
        description: 'Read a specific memory file',
        parameters: {
          type: 'object',
          properties: {
            path: {
              type: 'string',
              description: 'Path to the memory file (relative to memory/ directory)',
            },
            from: {
              type: 'number',
              description: 'Starting line number (1-indexed)',
            },
            lines: {
              type: 'number',
              description: 'Number of lines to read',
            },
          },
          required: ['path'],
        },
      },
    ];
  }

  handleToolCall(toolName: string, args: any): string {
    try {
      switch (toolName) {
        case 'memory_search':
          return this.handleMemorySearch(args);
        case 'memory_get':
          return this.handleMemoryGet(args);
        default:
          return JSON.stringify({
            success: false,
            error: `Unknown tool: ${toolName}`,
          });
      }
    } catch (error) {
      return JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  // ------------------------------------------------------------------------
  // Tool Handlers
  // ------------------------------------------------------------------------

  private handleMemorySearch(args: any): string {
    const query = args.query;
    const maxResults = args.maxResults || 5;
    const minScore = args.minScore || 0.3;

    if (!query) {
      return JSON.stringify({
        success: false,
        error: 'Query is required',
      });
    }

    // Simple implementation: search memory files
    const results: any[] = [];

    // Search MEMORY.md
    if (fs.existsSync(this.config.memoryPath)) {
      const content = fs.readFileSync(this.config.memoryPath, 'utf-8');
      const matches = this.simpleSearch(content, query);
      if (matches.length > 0) {
        results.push({
          source: 'MEMORY.md',
          matches: matches.slice(0, maxResults),
        });
      }
    }

    // Search memory/*.md files
    if (fs.existsSync(this.config.memoryDir)) {
      const files = fs.readdirSync(this.config.memoryDir);
      for (const file of files) {
        if (file.endsWith('.md')) {
          const filePath = path.join(this.config.memoryDir, file);
          const content = fs.readFileSync(filePath, 'utf-8');
          const matches = this.simpleSearch(content, query);
          if (matches.length > 0) {
            results.push({
              source: `memory/${file}`,
              matches: matches.slice(0, maxResults),
            });
          }
        }
      }
    }

    return JSON.stringify({
      success: true,
      results: results,
    });
  }

  private handleMemoryGet(args: any): string {
    const memoryPath = args.path;
    const from = args.from || 1;
    const lines = args.lines || 100;

    if (!memoryPath) {
      return JSON.stringify({
        success: false,
        error: 'Path is required',
      });
    }

    // Resolve path
    let fullPath: string;
    if (memoryPath === 'MEMORY.md') {
      fullPath = this.config.memoryPath;
    } else if (memoryPath.startsWith('memory/')) {
      fullPath = path.join(this.config.memoryDir, memoryPath.slice(7));
    } else {
      fullPath = path.join(this.config.memoryDir, memoryPath);
    }

    if (!fs.existsSync(fullPath)) {
      return JSON.stringify({
        success: false,
        error: `Memory file not found: ${memoryPath}`,
      });
    }

    try {
      const content = fs.readFileSync(fullPath, 'utf-8');
      const contentLines = content.split('\n');

      const startLine = Math.max(0, from - 1);
      const endLine = Math.min(contentLines.length, startLine + lines);

      const selectedLines = contentLines.slice(startLine, endLine);
      const result = selectedLines.join('\n');

      // Add continuation info if truncated
      let finalResult = result;
      if (endLine < contentLines.length) {
        finalResult += '\n\n[... content truncated ...]';
      }

      return JSON.stringify({
        success: true,
        content: finalResult,
        path: memoryPath,
        from: from,
        to: endLine,
        totalLines: contentLines.length,
      });
    } catch (error) {
      return JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  // ------------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------------

  private simpleSearch(content: string, query: string): string[] {
    const queryLower = query.toLowerCase();
    const lines = content.split('\n');
    const matches: string[] = [];

    for (const line of lines) {
      if (line.toLowerCase().includes(queryLower)) {
        matches.push(line.trim());
      }
    }

    return matches;
  }
}

// ============================================================================
// Factory
// ============================================================================

/**
 * Create a built-in memory provider with default configuration.
 */
export function createBuiltinMemoryProvider(config?: Partial<BuiltinMemoryConfig>): BuiltinMemoryProvider {
  return new BuiltinMemoryProvider(config);
}
