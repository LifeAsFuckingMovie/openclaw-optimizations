/**
 * RPC Tool Call System
 *
 * Remote procedure call system for subagent tool invocation with result serialization.
 * Inspired by Hermes Agent's RPC tool call system.
 */

// ============================================================================
// Types
// ============================================================================

export interface RPCToolCall {
  id: string;
  toolName: string;
  parameters: any;
  sessionId: string;
  timestamp: number;
  timeout?: number;
}

export interface RPCToolResult {
  id: string;
  toolName: string;
  success: boolean;
  result?: any;
  error?: string;
  duration: number;
  timestamp: number;
  sessionId: string;
}

export interface RPCToolProxy {
  sessionId: string;
  allowedTools: string[];
  deniedTools: string[];
  timeout: number;
}

export interface SerializedResult {
  success: boolean;
  data?: any;
  error?: string;
  metadata?: {
    toolName: string;
    duration: number;
    timestamp: number;
    size: number;
  };
}

// ============================================================================
// RPC Tool Call Manager
// ============================================================================

export class RPCToolCallManager {
  private pendingCalls: Map<string, RPCToolCall>;
  private completedCalls: Map<string, RPCToolResult>;
  private toolProxies: Map<string, RPCToolProxy>;
  private defaultTimeout: number;

  constructor(defaultTimeout: number = 30000) {
    this.pendingCalls = new Map();
    this.completedCalls = new Map();
    this.toolProxies = new Map();
    this.defaultTimeout = defaultTimeout;
  }

  /**
   * Create a tool proxy for a subagent session.
   */
  createToolProxy(sessionId: string, config: {
    allowedTools?: string[];
    deniedTools?: string[];
    timeout?: number;
  }): RPCToolProxy {
    const proxy: RPCToolProxy = {
      sessionId,
      allowedTools: config.allowedTools || [],
      deniedTools: config.deniedTools || [],
      timeout: config.timeout || this.defaultTimeout,
    };

    this.toolProxies.set(sessionId, proxy);
    return proxy;
  }

  /**
   * Get a tool proxy for a session.
   */
  getToolProxy(sessionId: string): RPCToolProxy | undefined {
    return this.toolProxies.get(sessionId);
  }

  /**
   * Invoke a tool via RPC.
   */
  async invokeTool(
    sessionId: string,
    toolName: string,
    parameters: any,
    timeout?: number
  ): Promise<RPCToolResult> {
    const proxy = this.toolProxies.get(sessionId);
    if (!proxy) {
      return {
        id: generateId(),
        toolName,
        success: false,
        error: 'Tool proxy not found for session',
        duration: 0,
        timestamp: Date.now(),
        sessionId,
      };
    }

    // Check if tool is allowed
    if (!this.isToolAllowed(proxy, toolName)) {
      return {
        id: generateId(),
        toolName,
        success: false,
        error: 'Tool is not allowed for this session',
        duration: 0,
        timestamp: Date.now(),
        sessionId,
      };
    }

    // Create RPC call
    const call: RPCToolCall = {
      id: generateId(),
      toolName,
      parameters,
      sessionId,
      timestamp: Date.now(),
      timeout: timeout || proxy.timeout,
    };

    this.pendingCalls.set(call.id, call);

    try {
      // Execute the tool call
      const startTime = Date.now();
      const result = await this.executeToolCall(call);
      const duration = Date.now() - startTime;

      const rpcResult: RPCToolResult = {
        id: call.id,
        toolName,
        success: true,
        result,
        duration,
        timestamp: Date.now(),
        sessionId,
      };

      this.completedCalls.set(call.id, rpcResult);
      this.pendingCalls.delete(call.id);

      return rpcResult;
    } catch (error: any) {
      const duration = Date.now() - call.timestamp;

      const rpcResult: RPCToolResult = {
        id: call.id,
        toolName,
        success: false,
        error: error.message || 'Unknown error',
        duration,
        timestamp: Date.now(),
        sessionId,
      };

      this.completedCalls.set(call.id, rpcResult);
      this.pendingCalls.delete(call.id);

      return rpcResult;
    }
  }

  /**
   * Execute a tool call (to be implemented by the actual tool system).
   */
  private async executeToolCall(call: RPCToolCall): Promise<any> {
    // This is a placeholder - actual implementation would call the real tool system
    // For now, return a mock result
    return {
      toolName: call.toolName,
      parameters: call.parameters,
      timestamp: Date.now(),
    };
  }

  /**
   * Check if a tool is allowed for a proxy.
   */
  private isToolAllowed(proxy: RPCToolProxy, toolName: string): boolean {
    // Check denied tools first
    if (proxy.deniedTools.includes(toolName)) {
      return false;
    }

    // Check allowed tools
    if (proxy.allowedTools.length > 0) {
      return proxy.allowedTools.includes(toolName);
    }

    // Default: allow
    return true;
  }

