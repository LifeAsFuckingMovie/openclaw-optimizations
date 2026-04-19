/**
 * Database Schema for Insights Engine
 *
 * SQLite schema for tracking sessions, messages, and tool usage.
 * Inspired by Hermes Agent's insights system.
 */

// ============================================================================
// Schema Definition
// ============================================================================

export const SCHEMA_SQL = `
-- Sessions table
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,                    -- Platform source (telegram, discord, webchat, etc.)
  model TEXT NOT NULL,                     -- Model identifier (provider/model-id)
  started_at REAL NOT NULL,                -- Unix timestamp
  ended_at REAL,                           -- Unix timestamp (NULL if still active)
  message_count INTEGER DEFAULT 0,         -- Total messages in session
  tool_call_count INTEGER DEFAULT 0,       -- Total tool calls in session
  input_tokens INTEGER DEFAULT 0,         -- Total input tokens
  output_tokens INTEGER DEFAULT 0,         -- Total output tokens
  cache_read_tokens INTEGER DEFAULT 0,     -- Total cache read tokens
  cache_write_tokens INTEGER DEFAULT 0,    -- Total cache write tokens
  billing_provider TEXT,                   -- Billing provider (for cost estimation)
  billing_base_url TEXT,                   -- Billing base URL (for cost estimation)
  billing_mode TEXT,                       -- Billing mode (tokens, requests, etc.)
  estimated_cost_usd REAL,                  -- Estimated cost in USD
  actual_cost_usd REAL,                    -- Actual cost in USD (if available)
  cost_status TEXT,                        -- Cost status (estimated, actual, unknown)
  cost_source TEXT,                        -- Cost source (api, manual, etc.)
  system_prompt TEXT,                       -- System prompt (truncated if needed)
  model_config TEXT,                       -- Model config JSON
  metadata TEXT                            -- Additional metadata JSON
);

-- Messages table
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,                -- Foreign key to sessions.id
  role TEXT NOT NULL,                      -- Role (user, assistant, tool, system)
  content TEXT NOT NULL,                   -- Message content
  created_at REAL NOT NULL,                -- Unix timestamp
  tool_name TEXT,                          -- Tool name (for tool role)
  tool_call_id TEXT,                       -- Tool call ID (for tool role)
  tool_calls TEXT,                         -- Tool calls JSON (for assistant role)
  input_tokens INTEGER DEFAULT 0,          -- Input tokens for this message
  output_tokens INTEGER DEFAULT 0,         -- Output tokens for this message
  cache_read_tokens INTEGER DEFAULT 0,     -- Cache read tokens for this message
  cache_write_tokens INTEGER DEFAULT 0,    -- Cache write tokens for this message
  finish_reason TEXT,                      -- Finish reason (stop, length, etc.)
  model TEXT,                              -- Model used for this message
  metadata TEXT,                           -- Additional metadata JSON
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
);

-- Tool calls table (detailed tracking)
CREATE TABLE IF NOT EXISTS tool_calls (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,                -- Foreign key to sessions.id
  message_id TEXT,                         -- Foreign key to messages.id
  tool_name TEXT NOT NULL,                 -- Tool name
  tool_arguments TEXT,                     -- Tool arguments JSON
  tool_result TEXT,                        -- Tool result (truncated if needed)
  started_at REAL NOT NULL,                -- Unix timestamp
  ended_at REAL,                           -- Unix timestamp
  duration_ms REAL,                        -- Duration in milliseconds
  success BOOLEAN DEFAULT 1,               -- Success status
  error_message TEXT,                      -- Error message (if failed)
  metadata TEXT,                           -- Additional metadata JSON
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE SET NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_sessions_source ON sessions(source);
CREATE INDEX IF NOT EXISTS idx_sessions_model ON sessions(model);
CREATE INDEX IF NOT EXISTS idx_sessions_started_at ON sessions(started_at);
CREATE INDEX IF NOT EXISTS idx_sessions_ended_at ON sessions(ended_at);

CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id);
CREATE INDEX IF NOT EXISTS idx_messages_role ON messages(role);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);
CREATE INDEX IF NOT EXISTS idx_messages_tool_name ON messages(tool_name);

CREATE INDEX IF NOT EXISTS idx_tool_calls_session_id ON tool_calls(session_id);
CREATE INDEX IF NOT EXISTS idx_tool_calls_message_id ON tool_calls(message_id);
CREATE INDEX IF NOT EXISTS idx_tool_calls_tool_name ON tool_calls(tool_name);
CREATE INDEX IF NOT EXISTS idx_tool_calls_started_at ON tool_calls(started_at);
`;

// ============================================================================
// Types
// ============================================================================

export interface Session {
  id: string;
  source: string;
  model: string;
  started_at: number;
  ended_at?: number;
  message_count: number;
  tool_call_count: number;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  billing_provider?: string;
  billing_base_url?: string;
  billing_mode?: string;
  estimated_cost_usd?: number;
  actual_cost_usd?: number;
  cost_status?: string;
  cost_source?: string;
  system_prompt?: string;
  model_config?: string;
  metadata?: string;
}

export interface Message {
  id: string;
  session_id: string;
  role: 'user' | 'assistant' | 'tool' | 'system';
  content: string;
  created_at: number;
  tool_name?: string;
  tool_call_id?: string;
  tool_calls?: string;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  finish_reason?: string;
  model?: string;
  metadata?: string;
}

export interface ToolCall {
  id: string;
  session_id: string;
  message_id?: string;
  tool_name: string;
  tool_arguments: string;
  tool_result?: string;
  started_at: number;
  ended_at?: number;
  duration_ms?: number;
  success: boolean;
  error_message?: string;
  metadata?: string;
}

// ============================================================================
// Database Helper Functions
// ============================================================================

/**
 * Generate a unique ID for sessions, messages, or tool calls.
 */
export function generateId(prefix: string): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 15);
  return `${prefix}_${timestamp}_${random}`;
}

/**
 * Get current Unix timestamp.
 */
export function now(): number {
  return Date.now() / 1000;
}

/**
 * Format Unix timestamp as ISO string.
 */
export function formatTimestamp(timestamp: number): string {
  return new Date(timestamp * 1000).toISOString();
}

/**
 * Calculate duration in seconds from start and end timestamps.
 */
export function calculateDuration(started_at: number, ended_at?: number): number {
  if (!ended_at) {
    return 0;
  }
  return ended_at - started_at;
}

/**
 * Calculate duration in milliseconds from start and end timestamps.
 */
export function calculateDurationMs(started_at: number, ended_at?: number): number {
  if (!ended_at) {
    return 0;
  }
  return (ended_at - started_at) * 1000;
}
