/**
 * Subagent Result Aggregation
 *
 * Aggregate results from multiple parallel subagents with error handling and timeout control.
 * Inspired by Hermes Agent's result aggregation system.
 */

// ============================================================================
// Types
// ============================================================================

export interface SubagentTask {
  id: string;
  name?: string;
  description?: string;
  prompt: string;
  model?: string;
  timeout?: number;
  maxTokens?: number;
  tools?: string[];
  config?: any;
}

export interface SubagentResult {
  taskId: string;
  success: boolean;
  result?: any;
  error?: string;
  duration: number;
  timestamp: number;
  metadata?: {
    model?: string;
    tokensUsed?: number;
    toolCalls?: number;
  };
}

export interface AggregationConfig {
  timeout?: number;
  maxParallel?: number;
  failFast?: boolean;
  requireAll?: boolean;
  mergeStrategy?: 'first' | 'all' | 'merge' | 'concat';
}

export interface AggregatedResult {
  success: boolean;
  results: SubagentResult[];
  successful: SubagentResult[];
  failed: SubagentResult[];
  merged?: any;
  duration: number;
  timestamp: number;
  metadata: {
    totalTasks: number;
    completedTasks: number;
    successfulTasks: number;
    failedTasks: number;
    timeoutTasks: number;
  };
}

// ============================================================================
// Subagent Result Aggregator
// ============================================================================

export class SubagentResultAggregator {
  private defaultConfig: AggregationConfig;

  constructor(defaultConfig?: Partial<AggregationConfig>) {
    this.defaultConfig = {
      timeout: 300000, // 5 minutes
      maxParallel: 5,
      failFast: false,
      requireAll: false,
      mergeStrategy: 'all',
      ...defaultConfig,
    };
  }

  /**
   * Run multiple subagents in parallel and aggregate results.
   */
  async runParallelSubagents(
    tasks: SubagentTask[],
    config?: Partial<AggregationConfig>
  ): Promise<AggregatedResult> {
    const mergedConfig = { ...this.defaultConfig, ...config };
    const startTime = Date.now();

    // Limit parallel execution
    const maxParallel = mergedConfig.maxParallel || tasks.length;
    const chunks = this.chunkArray(tasks, maxParallel);

    const allResults: SubagentResult[] = [];

    for (const chunk of chunks) {
      const chunkResults = await Promise.allSettled(
        chunk.map(task => this.runSubagent(task, mergedConfig))
      );

      for (const settled of chunkResults) {
        if (settled.status === 'fulfilled') {
          allResults.push(settled.value);
        } else {
          // Create a failed result for rejected promises
          allResults.push({
            taskId: 'unknown',
            success: false,
            error: settled.reason?.message || 'Unknown error',
            duration: 0,
            timestamp: Date.now(),
          });
        }
      }

      // Fail fast if enabled and any task failed
      if (mergedConfig.failFast) {
        const hasFailure = chunkResults.some(
          r => r.status === 'rejected' || (r.status === 'fulfilled' && !r.value.success)
        );
        if (hasFailure) {
          break;
        }
      }
    }

    const duration = Date.now() - startTime;
    const successful = allResults.filter(r => r.success);
    const failed = allResults.filter(r => !r.success);

    // Merge results based on strategy
    let merged: any;
    if (mergedConfig.mergeStrategy === 'first' && successful.length > 0) {
      merged = successful[0].result;
    } else if (mergedConfig.mergeStrategy === 'merge' && successful.length > 0) {
      merged = this.mergeResults(successful.map(r => r.result));
    } else if (mergedConfig.mergeStrategy === 'concat' && successful.length > 0) {
      merged = successful.map(r => r.result);
    } else {
      merged = successful.map(r => r.result);
    }

    // Check if all tasks are required
    const overallSuccess = mergedConfig.requireAll
      ? failed.length === 0
      : successful.length > 0;

    return {
      success: overallSuccess,
      results: allResults,
      successful,
      failed,
      merged,
      duration,
      timestamp: Date.now(),
      metadata: {
        totalTasks: tasks.length,
        completedTasks: allResults.length,
        successfulTasks: successful.length,
        failedTasks: failed.length,
        timeoutTasks: failed.filter(f => f.error?.includes('timeout')).length,
      },
    };
  }

  /**
   * Run a single subagent.
   */
  private async runSubagent(
    task: SubagentTask,
    config: AggregationConfig
  ): Promise<SubagentResult> {
    const startTime = Date.now();
    const timeout = task.timeout || config.timeout || 300000;

    try {
      // Create a timeout promise
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Task timeout')), timeout);
      });

      // Run the subagent
      const resultPromise = this.executeSubagent(task);