  /**
   * Get a pending call by ID.
   */
  getPendingCall(id: string): RPCToolCall | undefined {
    return this.pendingCalls.get(id);
  }

  /**
   * Get a completed call by ID.
   */
  getCompletedCall(id: string): RPCToolResult | undefined {
    return this.completedCalls.get(id);
  }

  /**
   * Get all pending calls for a session.
   */
  getPendingCalls(sessionId: string): RPCToolCall[] {
    return Array.from(this.pendingCalls.values()).filter(c => c.sessionId === sessionId);
  }

  /**
   * Get all completed calls for a session.
   */
  getCompletedCalls(sessionId: string): RPCToolResult[] {
    return Array.from(this.completedCalls.values()).filter(c => c.sessionId === sessionId);
  }

  /**
   * Cancel a pending call.
   */
  cancelCall(id: string): boolean {
    const call = this.pendingCalls.get(id);
    if (call) {
      this.pendingCalls.delete(id);
      return true;
    }
    return false;
  }

  /**
   * Clean up old completed calls.
   */
  cleanupOldCalls(maxAge: number = 3600000): number {
    const now = Date.now();
    let cleaned = 0;

    for (const [id, call] of this.completedCalls.entries()) {
      if ((now - call.timestamp) > maxAge) {
        this.completedCalls.delete(id);
        cleaned++;
      }
    }

    return cleaned;
  }

  /**
   * Get statistics for a session.
   */
  getSessionStats(sessionId: string): {
    pendingCalls: number;
    completedCalls: number;
    successfulCalls: number;
    failedCalls: number;
    averageDuration: number;
  } {
    const pending = this.getPendingCalls(sessionId);
    const completed = this.getCompletedCalls(sessionId);
    const successful = completed.filter(c => c.success).length;
    const failed = completed.filter(c => !c.success).length;

    const totalDuration = completed.reduce((sum, c) => sum + c.duration, 0);
    const averageDuration = completed.length > 0 ? totalDuration / completed.length : 0;

    return {
      pendingCalls: pending.length,
      completedCalls: completed.length,
      successfulCalls: successful,
      failedCalls: failed,
      averageDuration,
    };
  }
}

// ============================================================================
// Result Serializer
// ============================================================================

export class ResultSerializer {
  /**
   * Serialize a result for transmission.
   */
  static serialize(result: any): SerializedResult {
    try {
      const serialized = JSON.stringify(result);
      const size = Buffer.byteLength(serialized, 'utf8');

      return {
        success: true,
        data: result,
        metadata: {
          toolName: 'unknown',
          duration: 0,
          timestamp: Date.now(),
          size,
        },
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Serialization failed',
        metadata: {
          toolName: 'unknown',
          duration: 0,
          timestamp: Date.now(),
          size: 0,
        },
      };
    }
  }

  /**
   * Deserialize a result from transmission.
   */
  static deserialize(serialized: SerializedResult): any {
    if (!serialized.success) {
      throw new Error(serialized.error || 'Deserialization failed');
    }

    return serialized.data;
  }

  /**
   * Serialize an RPC tool result.
   */
  static serializeRPCResult(result: RPCToolResult): string {
    return JSON.stringify(result);
  }

  /**
   * Deserialize an RPC tool result.
   */
  static deserializeRPCResult(serialized: string): RPCToolResult {
    return JSON.parse(serialized);
  }

  /**
   * Check if a result is too large.
   */
  static isTooLarge(result: any, maxSize: number = 1024 * 1024): boolean {
    try {
      const serialized = JSON.stringify(result);
      return Buffer.byteLength(serialized, 'utf8') > maxSize;
    } catch (error) {
      return true;
    }
  }

  /**
   * Truncate a result if it's too large.
   */
  static truncateIfTooLarge(result: any, maxSize: number = 1024 * 1024): any {
    if (!ResultSerializer.isTooLarge(result, maxSize)) {
      return result;
    }

    return {
      _truncated: true,
      _originalSize: Buffer.byteLength(JSON.stringify(result), 'utf8'),
      _maxSize: maxSize,
      message: 'Result was truncated due to size limits',
    };
  }
}

// ============================================================================
// Helpers
// ============================================================================

/**
 * Generate a unique ID.
 */
function generateId(): string {
  return `rpc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Create an RPC tool call manager.
 */
export function createRPCToolCallManager(defaultTimeout?: number): RPCToolCallManager {
  return new RPCToolCallManager(defaultTimeout);
}
