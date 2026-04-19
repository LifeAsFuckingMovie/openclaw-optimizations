/**
 * Usage Pricing
 *
 * Pricing information for various LLM providers and models.
 * Used for cost estimation in the insights engine.
 * Inspired by Hermes Agent's usage pricing system.
 */

// ============================================================================
// Types
// ============================================================================

export interface UsagePricing {
  inputPricePer1M: number;      // Price per 1M input tokens (USD)
  outputPricePer1M: number;     // Price per 1M output tokens (USD)
  cacheReadPricePer1M?: number; // Price per 1M cache read tokens (USD)
  cacheWritePricePer1M?: number; // Price per 1M cache write tokens (USD)
}

export interface CanonicalUsage {
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
}

export interface CostEstimate {
  amount_usd: number;
  status: 'known' | 'estimated' | 'unknown';
  provider?: string;
  model?: string;
}

// ============================================================================
// Default Pricing Database
// ============================================================================

/**
 * Default pricing for popular models.
 * Prices are in USD per 1M tokens.
 */
export const DEFAULT_PRICING: Record<string, UsagePricing> = {
  // OpenAI
  'gpt-4o': {
    inputPricePer1M: 5.0,
    outputPricePer1M: 15.0,
  },
  'gpt-4o-mini': {
    inputPricePer1M: 0.15,
    outputPricePer1M: 0.6,
  },
  'gpt-4-turbo': {
    inputPricePer1M: 10.0,
    outputPricePer1M: 30.0,
  },
  'gpt-4': {
    inputPricePer1M: 30.0,
    outputPricePer1M: 60.0,
  },
  'gpt-3.5-turbo': {
    inputPricePer1M: 0.5,
    outputPricePer1M: 1.5,
  },

  // Anthropic
  'claude-3.5-sonnet': {
    inputPricePer1M: 3.0,
    outputPricePer1M: 15.0,
    cacheReadPricePer1M: 0.3,
    cacheWritePricePer1M: 3.75,
  },
  'claude-3.5-sonnet-20241022': {
    inputPricePer1M: 3.0,
    outputPricePer1M: 15.0,
    cacheReadPricePer1M: 0.3,
    cacheWritePricePer1M: 3.75,
  },
  'claude-3-opus': {
    inputPricePer1M: 15.0,
    outputPricePer1M: 75.0,
  },
  'claude-3-sonnet': {
    inputPricePer1M: 3.0,
    outputPricePer1M: 15.0,
  },
  'claude-3-haiku': {
    inputPricePer1M: 0.25,
    outputPricePer1M: 1.25,
  },

  // Google
  'gemini-1.5-pro': {
    inputPricePer1M: 3.5,
    outputPricePer1M: 10.5,
  },
  'gemini-1.5-flash': {
    inputPricePer1M: 0.075,
    outputPricePer1M: 0.3,
  },
  'gemini-1.0-pro': {
    inputPricePer1M: 0.5,
    outputPricePer1M: 1.5,
  },

  // Meta (Llama via various providers)
  'llama-3.1-405b': {
    inputPricePer1M: 2.7,
    outputPricePer1M: 2.7,
  },
  'llama-3.1-70b': {
    inputPricePer1M: 0.67,
    outputPricePer1M: 0.67,
  },
  'llama-3.1-8b': {
    inputPricePer1M: 0.08,
    outputPricePer1M: 0.08,
  },
  'llama-3-70b': {
    inputPricePer1M: 0.99,
    outputPricePer1M: 0.99,
  },

  // Mistral
  'mistral-large': {
    inputPricePer1M: 4.0,
    outputPricePer1M: 12.0,
  },
  'mistral-medium': {
    inputPricePer1M: 2.7,
    outputPricePer1M: 8.1,
  },
  'mistral-small': {
    inputPricePer1M: 0.2,
    outputPricePer1M: 0.6,
  },
  'mixtral-8x7b': {
    inputPricePer1M: 0.27,
    outputPricePer1M: 0.27,
  },

  // Cohere
  'command-r-plus': {
    inputPricePer1M: 3.0,
    outputPricePer1M: 15.0,
  },
  'command-r': {
    inputPricePer1M: 0.5,
    outputPricePer1M: 1.5,
  },

  // xAI
  'grok-2': {
    inputPricePer1M: 2.0,
    outputPricePer1M: 16.0,
  },
  'grok-beta': {
    inputPricePer1M: 5.0,
    outputPricePer1M: 15.0,
  },

  // Perplexity
  'sonar-medium-online': {
    inputPricePer1M: 3.0,
    outputPricePer1M: 15.0,
  },
  'sonar-small-online': {
    inputPricePer1M: 0.2,
    outputPricePer1M: 0.2,
  },
};

