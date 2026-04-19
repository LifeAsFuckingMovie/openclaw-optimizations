/**
 * Memory Manager Module
 *
 * Unified memory provider interface, multi-provider support.
 */

export * from './memory-provider.js';
export * from './builtin-memory-provider.js';

// Re-export MemoryManager class from the main memory-manager.ts file
export class MemoryManager {
  private providers: any[] = [];
  private toolToProvider: Map<string, any> = new Map();
  private hasExternal: boolean = false;

  constructor(config?: { providers?: any[] }) {
    if (config?.providers) {
      for (const provider of config.providers) {
        this.addProvider(provider);
      }
    }
  }

  addProvider(provider: any): void {
    const isBuiltin = provider.name === 'builtin';

    if (!isBuiltin) {
      if (this.hasExternal) {
        const existing = this.providers.find((p: any) => p.name !== 'builtin');
        console.warn(
          `Rejected memory provider '${provider.name}' — external provider '${existing?.name || 'unknown'}' is ` +
          `already registered. Only one external memory provider is allowed at a time.`
        );
        return;
      }
      this.hasExternal = true;
    }

    this.providers.push(provider);

    // Index tool names → provider for routing
    for (const schema of provider.getToolSchemas()) {
      const toolName = schema.name;
      if (toolName && !this.toolToProvider.has(toolName)) {
        this.toolToProvider.set(toolName, provider);
      } else if (toolName && this.toolToProvider.has(toolName)) {
        console.warn(
          `Memory tool name conflict: '${toolName}' already registered by ${this.toolToProvider.get(toolName)?.name}, ` +
          `ignoring from ${provider.name}`
        );
      }
    }

    console.info(
      `Memory provider '${provider.name}' registered (${provider.getToolSchemas().length} tools)`
    );
  }

  getProviders(): any[] {
    return [...this.providers];
  }

  getProvider(name: string): any | undefined {
    return this.providers.find((p: any) => p.name === name);
  }

  getSystemPrompt(): string {
    const blocks: string[] = [];
    for (const provider of this.providers) {
      const block = provider.systemPromptBlock();
      if (block) {
        blocks.push(block);
      }
    }
    return blocks.join('\n\n');
  }

  async prefetch(query: string, sessionId?: string): Promise<string> {
    const contexts: string[] = [];
    for (const provider of this.providers) {
      try {
        const context = await provider.prefetch(query, sessionId);
        if (context) {
          contexts.push(context);
        }
      } catch (error) {
        console.error(`Memory provider '${provider.name}' prefetch failed:`, error);
      }
    }
    return contexts.join('\n\n');
  }

  async search(query: string, options?: any): Promise<any[]> {
    const results: any[] = [];
    for (const provider of this.providers) {
      try {
        const providerResults = await provider.search(query, options);
        if (providerResults) {
          results.push(...providerResults);
        }
      } catch (error) {
        console.error(`Memory provider '${provider.name}' search failed:`, error);
      }
    }
    return results;
  }

  async handleToolCall(toolName: string, args: any): Promise<string> {
    const provider = this.toolToProvider.get(toolName);
    if (!provider) {
      throw new Error(`No memory provider registered for tool: ${toolName}`);
    }

    try {
      return await provider.handleToolCall(toolName, args);
    } catch (error) {
      console.error(`Memory provider '${provider.name}' tool call failed:`, error);
      throw error;
    }
  }

  getToolSchemas(): any[] {
    const schemas: any[] = [];
    for (const provider of this.providers) {
      schemas.push(...provider.getToolSchemas());
    }
    return schemas;
  }

  onTurnStart(turnNumber: number, message: string, kwargs?: any): void {
    for (const provider of this.providers) {
      try {
        provider.onTurnStart?.(turnNumber, message, kwargs);
      } catch (error) {
        console.error(`Memory provider '${provider.name}' onTurnStart failed:`, error);
      }
    }
  }

  onTurnEnd(turnNumber: number, userContent: string, assistantContent: string, kwargs?: any): void {
    for (const provider of this.providers) {
      try {
        provider.onTurnEnd?.(turnNumber, userContent, assistantContent, kwargs);
      } catch (error) {
        console.error(`Memory provider '${provider.name}' onTurnEnd failed:`, error);
      }
    }
  }

  onSessionEnd(messages: any[]): void {
    for (const provider of this.providers) {
      try {
        provider.onSessionEnd?.(messages);
      } catch (error) {
        console.error(`Memory provider '${provider.name}' onSessionEnd failed:`, error);
      }
    }
  }

  onPreCompress(messages: any[]): string {
    const blocks: string[] = [];
    for (const provider of this.providers) {
      try {
        const block = provider.onPreCompress?.(messages);
        if (block) {
          blocks.push(block);
        }
      } catch (error) {
        console.error(`Memory provider '${provider.name}' onPreCompress failed:`, error);
      }
    }
    return blocks.join('\n\n');
  }

  onMemoryWrite(action: string, target: string, content: string): void {
    for (const provider of this.providers) {
      try {
        provider.onMemoryWrite?.(action, target, content);
      } catch (error) {
        console.error(`Memory provider '${provider.name}' onMemoryWrite failed:`, error);
      }
    }
  }

  onDelegation(task: string, result: string, childSessionId?: string, kwargs?: any): void {
    for (const provider of this.providers) {
      try {
        provider.onDelegation?.(task, result, childSessionId, kwargs);
      } catch (error) {
        console.error(`Memory provider '${provider.name}' onDelegation failed:`, error);
      }
    }
  }
}
