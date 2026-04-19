/**
 * Skill Metadata Module
 *
 * YAML frontmatter parsing, platform compatibility, config variables.
 */

import * as yaml from 'js-yaml';

// ============================================================================
// Types
// ============================================================================

export interface SkillMetadata {
  name: string;
  description: string;
  version?: string;
  platforms?: string[];
  metadata?: {
    openclaw?: {
      tags?: string[];
      config?: SkillConfigVar[];
      requires_toolsets?: string[];
      fallback_for_toolsets?: string[];
      related_skills?: string[];
    };
  };
}

export interface SkillConfigVar {
  key: string;
  description: string;
  default?: any;
  prompt?: string;
}

export interface SkillConditions {
  requiresToolsets: string[];
  fallbackForToolsets: string[];
  requiresTools: string[];
  fallbackForTools: string[];
}

// ============================================================================
// Platform Mapping
// ============================================================================

const PLATFORM_MAP: Record<string, string> = {
  macos: 'darwin',
  linux: 'linux',
  windows: 'win32',
};

// ============================================================================
// YAML Frontmatter Parsing
// ============================================================================

export function parseFrontmatter(content: string): [SkillMetadata, string] {
  const frontmatter: SkillMetadata = {
    name: '',
    description: '',
  };
  let body = content;

  if (!content.startsWith('---')) {
    return [frontmatter, body];
  }

  const endMatch = content.search(/\n---\s*\n/);
  if (endMatch === -1) {
    return [frontmatter, body];
  }

  const yamlContent = content.slice(3, endMatch + 3);
  body = content.slice(endMatch + 6);

  try {
    const parsed = yaml.load(yamlContent) as any;
    if (parsed && typeof parsed === 'object') {
      Object.assign(frontmatter, parsed);
    }
  } catch (error) {
    // Fallback: simple key:value parsing for malformed YAML
    for (const line of yamlContent.trim().split('\n')) {
      if (!line.includes(':')) continue;
      const [key, ...valueParts] = line.split(':');
      const value = valueParts.join(':').trim();
      if (key && value) {
        (frontmatter as any)[key.trim()] = value;
      }
    }
  }

  return [frontmatter, body];
}

// ============================================================================
// Platform Compatibility
// ============================================================================

export function skillMatchesPlatform(frontmatter: SkillMetadata): boolean {
  if (!frontmatter.platforms || frontmatter.platforms.length === 0) {
    return true;
  }

  const platform = process.platform;
  return frontmatter.platforms.some(p => PLATFORM_MAP[p] === platform || p === platform);
}

// ============================================================================
// Config Variables
// ============================================================================

export function extractSkillConfigVars(frontmatter: SkillMetadata): SkillConfigVar[] {
  return frontmatter.metadata?.openclaw?.config || [];
}

// ============================================================================
// Conditions
// ============================================================================

export function extractSkillConditions(frontmatter: SkillMetadata): SkillConditions {
  return {
    requiresToolsets: frontmatter.metadata?.openclaw?.requires_toolsets || [],
    fallbackForToolsets: frontmatter.metadata?.openclaw?.fallback_for_toolsets || [],
    requiresTools: [],
    fallbackForTools: [],
  };
}

// ============================================================================
// Description
// ============================================================================

export function extractSkillDescription(frontmatter: SkillMetadata): string {
  return frontmatter.description || '';
}
