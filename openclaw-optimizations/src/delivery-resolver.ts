/**
 * Delivery Target Resolver for Cron Scheduler
 *
 * Resolves cron job delivery targets to concrete platform and chat IDs.
 * Inspired by Hermes Agent's delivery target resolution.
 */

// ============================================================================
// Types
// ============================================================================

export interface DeliveryTarget {
  platform: string;
  chatId: string;
  threadId?: string;
}

export interface JobOrigin {
  platform: string;
  chatId: string;
  threadId?: string;
}

export interface CronJob {
  id?: string;
  name?: string;
  origin?: JobOrigin;
}

// ============================================================================
// Platform Configuration
// ============================================================================

/**
 * Valid delivery platforms.
 */
export const KNOWN_DELIVERY_PLATFORMS = new Set([
  'telegram',
  'discord',
  'slack',
  'whatsapp',
  'signal',
  'matrix',
  'mattermost',
  'homeassistant',
  'dingtalk',
  'feishu',
  'wecom',
  'wecom_callback',
  'weixin',
  'sms',
  'email',
  'webhook',
  'bluebubbles',
  'qqbot',
]);

/**
 * Platform-specific home target environment variables.
 */
export const HOME_TARGET_ENV_VARS: Record<string, string> = {
  matrix: 'MATRIX_HOME_ROOM',
  telegram: 'TELEGRAM_HOME_CHANNEL',
  discord: 'DISCORD_HOME_CHANNEL',
  slack: 'SLACK_HOME_CHANNEL',
  signal: 'SIGNAL_HOME_CHANNEL',
  mattermost: 'MATTERMOST_HOME_CHANNEL',
  sms: 'SMS_HOME_CHANNEL',
  email: 'EMAIL_HOME_ADDRESS',
  dingtalk: 'DINGTALK_HOME_CHANNEL',
  feishu: 'FEISHU_HOME_CHANNEL',
  wecom: 'WECOM_HOME_CHANNEL',
  weixin: 'WEIXIN_HOME_CHANNEL',
  bluebubbles: 'BLUEBUBBLES_HOME_CHANNEL',
  qqbot: 'QQBOT_HOME_CHANNEL',
};

/**
 * Legacy environment variable names for backward compatibility.
 */
export const LEGACY_HOME_TARGET_ENV_VARS: Record<string, string> = {
  QQBOT_HOME_CHANNEL: 'QQ_HOME_CHANNEL',
};

/**
 * Silent marker for cron jobs that should not deliver output.
 */
export const SILENT_MARKER = '[SILENT]';

// ============================================================================
// Delivery Target Resolver
// ============================================================================

export class DeliveryTargetResolver {
  /**
   * Resolve a single delivery target for a cron job.
   *
   * @param job - Cron job with optional origin
   * @param deliverValue - Delivery target specification
   * @returns Resolved delivery target or null if cannot resolve
   */
  static resolveTarget(job: CronJob, deliverValue: string): DeliveryTarget | null {
    const origin = this.extractOrigin(job);

    // Handle "local" target
    if (deliverValue === 'local') {
      return null;
    }

    // Handle "origin" target
    if (deliverValue === 'origin') {
      if (origin) {
        return {
          platform: origin.platform,
          chatId: String(origin.chatId),
          threadId: origin.threadId,
        };
      }

      // Origin missing, try platform home channels as fallback
      return this.tryHomeChannelFallback();
    }

    // Handle "platform:chat_id" format
    if (deliverValue.includes(':')) {
      return this.resolvePlatformChatId(deliverValue, origin);
    }

    // Handle platform name only (use home channel)
    return this.resolvePlatformOnly(deliverValue, origin);
  }

  /**
   * Extract origin from job.
   */
  private static extractOrigin(job: CronJob): JobOrigin | null {
    const origin = job.origin;
    if (!origin) {
      return null;
    }

    const platform = origin.platform;
    const chatId = origin.chatId;

    if (platform && chatId) {
      return origin;
    }

    return null;
  }

  /**
   * Try platform home channels as fallback when origin is missing.
   */
  private static tryHomeChannelFallback(): DeliveryTarget | null {
    for (const platformName of Object.keys(HOME_TARGET_ENV_VARS)) {
      const chatId = this.getHomeTargetChatId(platformName);
      if (chatId) {
        return {
          platform: platformName,
          chatId,
          threadId: undefined,
        };
      }
    }

    return null;
  }

