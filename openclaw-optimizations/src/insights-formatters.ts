/**
 * Formatters for Insights Engine
 *
 * Format insights reports for terminal and gateway output.
 * Inspired by Hermes Agent's formatters.
 */

import {
  InsightsReport,
  OverviewStats,
  ModelBreakdown,
  PlatformBreakdown,
  ToolBreakdown,
  ActivityPatterns,
} from './insights-engine';
import {
  formatCostUsd,
  formatDurationCompact,
  formatTokenCount,
} from './usage-pricing';

// ============================================================================
// Terminal Formatter
// ============================================================================

export function formatTerminal(report: InsightsReport): string {
  if (report.empty) {
    return `No sessions found in the last ${report.days} days.`;
  }

  const lines: string[] = [];

  // Header
  lines.push('╔══════════════════════════════════════════════════════════════════╗');
  lines.push('║                    OpenClaw Usage Insights                      ║');
  lines.push('╚══════════════════════════════════════════════════════════════════╝');
  lines.push('');

  // Overview
  lines.push('📊 Overview');
  lines.push('─'.repeat(60));
  lines.push(formatOverview(report.overview));
  lines.push('');

  // Models
  if (report.models.length > 0) {
    lines.push('🤖 Models');
    lines.push('─'.repeat(60));
    lines.push(formatModels(report.models));
    lines.push('');
  }

  // Platforms
  if (report.platforms.length > 0) {
    lines.push('📱 Platforms');
    lines.push('─'.repeat(60));
    lines.push(formatPlatforms(report.platforms));
    lines.push('');
  }

  // Tools
  if (report.tools.length > 0) {
    lines.push('🔧 Top Tools');
    lines.push('─'.repeat(60));
    lines.push(formatTools(report.tools));
    lines.push('');
  }

  // Activity
  lines.push('📅 Activity Patterns');
  lines.push('─'.repeat(60));
  lines.push(formatActivity(report.activity));
  lines.push('');

  // Notable Sessions
  if (report.top_sessions.length > 0) {
    lines.push('🏆 Notable Sessions');
    lines.push('─'.repeat(60));
    lines.push(formatTopSessions(report.top_sessions));
    lines.push('');
  }

  // Footer
  lines.push(`Generated: ${new Date(report.generated_at * 1000).toISOString()}`);
  lines.push(`Time range: Last ${report.days} days${report.source_filter ? ` (source: ${report.source_filter})` : ''}`);

  return lines.join('\n');
}

function formatOverview(overview: OverviewStats): string {
  const lines: string[] = [];

  lines.push(`  Sessions:        ${overview.total_sessions}`);
  lines.push(`  Messages:        ${overview.total_messages.toLocaleString()}`);
  lines.push(`  Tool calls:      ${overview.total_tool_calls.toLocaleString()}`);
  lines.push(`  Tokens:          ${formatTokenCount(overview.total_tokens)}`);
  lines.push(`    Input:         ${formatTokenCount(overview.total_input_tokens)}`);
  lines.push(`    Output:        ${formatTokenCount(overview.total_output_tokens)}`);
  lines.push(`    Cache read:    ${formatTokenCount(overview.total_cache_read_tokens)}`);
  lines.push(`    Cache write:   ${formatTokenCount(overview.total_cache_write_tokens)}`);

  if (overview.total_hours > 0) {
    lines.push(`  Active time:     ${formatDurationCompact(overview.total_hours * 3600)}`);
    lines.push(`  Avg session:     ${formatDurationCompact(overview.avg_session_duration)}`);
  }

  if (overview.total_cost_usd > 0) {
    lines.push(`  Total cost:      ${formatCostUsd(overview.total_cost_usd)}`);
  }

  return lines.join('\n');
}

function formatModels(models: ModelBreakdown[]): string {
  const lines: string[] = [];

  for (const model of models.slice(0, 10)) {
    const modelShort = model.model.length > 25 ? model.model.slice(0, 22) + '...' : model.model;
    lines.push(
      `  ${modelShort.padEnd(25)} ` +
      `${model.sessions.toString().padStart(6)} sessions  ` +
      `${formatTokenCount(model.total_tokens).padStart(10)} tokens  ` +
      `${formatCostUsd(model.total_cost_usd).padStart(10)}`
    );
  }

  return lines.join('\n');
}

