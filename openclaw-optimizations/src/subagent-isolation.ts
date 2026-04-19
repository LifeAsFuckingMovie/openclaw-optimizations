/**
 * Subagent Isolation
 *
 * Enhanced subagent isolation with independent tool permissions and configuration.
 * Inspired by Hermes Agent's subagent isolation system.
 */

// ============================================================================
// Types
// ============================================================================

export interface SubagentConfig {
  id: string;
  name?: string;
  description?: string;
  toolPermissions?: ToolPermission[];
  allowedTools?: string[];
  deniedTools?: string[];
  allowedModels?: string[];
  deniedModels?: string[];
  maxTokens?: number;
  timeout?: number;
  environment?: Record<string, string>;
  memoryIsolation?: MemoryIsolationConfig;
}

export interface ToolPermission {
  toolName: string;
  allowed: boolean;
  reason?: string;
}

export interface MemoryIsolationConfig {
  enabled: boolean;
  sharedMemory?: boolean;
  memoryScope?: 'session' | 'workspace' | 'global';
  memoryProviders?: string[];
}

export interface SubagentSession {
  id: string;
  config: SubagentConfig;
  createdAt: number;
  lastActivityAt: number;
  status: 'active' | 'idle' | 'completed' | 'failed';
  toolCalls: ToolCallRecord[];
  memoryAccess: MemoryAccessRecord[];
}

export interface ToolCallRecord {
  toolName: string;
  timestamp: number;
  allowed: boolean;
  reason?: string;
  duration?: number;
}

export interface MemoryAccessRecord {
  provider: string;
  operation: 'read' | 'write' | 'search';
  timestamp: number;
  allowed: boolean;
  reason?: string;
}

// ============================================================================
// Subagent Isolation Manager
// ============================================================================

export class SubagentIsolationManager {
  private sessions: Map<string, SubagentSession>;
  private defaultConfig: SubagentConfig;

  constructor(defaultConfig?: Partial<SubagentConfig>) {
    this.sessions = new Map();
    this.defaultConfig = {
      id: 'default',
      toolPermissions: [],
      allowedTools: [],
      deniedTools: [],
      allowedModels: [],
      deniedModels: [],
      maxTokens: 100000,
      timeout: 300000, // 5 minutes
      environment: {},
      memoryIsolation: {
        enabled: true,
        sharedMemory: false,
        memoryScope: 'session',
        memoryProviders: [],
      },
      ...defaultConfig,
    };
  }

  /**
   * Create a new subagent session with isolation.
   */
  createSession(config: SubagentConfig): SubagentSession {
    const mergedConfig = this.mergeConfig(config);
    const session: SubagentSession = {
      id: mergedConfig.id,
      config: mergedConfig,
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      status: 'active',
      toolCalls: [],
      memoryAccess: [],
    };

    this.sessions.set(session.id, session);
    return session;
  }

  /**
   * Get a subagent session by ID.
   */
  getSession(id: string): SubagentSession | undefined {
    return this.sessions.get(id);
  }

  /**
   * Update session activity timestamp.
   */
  updateActivity(id: string): void {
    const session = this.sessions.get(id);
    if (session) {
      session.lastActivityAt = Date.now();
    }
  }

  /**
   * Close a subagent session.
   */
  closeSession(id: string): void {
    const session = this.sessions.get(id);
    if (session) {
      session.status = 'completed';
      this.sessions.delete(id);
    }
  }

  /**
   * Check if a tool call is allowed for a subagent.
   */
  isToolAllowed(sessionId: string, toolName: string): { allowed: boolean; reason?: string } {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return { allowed: false, reason: 'Session not found' };
    }

    const config = session.config;

    // Check denied tools first
    if (config.deniedTools && config.deniedTools.includes(toolName)) {
      const record: ToolCallRecord = {
        toolName,
        timestamp: Date.now(),
        allowed: false,
        reason: 'Tool is in denied list',
      };
      session.toolCalls.push(record);
      return { allowed: false, reason: 'Tool is in denied list' };
    }

    // Check allowed tools
    if (config.allowedTools && config.allowedTools.length > 0) {
      if (!config.allowedTools.includes(toolName)) {
        const record: ToolCallRecord = {
          toolName,
          timestamp: Date.now(),
          allowed: false,
          reason: 'Tool is not in allowed list',
        };
        session.toolCalls.push(record);
        return { allowed: false, reason: 'Tool is not in allowed list' };
      }
    }

    // Check tool permissions
    if (config.toolPermissions) {
      const permission = config.toolPermissions.find(p => p.toolName === toolName);
      if (permission) {
        const record: ToolCallRecord = {
          toolName,
          timestamp: Date.now(),
          allowed: permission.allowed,
          reason: permission.reason,
        };
        session.toolCalls.push(record);
        return { allowed: permission.allowed, reason: permission.reason };
      }
    }

