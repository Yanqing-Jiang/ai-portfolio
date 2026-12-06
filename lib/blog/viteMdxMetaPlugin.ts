import { readFile } from 'node:fs/promises';

/**
 * Extracts `export const frontmatter = { ... };` from an `.mdx` source string
 * so metadata-only imports (`*.mdx?meta`) never pull MDX bodies or Shiki token
 * trees into the client bundle.
 */
function extractFrontmatterExport(source: string, filePath: string): string {
  const startMatch = /export\s+const\s+frontmatter\s*=\s*\{/.exec(source);
  if (!startMatch) {
    throw new Error(`[mdx-meta] Could not find "export const frontmatter = {" in ${filePath}`);
  }

  const braceStart = startMatch.index + startMatch[0].length - 1;
  let depth = 0;
  let i = braceStart;
  let quote: string | null = null;
  let inLineComment = false;
  let inBlockComment = false;

  for (; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (quote) {
      if (ch === '\\') {
        i++;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }

    if (ch === '/' && next === '/') {
      inLineComment = true;
      i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      inBlockComment = true;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        let end = i + 1;
        if (source[end] === ';') end++;
        return `${source.slice(startMatch.index, end)}\n`;
      }
    }
  }

  throw new Error(`[mdx-meta] Unterminated frontmatter object in ${filePath}`);
}

export function mdxMetaPlugin() {
  const QUERY = '?meta';
  const VIRTUAL_PREFIX = '\0mdx-meta:';
  const VIRTUAL_SUFFIX = '.js';
  return {
    name: 'mdx-frontmatter-meta',
    enforce: 'pre' as const,
    async resolveId(
      this: { resolve: (source: string, importer?: string, opts?: { skipSelf?: boolean }) => Promise<{ id: string } | null> },
      source: string,
      importer?: string,
      options?: Record<string, unknown>
    ) {
      if (!source.endsWith(`.mdx${QUERY}`)) return null;
      const cleanSource = source.slice(0, -QUERY.length);
      const resolved = await this.resolve(cleanSource, importer, { ...options, skipSelf: true });
      if (!resolved) return null;
      return `${VIRTUAL_PREFIX}${resolved.id}${VIRTUAL_SUFFIX}`;
    },
    async load(id: string) {
      if (!id.startsWith(VIRTUAL_PREFIX) || !id.endsWith(VIRTUAL_SUFFIX)) return null;
      const filePath = id.slice(VIRTUAL_PREFIX.length, -VIRTUAL_SUFFIX.length);
      const source = await readFile(filePath, 'utf-8');
      return extractFrontmatterExport(source, filePath);
    },
  };
}