// ============================================================================
// Pricing Lookup
// ============================================================================

/**
 * Check if a model has known pricing.
 */
export function hasKnownPricing(
  model: string,
  provider?: string,
  base_url?: string
): boolean {
  // Check exact model match
  if (model in DEFAULT_PRICING) {
    return true;
  }

  // Check for partial matches (e.g., "gpt-4o" matches "gpt-4o-2024-05-13")
  for (const key of Object.keys(DEFAULT_PRICING)) {
    if (model.startsWith(key) || key.startsWith(model)) {
      return true;
    }
  }

  return false;
}

/**
 * Get pricing for a model.
 * Returns undefined if pricing is unknown.
 */
export function getPricing(
  model: string,
  provider?: string,
  base_url?: string
): UsagePricing | undefined {
  // Check exact model match
  if (model in DEFAULT_PRICING) {
    return DEFAULT_PRICING[model];
  }

  // Check for partial matches
  for (const key of Object.keys(DEFAULT_PRICING)) {
    if (model.startsWith(key) || key.startsWith(model)) {
      return DEFAULT_PRICING[key];
    }
  }

  return undefined;
}

// ============================================================================
// Cost Estimation
// ============================================================================

/**
 * Estimate cost for a given usage.
 */
export function estimateUsageCost(
  model: string,
  usage: CanonicalUsage,
  provider?: string,
  base_url?: string
): CostEstimate {
  const pricing = getPricing(model, provider, base_url);

  if (!pricing) {
    return {
      amount_usd: 0,
      status: 'unknown',
      provider,
      model,
    };
  }

  // Calculate input cost
  const inputCost = (usage.input_tokens / 1_000_000) * pricing.inputPricePer1M;

  // Calculate output cost
  const outputCost = (usage.output_tokens / 1_000_000) * pricing.outputPricePer1M;

  // Calculate cache read cost (if available)
  let cacheReadCost = 0;
  if (usage.cache_read_tokens && pricing.cacheReadPricePer1M) {
    cacheReadCost = (usage.cache_read_tokens / 1_000_000) * pricing.cacheReadPricePer1M;
  }

  // Calculate cache write cost (if available)
  let cacheWriteCost = 0;
  if (usage.cache_write_tokens && pricing.cacheWritePricePer1M) {
    cacheWriteCost = (usage.cache_write_tokens / 1_000_000) * pricing.cacheWritePricePer1M;
  }

  const totalCost = inputCost + outputCost + cacheReadCost + cacheWriteCost;

  return {
    amount_usd: totalCost,
    status: 'known',
    provider,
    model,
  };
}

/**
 * Estimate cost for a session.
 */
export function estimateSessionCost(session: any): CostEstimate {
  const usage: CanonicalUsage = {
    input_tokens: session.input_tokens || 0,
    output_tokens: session.output_tokens || 0,
    cache_read_tokens: session.cache_read_tokens || 0,
    cache_write_tokens: session.cache_write_tokens || 0,
  };

  return estimateUsageCost(
    session.model,
    usage,
    session.billing_provider,
    session.billing_base_url
  );
}

// ============================================================================
// Formatting
// ============================================================================

/**
 * Format cost as USD string.
 */
export function formatCostUsd(cost: number): string {
  if (cost < 0.01) {
    return `$${(cost * 100).toFixed(2)}¢`;
  }
  return `$${cost.toFixed(2)}`;
}

/**
 * Format duration in a compact format.
 */
export function formatDurationCompact(seconds: number): string {
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.round(seconds % 60);
    return `${minutes}m${remainingSeconds}s`;
  }
  const hours = Math.floor(seconds / 3600);
  const remainingMinutes = Math.floor((seconds % 3600) / 60);
  return `${hours}h${remainingMinutes}m`;
}

/**
 * Format token count with suffix.
 */
export function formatTokenCount(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1)}M`;
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1)}K`;
  }
  return tokens.toString();
}
