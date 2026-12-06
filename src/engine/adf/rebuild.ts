import { isAllowed } from '../unicode/context';
import { codePointsOf, isInvisible } from '../unicode/sets';
import { isRecord, type AdfNode } from './types';

// Low-level edits on a cloned ADF document, addressed by the JSON paths the walker produced.

export type Path = readonly (string | number)[];

export function getAt(root: unknown, path: Path): Record<string, unknown> | undefined {
  let cur: unknown = root;
  for (const key of path) {
    if (Array.isArray(cur) && typeof key === 'number') cur = cur[key];
    else if (isRecord(cur) && typeof key === 'string') cur = cur[key];
    else return undefined;
  }
  return isRecord(cur) ? cur : undefined;
}

/** The array holding the node at `path` and its index there, when the path ends in ['content', i]. */
export function slotOf(root: unknown, path: Path): { list: unknown[]; index: number } | undefined {
  const index = path[path.length - 1];
  const key = path[path.length - 2];
  if (typeof index !== 'number' || key !== 'content') return undefined;
  const list = getAt(root, path.slice(0, -2))?.content;
  return Array.isArray(list) ? { list, index } : undefined;
}

/** Negative when `a` comes before `b` in document order (an ancestor before its descendants). */
export function comparePaths(a: Path, b: Path): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    const x = a[i];
    const y = b[i];
    if (x === y) continue;
    if (typeof x === 'number' && typeof y === 'number') return x - y;
    return String(x) < String(y) ? -1 : 1;
  }
  return a.length - b.length;
}

/**
 * Widen [start, end) over neighbouring invisible code points that their context does not allow,
 * so removing a run never leaves two stray invisibles side by side to form a new run.
 */
export function widenOverInvisibles(text: string, start: number, end: number): [number, number] {
  const { cps, offsets } = codePointsOf(text);
  let from = offsets.findIndex((o) => o >= start);
  let to = offsets.findIndex((o) => o >= end);
  if (from < 0) from = cps.length;
  if (to < 0) to = cps.length;
  const stray = (i: number): boolean => isInvisible(cps[i] ?? 0x20) && !isAllowed(cps, i);
  while (from > 0 && stray(from - 1)) from--;
  while (to < cps.length && stray(to)) to++;
  return [offsets[from] ?? start, offsets[to] ?? end];
}

export function textNode(text: string): AdfNode {
  return { type: 'text', text };
}

export function paragraph(text: string): AdfNode {
  return { type: 'paragraph', content: [textNode(text)] };
}

/** Remove text nodes left empty by edits, everywhere in the tree. Empty paragraphs stay. */
export function dropEmptyText(node: unknown): void {
  if (!isRecord(node) || !Array.isArray(node.content)) return;
  node.content = node.content.filter(
    (child) => !(isRecord(child) && child.type === 'text' && child.text === ''),
  );
  for (const child of node.content as unknown[]) dropEmptyText(child);
}
