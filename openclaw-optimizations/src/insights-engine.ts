/**
 * Insights Engine Module
 *
 * SQLite database, cost estimation, activity patterns.
 */

export * from './insights-schema.js';
export * from './usage-pricing.js';
export * from './insights-formatters.js';

// Re-export types from the main insights-engine.ts file
export interface InsightsReport {
  days: number;
  source_filter?: string;
  empty: boolean;
  generated_at: number;
  overview: OverviewStats;
  models: ModelBreakdown[];
  platforms: PlatformBreakdown[];
  tools: ToolBreakdown[];
  activity: ActivityPatterns;
  top_sessions: NotableSession[];
}

export interface OverviewStats {
  total_sessions: number;
  total_messages: number;
  total_tool_calls: number;
  total_tokens: number;
  total_input_tokens: number;
  total_output_tokens: number;
  total_cache_read_tokens: number;
  total_cache_write_tokens: number;
  total_hours: number;
  avg_session_duration: number;
  total_cost_usd: number;
}

export interface ModelBreakdown {
  model: string;
  sessions: number;
  messages: number;
  tool_calls: number;
  total_tokens: number;
  total_input_tokens: number;
  total_output_tokens: number;
  total_cost_usd: number;
}

export interface PlatformBreakdown {
  platform: string;
  sessions: number;
  messages: number;
  tool_calls: number;
  total_tokens: number;
}

export interface ToolBreakdown {
  tool: string;
  count: number;
  percentage: number;
}

export interface ActivityPatterns {
  busiest_day: DayStats;
  busiest_hour: HourStats;
  by_day: DayStats[];
  by_hour: HourStats[];
  active_days: number;
  max_streak: number;
}

export interface DayStats {
  day: string;
  count: number;
}

export interface HourStats {
  hour: number;
  count: number;
}

export interface NotableSession {
  label: string;
  value: string;
  date: string;
  session_id: string;
}
