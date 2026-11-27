import { DEFAULT_TAG_COLORS, DEFAULT_TAGS } from './types';

export interface LegacyTodoTreeSettings {
  tags?: string[];
  excludeGlobs?: string[];
  customHighlight?: Record<
    string,
    { foreground?: string; background?: string; iconColour?: string }
  >;
  regexCaseSensitive?: boolean;
}

export interface MigratedTodoPulseSettings {
  tags: string[];
  excludeGlobs: string[];
  tagColors: Record<string, string>;
  caseSensitive: boolean;
  importedFields: string[];
}

/**
 * Pure migrator that converts legacy `todo-tree.*` settings into clean `todopulse.*` settings.
 */
export function migrateTodoTreeSettings(
  legacy: LegacyTodoTreeSettings
): MigratedTodoPulseSettings {
  const importedFields: string[] = [];

  let tags = [...DEFAULT_TAGS] as string[];
  if (Array.isArray(legacy.tags) && legacy.tags.length > 0) {
    const dedup = new Set(
      legacy.tags.map((t) => String(t).trim().toUpperCase()).filter(Boolean)
    );
    if (dedup.size > 0) {
      tags = Array.from(dedup);
      importedFields.push('tags');
    }
  }

  let excludeGlobs: string[] = [];
  if (Array.isArray(legacy.excludeGlobs) && legacy.excludeGlobs.length > 0) {
    excludeGlobs = legacy.excludeGlobs
      .map((g) => String(g).trim())
      .filter(Boolean);
    if (excludeGlobs.length > 0) {
      importedFields.push('excludeGlobs');
    }
  }

  const tagColors: Record<string, string> = { ...DEFAULT_TAG_COLORS };
  if (legacy.customHighlight && typeof legacy.customHighlight === 'object') {
    let colorCount = 0;
    for (const [rawTag, style] of Object.entries(legacy.customHighlight)) {
      if (!style || typeof style !== 'object') continue;
      const color = style.background || style.foreground || style.iconColour;
      if (color && typeof color === 'string') {
        tagColors[rawTag.trim().toUpperCase()] = color;
        colorCount++;
      }
    }
    if (colorCount > 0) {
      importedFields.push('tagColors');
    }
  }

  let caseSensitive = false;
  if (typeof legacy.regexCaseSensitive === 'boolean') {
    caseSensitive = legacy.regexCaseSensitive;
    importedFields.push('caseSensitive');
  }

  return {
    tags,
    excludeGlobs,
    tagColors,
    caseSensitive,
    importedFields,
  };
}