function formatPlatforms(platforms: PlatformBreakdown[]): string {
  const lines: string[] = [];

  for (const platform of platforms) {
    lines.push(
      `  ${platform.platform.padEnd(15)} ` +
      `${platform.sessions.toString().padStart(6)} sessions  ` +
      `${platform.messages.toLocaleString().padStart(10)} msgs  ` +
      `${formatTokenCount(platform.total_tokens).padStart(10)} tokens`
    );
  }

  return lines.join('\n');
}

function formatTools(tools: ToolBreakdown[]): string {
  const lines: string[] = [];

  for (const tool of tools.slice(0, 15)) {
    const toolShort = tool.tool.length > 30 ? tool.tool.slice(0, 27) + '...' : tool.tool;
    lines.push(
      `  ${toolShort.padEnd(30)} ` +
      `${tool.count.toLocaleString().padStart(8)} calls  ` +
      `${tool.percentage.toFixed(1).padStart(5)}%`
    );
  }

  return lines.join('\n');
}

function formatActivity(activity: ActivityPatterns): string {
  const lines: string[] = [];

  // Busiest day
  lines.push(`  Busiest day:     ${activity.busiest_day.day} (${activity.busiest_day.count} sessions)`);

  // Busiest hour
  const hour = activity.busiest_hour.hour;
  const ampm = hour < 12 ? 'AM' : 'PM';
  const displayHour = hour % 12 || 12;
  lines.push(`  Busiest hour:    ${displayHour}${ampm} (${activity.busiest_hour.count} sessions)`);

  // Active days
  if (activity.active_days > 0) {
    lines.push(`  Active days:     ${activity.active_days}`);
  }

  // Max streak
  if (activity.max_streak > 1) {
    lines.push(`  Best streak:     ${activity.max_streak} consecutive days`);
  }

  // Daily activity chart
  if (activity.by_day.length > 0) {
    lines.push('');
    lines.push('  Daily Activity:');
    const maxCount = Math.max(...activity.by_day.map((d: any) => d.count));
    for (const day of activity.by_day.slice(0, 7)) {
      const barLength = Math.round((day.count / maxCount) * 20);
      const bar = '█'.repeat(barLength);
      lines.push(`    ${day.day.padEnd(12)} ${bar.padEnd(20)} ${day.count}`);
    }
  }

  // Hourly activity chart
  if (activity.by_hour.length > 0) {
    lines.push('');
    lines.push('  Hourly Activity (top 5):');
    for (const hour of activity.by_hour.slice(0, 5)) {
      const ampm = hour.hour < 12 ? 'AM' : 'PM';
      const displayHour = hour.hour % 12 || 12;
      lines.push(`    ${displayHour.toString().padStart(2)}${ampm.padEnd(3)} ${hour.count} sessions`);
    }
  }

  return lines.join('\n');
}

function formatTopSessions(sessions: any[]): string {
  const lines: string[] = [];

  for (const session of sessions) {
    lines.push(
      `  ${session.label.padEnd(15)} ` +
      `${session.value.padEnd(18)} ` +
      `(${session.date}, ${session.session_id.slice(0, 8)}...)`
    );
  }

  return lines.join('\n');
}

// ============================================================================
// Gateway Formatter
// ============================================================================