  /**
   * Resolve "platform:chat_id" format.
   */
  private static resolvePlatformChatId(deliverValue: string, origin: JobOrigin | null): DeliveryTarget | null {
    const [platformName, rest] = deliverValue.split(':', 2);
    const platformKey = platformName.toLowerCase();

    // Parse chat ID and thread ID
    const { chatId, threadId } = this.parseChatIdAndThread(rest);

    // Resolve friendly channel names (if channel directory is available)
    const resolved = this.resolveChannelName(platformKey, chatId);
    const finalChatId = resolved || chatId;

    return {
      platform: platformName,
      chatId: finalChatId,
      threadId,
    };
  }

  /**
   * Resolve platform name only (use home channel or origin).
   */
  private static resolvePlatformOnly(deliverValue: string, origin: JobOrigin | null): DeliveryTarget | null {
    const platformName = deliverValue.toLowerCase();

    // Check if this is a known platform
    if (!KNOWN_DELIVERY_PLATFORMS.has(platformName)) {
      return null;
    }

    // If we have origin and it matches the platform, use origin's chat ID
    if (origin && origin.platform === platformName) {
      return {
        platform: platformName,
        chatId: String(origin.chatId),
        threadId: origin.threadId,
      };
    }

    // Otherwise, use platform's home channel
    const chatId = this.getHomeTargetChatId(platformName);
    if (!chatId) {
      return null;
    }

    return {
      platform: platformName,
      chatId,
      threadId: undefined,
    };
  }

  /**
   * Parse chat ID and thread ID from a string.
   */
  public static parseChatIdAndThread(value: string): { chatId: string; threadId?: string } {
    // Check for thread ID format (chatId/threadId)
    if (value.includes('/')) {
      const [chatId, threadId] = value.split('/', 2);
      return { chatId, threadId };
    }

    return { chatId: value };
  }

  /**
   * Get home target chat ID for a platform.
   */
  static getHomeTargetChatId(platformName: string): string {
    const envVar = HOME_TARGET_ENV_VARS[platformName.toLowerCase()];
    if (!envVar) {
      return '';
    }

    let value = process.env[envVar] || '';

    // Try legacy env var if primary is unset
    if (!value) {
      const legacyEnvVar = LEGACY_HOME_TARGET_ENV_VARS[envVar];
      if (legacyEnvVar) {
        value = process.env[legacyEnvVar] || '';
      }
    }

    return value;
  }

  /**
   * Resolve friendly channel name to actual chat ID.
   * This is a placeholder - actual implementation would depend on channel directory.
   */
  private static resolveChannelName(platform: string, name: string): string | null {
    // In a real implementation, this would query the channel directory
    // For now, return null (no resolution)
    return null;
  }

  /**
   * Check if output should be delivered (not silent).
   */
  static shouldDeliver(output: string): boolean {
    if (!output || !output.trim()) {
      return false;
    }

    return !output.trim().startsWith(SILENT_MARKER);
  }

  /**
   * Strip silent marker from output if present.
   */
  static stripSilentMarker(output: string): string {
    if (!output) {
      return '';
    }

    const trimmed = output.trim();
    if (trimmed.startsWith(SILENT_MARKER)) {
      return trimmed.slice(SILENT_MARKER.length).trim();
    }

    return output;
  }

  /**
   * Validate a platform name.
   */
  static isValidPlatform(platform: string): boolean {
    return KNOWN_DELIVERY_PLATFORMS.has(platform.toLowerCase());
  }

  /**
   * Get all known platforms.
   */
  static getKnownPlatforms(): string[] {
    return Array.from(KNOWN_DELIVERY_PLATFORMS);
  }

  /**
   * Get home target environment variable for a platform.
   */
  static getHomeTargetEnvVar(platform: string): string | null {
    return HOME_TARGET_ENV_VARS[platform.toLowerCase()] || null;
  }
}

// ============================================================================
// Helpers
// ============================================================================

/**
 * Parse a delivery target string into platform and chat ID.
 */
export function parseDeliveryTarget(target: string): { platform: string; chatId: string; threadId?: string } | null {
  if (!target || !target.includes(':')) {
    return null;
  }

  const [platform, rest] = target.split(':', 2);
  const { chatId, threadId } = DeliveryTargetResolver.parseChatIdAndThread(rest);

  return {
    platform,
    chatId,
    threadId,
  };
}

/**
 * Format a delivery target as a string.
 */
export function formatDeliveryTarget(target: DeliveryTarget): string {
  let result = `${target.platform}:${target.chatId}`;

  if (target.threadId) {
    result += `/${target.threadId}`;
  }

  return result;
}

/**
 * Check if a delivery target is valid.
 */
export function isValidDeliveryTarget(target: DeliveryTarget): boolean {
  if (!target.platform || !target.chatId) {
    return false;
  }

  if (!DeliveryTargetResolver.isValidPlatform(target.platform)) {
    return false;
  }

  return true;
}