      // Race between execution and timeout
      const result = await Promise.race([resultPromise, timeoutPromise]);
      const duration = Date.now() - startTime;

      return {
        taskId: task.id,
        success: true,
        result,
        duration,
        timestamp: Date.now(),
        metadata: {
          model: task.model,
        },
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;

      return {
        taskId: task.id,
        success: false,
        error: error.message || 'Unknown error',
        duration,
        timestamp: Date.now(),
      };
    }
  }

  /**
   * Execute a subagent (to be implemented by the actual subagent system).
   */
  private async executeSubagent(task: SubagentTask): Promise<any> {
    // This is a placeholder - actual implementation would spawn a real subagent
    // For now, return a mock result
    await new Promise(resolve => setTimeout(resolve, 100)); // Simulate work

    return {
      taskId: task.id,
      prompt: task.prompt,
      model: task.model || 'default',
      timestamp: Date.now(),
    };
  }

  /**
   * Merge multiple results into one.
   */
  private mergeResults(results: any[]): any {
    if (results.length === 0) {
      return null;
    }

    if (results.length === 1) {
      return results[0];
    }

    // Try to merge objects
    if (results.every(r => typeof r === 'object' && r !== null)) {
      const merged: any = {};
      for (const result of results) {
        Object.assign(merged, result);
      }
      return merged;
    }

    // Default: return array
    return results;
  }

  /**
   * Split array into chunks.
   */
  private chunkArray<T>(array: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += chunkSize) {
      chunks.push(array.slice(i, i + chunkSize));
    }
    return chunks;
  }

  /**
   * Run subagents sequentially.
   */
  async runSequentialSubagents(
    tasks: SubagentTask[],
    config?: Partial<AggregationConfig>
  ): Promise<AggregatedResult> {
    const mergedConfig = { ...this.defaultConfig, ...config };
    const startTime = Date.now();

    const allResults: SubagentResult[] = [];

    for (const task of tasks) {
      const result = await this.runSubagent(task, mergedConfig);
      allResults.push(result);

      // Fail fast if enabled and task failed
      if (mergedConfig.failFast && !result.success) {
        break;
      }
    }

    const duration = Date.now() - startTime;
    const successful = allResults.filter(r => r.success);
    const failed = allResults.filter(r => !r.success);

    // Merge results
    let merged: any;
    if (mergedConfig.mergeStrategy === 'first' && successful.length > 0) {
      merged = successful[0].result;
    } else if (mergedConfig.mergeStrategy === 'merge' && successful.length > 0) {
      merged = this.mergeResults(successful.map(r => r.result));
    } else if (mergedConfig.mergeStrategy === 'concat' && successful.length > 0) {
      merged = successful.map(r => r.result);
    } else {
      merged = successful.map(r => r.result);
    }

    // Check if all tasks are required
    const overallSuccess = mergedConfig.requireAll
      ? failed.length === 0
      : successful.length > 0;

    return {
      success: overallSuccess,
      results: allResults,
      successful,
      failed,
      merged,
      duration,
      timestamp: Date.now(),
      metadata: {
        totalTasks: tasks.length,
        completedTasks: allResults.length,
        successfulTasks: successful.length,
        failedTasks: failed.length,
        timeoutTasks: failed.filter(f => f.error?.includes('timeout')).length,
      },
    };
  }

  /**
   * Run subagents with a map/reduce pattern.
   */
  async runMapReduceSubagents(
    tasks: SubagentTask[],
    reduceFn: (results: any[]) => any,
    config?: Partial<AggregationConfig>
  ): Promise<AggregatedResult> {
    const mergedConfig = { ...this.defaultConfig, ...config };

    // Run subagents in parallel
    const parallelResult = await this.runParallelSubagents(tasks, mergedConfig);

    // Apply reduce function
    if (parallelResult.success && parallelResult.successful.length > 0) {
      try {
        const results = parallelResult.successful.map(r => r.result);
        parallelResult.merged = reduceFn(results);
      } catch (error: any) {
        parallelResult.success = false;
        parallelResult.merged = {
          error: error.message || 'Reduce function failed',
        };
      }
    }

    return parallelResult;
  }
}

// ============================================================================
// Factory
// ============================================================================

/**
 * Create a subagent result aggregator.
 */
export function createSubagentResultAggregator(defaultConfig?: Partial<AggregationConfig>): SubagentResultAggregator {
  return new SubagentResultAggregator(defaultConfig);
}

/**
 * Create a default aggregation config.
 */
export function createDefaultAggregationConfig(): AggregationConfig {
  return {
    timeout: 300000,
    maxParallel: 5,
    failFast: false,
    requireAll: false,
    mergeStrategy: 'all',
  };
}