export function formatGateway(report: InsightsReport): string {
  if (report.empty) {
    return `No sessions found in the last ${report.days} days.`;
  }

  const lines: string[] = [];

  // Header
  lines.push(`📊 **OpenClaw Insights** — Last ${report.days} days\n`);

  // Overview
  lines.push(`**Sessions:** ${report.overview.total_sessions} | **Messages:** ${report.overview.total_messages.toLocaleString()} | **Tool calls:** ${report.overview.total_tool_calls.toLocaleString()}`);
  lines.push(`**Tokens:** ${formatTokenCount(report.overview.total_tokens)} (in: ${formatTokenCount(report.overview.total_input_tokens)} / out: ${formatTokenCount(report.overview.total_output_tokens)})`);

  if (report.overview.total_hours > 0) {
    lines.push(`**Active time:** ~${formatDurationCompact(report.overview.total_hours * 3600)} | **Avg session:** ~${formatDurationCompact(report.overview.avg_session_duration)}`);
  }

  if (report.overview.total_cost_usd > 0) {
    lines.push(`**Total cost:** ${formatCostUsd(report.overview.total_cost_usd)}`);
  }

  lines.push('');

  // Models (top 5)
  if (report.models.length > 0) {
    lines.push('**🤖 Models:**');
    for (const model of report.models.slice(0, 5)) {
      const modelShort = model.model.length > 25 ? model.model.slice(0, 22) + '...' : model.model;
      lines.push(`  ${modelShort} — ${model.sessions} sessions, ${formatTokenCount(model.total_tokens)} tokens${model.total_cost_usd > 0 ? `, ${formatCostUsd(model.total_cost_usd)}` : ''}`);
    }
    lines.push('');
  }

  // Platforms (if multi-platform)
  if (report.platforms.length > 1) {
    lines.push('**📱 Platforms:**');
    for (const platform of report.platforms) {
      lines.push(`  ${platform.platform} — ${platform.sessions} sessions, ${platform.messages.toLocaleString()} msgs`);
    }
    lines.push('');
  }

  // Tools (top 8)
  if (report.tools.length > 0) {
    lines.push('**🔧 Top Tools:**');
    for (const tool of report.tools.slice(0, 8)) {
      lines.push(`  ${tool.tool} — ${tool.count.toLocaleString()} calls (${tool.percentage.toFixed(1)}%)`);
    }
    lines.push('');
  }

  // Activity summary
  const act = report.activity;
  if (act.busiest_day.count > 0 || act.busiest_hour.count > 0) {
    const hour = act.busiest_hour.hour;
    const ampm = hour < 12 ? 'AM' : 'PM';
    const displayHour = hour % 12 || 12;

    lines.push(`**📅 Busiest:** ${act.busiest_day.day} (${act.busiest_day.count} sessions), ${displayHour}${ampm} (${act.busiest_hour.count} sessions)`);

    if (act.active_days > 0) {
      lines.push(`**Active days:** ${act.active_days}`);
    }

    if (act.max_streak > 1) {
      lines.push(`**Best streak:** ${act.max_streak} consecutive days`);
    }
  }

  return lines.join('\n');
}

// ============================================================================
// JSON Formatter
// ============================================================================

export function formatJSON(report: InsightsReport): string {
  return JSON.stringify(report, null, 2);
}

// ============================================================================
// CSV Formatter
// ============================================================================

export function formatCSV(report: InsightsReport): string {
  const lines: string[] = [];

  // Overview
  lines.push('Overview');
  lines.push('metric,value');
  lines.push(`total_sessions,${report.overview.total_sessions}`);
  lines.push(`total_messages,${report.overview.total_messages}`);
  lines.push(`total_tool_calls,${report.overview.total_tool_calls}`);
  lines.push(`total_tokens,${report.overview.total_tokens}`);
  lines.push(`total_input_tokens,${report.overview.total_input_tokens}`);
  lines.push(`total_output_tokens,${report.overview.total_output_tokens}`);
  lines.push(`total_hours,${report.overview.total_hours}`);
  lines.push(`total_cost_usd,${report.overview.total_cost_usd}`);
  lines.push('');

  // Models
  lines.push('Models');
  lines.push('model,sessions,messages,tool_calls,total_tokens,total_cost_usd');
  for (const model of report.models) {
    lines.push(
      `${model.model},${model.sessions},${model.messages},${model.tool_calls},${model.total_tokens},${model.total_cost_usd}`
    );
  }
  lines.push('');

  // Platforms
  lines.push('Platforms');
  lines.push('platform,sessions,messages,tool_calls,total_tokens');
  for (const platform of report.platforms) {
    lines.push(
      `${platform.platform},${platform.sessions},${platform.messages},${platform.tool_calls},${platform.total_tokens}`
    );
  }
  lines.push('');

  // Tools
  lines.push('Tools');
  lines.push('tool,count,percentage');
  for (const tool of report.tools) {
    lines.push(`${tool.tool},${tool.count},${tool.percentage}`);
  }

  return lines.join('\n');
}