    // Default: allow
    const record: ToolCallRecord = {
      toolName,
      timestamp: Date.now(),
      allowed: true,
    };
    session.toolCalls.push(record);
    return { allowed: true };
  }

  /**
   * Check if a model is allowed for a subagent.
   */
  isModelAllowed(sessionId: string, modelName: string): { allowed: boolean; reason?: string } {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return { allowed: false, reason: 'Session not found' };
    }

    const config = session.config;

    // Check denied models
    if (config.deniedModels && config.deniedModels.includes(modelName)) {
      return { allowed: false, reason: 'Model is in denied list' };
    }

    // Check allowed models
    if (config.allowedModels && config.allowedModels.length > 0) {
      if (!config.allowedModels.includes(modelName)) {
        return { allowed: false, reason: 'Model is not in allowed list' };
      }
    }

    // Default: allow
    return { allowed: true };
  }

  /**
   * Check if memory access is allowed for a subagent.
   */
  isMemoryAccessAllowed(
    sessionId: string,
    provider: string,
    operation: 'read' | 'write' | 'search'
  ): { allowed: boolean; reason?: string } {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return { allowed: false, reason: 'Session not found' };
    }

    const config = session.config;

    // Check if memory isolation is enabled
    if (!config.memoryIsolation || !config.memoryIsolation.enabled) {
      // No isolation, allow all
      const record: MemoryAccessRecord = {
        provider,
        operation,
        timestamp: Date.now(),
        allowed: true,
      };
      session.memoryAccess.push(record);
      return { allowed: true };
    }

    // Check memory providers
    if (config.memoryIsolation.memoryProviders && config.memoryIsolation.memoryProviders.length > 0) {
      if (!config.memoryIsolation.memoryProviders.includes(provider)) {
        const record: MemoryAccessRecord = {
          provider,
          operation,
          timestamp: Date.now(),
          allowed: false,
          reason: 'Provider is not in allowed list',
        };
        session.memoryAccess.push(record);
        return { allowed: false, reason: 'Provider is not in allowed list' };
      }
    }

    // Check operation permissions based on scope
    const scope = config.memoryIsolation.memoryScope || 'session';
    if (scope === 'session' && operation === 'write') {
      const record: MemoryAccessRecord = {
        provider,
        operation,
        timestamp: Date.now(),
        allowed: false,
        reason: 'Write operations not allowed in session scope',
      };
      session.memoryAccess.push(record);
      return { allowed: false, reason: 'Write operations not allowed in session scope' };
    }

    // Default: allow
    const record: MemoryAccessRecord = {
      provider,
      operation,
      timestamp: Date.now(),
      allowed: true,
    };
    session.memoryAccess.push(record);
    return { allowed: true };
  }

  /**
   * Get session statistics.
   */
  getSessionStats(sessionId: string): {
    toolCalls: number;
    allowedToolCalls: number;
    deniedToolCalls: number;
    memoryAccess: number;
    allowedMemoryAccess: number;
    deniedMemoryAccess: number;
  } | null {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }

    const allowedToolCalls = session.toolCalls.filter(c => c.allowed).length;
    const deniedToolCalls = session.toolCalls.filter(c => !c.allowed).length;
    const allowedMemoryAccess = session.memoryAccess.filter(a => a.allowed).length;
    const deniedMemoryAccess = session.memoryAccess.filter(a => !a.allowed).length;

    return {
      toolCalls: session.toolCalls.length,
      allowedToolCalls,
      deniedToolCalls,
      memoryAccess: session.memoryAccess.length,
      allowedMemoryAccess,
      deniedMemoryAccess,
    };
  }

  /**
   * Get all active sessions.
   */
  getActiveSessions(): SubagentSession[] {
    return Array.from(this.sessions.values()).filter(s => s.status === 'active');
  }

  /**
   * Clean up idle sessions.
   */
  cleanupIdleSessions(maxIdleTime: number = 600000): number {
    const now = Date.now();
    let cleaned = 0;

    for (const [id, session] of this.sessions.entries()) {
      if (session.status === 'active' && (now - session.lastActivityAt) > maxIdleTime) {
        session.status = 'idle';
        this.sessions.delete(id);
        cleaned++;
      }
    }

    return cleaned;
  }

  /**
   * Merge user config with default config.
   */
  private mergeConfig(userConfig: SubagentConfig): SubagentConfig {
    return {
      ...this.defaultConfig,
      ...userConfig,
      toolPermissions: userConfig.toolPermissions || this.defaultConfig.toolPermissions,
      allowedTools: userConfig.allowedTools || this.defaultConfig.allowedTools,
      deniedTools: userConfig.deniedTools || this.defaultConfig.deniedTools,
      allowedModels: userConfig.allowedModels || this.defaultConfig.allowedModels,
      deniedModels: userConfig.deniedModels || this.defaultConfig.deniedModels,
      maxTokens: userConfig.maxTokens || this.defaultConfig.maxTokens,
      timeout: userConfig.timeout || this.defaultConfig.timeout,
      environment: { ...this.defaultConfig.environment, ...userConfig.environment },
      memoryIsolation: {
        enabled: (userConfig.memoryIsolation?.enabled ?? this.defaultConfig.memoryIsolation?.enabled) ?? true,
        sharedMemory: (userConfig.memoryIsolation?.sharedMemory ?? this.defaultConfig.memoryIsolation?.sharedMemory) ?? false,
        memoryScope: (userConfig.memoryIsolation?.memoryScope ?? this.defaultConfig.memoryIsolation?.memoryScope) ?? 'session',
        memoryProviders: (userConfig.memoryIsolation?.memoryProviders ?? this.defaultConfig.memoryIsolation?.memoryProviders) ?? [],
      },
    };
  }
}

// ============================================================================
// Factory
// ============================================================================

/**
 * Create a subagent isolation manager with default config.
 */
export function createSubagentIsolationManager(defaultConfig?: Partial<SubagentConfig>): SubagentIsolationManager {
  return new SubagentIsolationManager(defaultConfig);
}

/**
 * Create a default subagent config.
 */
export function createDefaultSubagentConfig(id: string): SubagentConfig {
  return {
    id,
    toolPermissions: [],
    allowedTools: [],
    deniedTools: [],
    allowedModels: [],
    deniedModels: [],
    maxTokens: 100000,
    timeout: 300000,
    environment: {},
    memoryIsolation: {
      enabled: true,
      sharedMemory: false,
      memoryScope: 'session',
      memoryProviders: [],
    },
  };
}
