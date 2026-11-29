const THEME_PATTERN = /#([\p{L}\p{N}_-]{2,30})/gu;

export function themesIn(text: string): string[] {
  return [...new Set([...text.matchAll(THEME_PATTERN)].map((match) => (match[1] ?? '').toLowerCase()))];
}

/** Splits text into plain runs and `#theme` runs so themes can be rendered as links. */
export function splitThemes(text: string): Array<{ text: string; theme: string | null }> {
  const parts: Array<{ text: string; theme: string | null }> = [];
  let last = 0;
  for (const match of text.matchAll(THEME_PATTERN)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ text: text.slice(last, start), theme: null });
    parts.push({ text: match[0], theme: (match[1] ?? '').toLowerCase() });
    last = start + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), theme: null });
  return parts;
}

export function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}
