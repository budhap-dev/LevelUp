/**
 * Compiles one design challenge (content/challenges/<id>.md) into a brief, shown before an attempt is
 * submitted, and a reference solution, which is written to a separate file so the app only loads it afterwards.
 */
import matter from 'gray-matter';
import { slug as slugify } from 'github-slugger';
import { toString } from 'mdast-util-to-string';
import type { Heading, List, ListItem, Root, RootContent } from 'mdast';
import {
  ChallengeFrontmatter,
  type ChallengeBrief,
  type ChallengeSolution,
  type Deliverable,
  type RubricDimension,
  type SearchRecord,
} from '../../src/lib/content/schema.ts';
import { CHALLENGE_SECTIONS, type ChallengeSectionId } from '../../src/lib/content/constants.ts';
import type { Diagnostics } from './diagnostics.ts';
import { parseMarkdown, renderInline, renderNodes } from './markdown.ts';
import { plainText } from './search-records.ts';

export const DELIVERABLES_RANGE = [3, 7] as const;
export const RUBRIC_RANGE = [5, 6] as const;
export const HINTS_RANGE = [3, 5] as const;

export interface BuiltChallenge {
  brief: ChallengeBrief;
  solution: ChallengeSolution;
  search: SearchRecord;
}

const normalise = (s: string) =>
  s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim();
const HEADING_TO_ID = new Map<string, ChallengeSectionId>(CHALLENGE_SECTIONS.map((s) => [normalise(s.heading), s.id]));

const isHeading = (n: RootContent, depth: number): n is Heading => n.type === 'heading' && n.depth === depth;

/** "1. Network topology" → "Network topology". */
const stripNumbering = (title: string) => title.replace(/^\s*\d+[.)]\s*/, '').trim();

interface Block {
  title: string;
  key: string;
  heading: Heading;
  nodes: RootContent[];
}

/** Split nodes at H3 headings. Content before the first H3 is returned separately. */
function splitH3(nodes: RootContent[]): { before: RootContent[]; blocks: Block[] } {
  const before: RootContent[] = [];
  const blocks: Block[] = [];
  for (const node of nodes) {
    if (isHeading(node, 3)) {
      const title = stripNumbering(toString(node));
      blocks.push({ title, key: slugify(title), heading: node, nodes: [] });
    } else if (blocks.length) blocks.at(-1)!.nodes.push(node);
    else before.push(node);
  }
  return { before, blocks };
}

const hasContent = (nodes: RootContent[]) => nodes.some((n) => n.type !== 'html' && plainText([n]).length > 0);

/** `**1:** text`, `**4 — strong:** text` → [4, item nodes without the label]. */
function anchorOf(item: ListItem): [1 | 2 | 3 | 4, RootContent[]] | null {
  const [first, ...rest] = item.children;
  if (first?.type !== 'paragraph') return null;
  const [label, ...inline] = first.children;
  if (label?.type !== 'strong') return null;
  const m = /^([1-4])\b/.exec(toString(label));
  if (!m) return null;
  // Drop the separator left after the label (": ", " — ").
  const head = inline[0];
  if (head?.type === 'text') inline[0] = { ...head, value: head.value.replace(/^\s*[:—–-]?\s*/, '') };
  return [Number(m[1]) as 1 | 2 | 3 | 4, [{ ...first, children: inline }, ...rest]];
}

export async function buildChallenge({ file, source }: { file: string; source: string }, diag: Diagnostics): Promise<BuiltChallenge | null> {
  let parsed: matter.GrayMatterFile<string>;
  try {
    parsed = matter(source, {});
  } catch (e) {
    diag.error(file, `invalid YAML frontmatter: ${(e as Error).message}`);
    return null;
  }
  const fm = ChallengeFrontmatter.safeParse(parsed.data);
  if (!fm.success) {
    for (const issue of fm.error.issues) diag.error(file, `frontmatter ${issue.path.join('.') || '(root)'}: ${issue.message}`);
    return null;
  }
  const fmData = fm.data;
  if (file !== `challenges/${fmData.id}.md`) diag.error(file, `file should live at content/challenges/${fmData.id}.md`);

  // Split into the fixed H2 sections.
  const root: Root = parseMarkdown(parsed.content);
  const sections = new Map<ChallengeSectionId, RootContent[]>();
  let current: RootContent[] | null = null;
  for (const node of root.children) {
    if (isHeading(node, 2)) {
      const title = toString(node);
      const id = HEADING_TO_ID.get(normalise(title));
      if (!id) diag.error(file, `unknown section "## ${title}". Expected: ${CHALLENGE_SECTIONS.map((s) => s.heading).join(', ')}`);
      else if (sections.has(id)) diag.error(file, `duplicate section "## ${title}"`);
      current = id && !sections.has(id) ? [] : null;
      if (id && current) sections.set(id, current);
      continue;
    }
    if (current) current.push(node);
  }
  const missing = CHALLENGE_SECTIONS.filter((s) => !hasContent(sections.get(s.id) ?? []));
  if (missing.length) {
    diag.error(file, `missing or empty sections: ${missing.map((s) => s.heading).join(', ')}`);
    return null;
  }
  const section = (id: ChallengeSectionId) => sections.get(id)!;
  const inRange = (what: string, n: number, [min, max]: readonly [number, number]) => {
    if (n < min || n > max) diag.error(file, `${what}: found ${n}, expected ${min}–${max}`);
  };
  const uniqueKeys = (what: string, blocks: Block[]) => {
    const seen = new Set<string>();
    for (const b of blocks) {
      if (seen.has(b.key)) diag.error(file, `${what}: duplicate heading "${b.title}"`);
      seen.add(b.key);
    }
  };

  // Deliverables: one H3 each, with a prompt.
  const d = splitH3(section('deliverables'));
  if (hasContent(d.before)) diag.warn(file, 'Deliverables: text before the first "### " heading is ignored');
  inRange('Deliverables', d.blocks.length, DELIVERABLES_RANGE);
  uniqueKeys('Deliverables', d.blocks);
  const deliverables: Deliverable[] = [];
  for (const b of d.blocks) {
    if (!hasContent(b.nodes)) diag.error(file, `Deliverable "${b.title}" needs a prompt`);
    deliverables.push({ key: b.key, title: b.title, promptHtml: await renderNodes(b.nodes) });
  }

  // Rubric: one H3 per dimension, a description and a list of score anchors.
  const r = splitH3(section('rubric'));
  inRange('Rubric dimensions', r.blocks.length, RUBRIC_RANGE);
  uniqueKeys('Rubric', r.blocks);
  const rubric: RubricDimension[] = [];
  for (const b of r.blocks) {
    const anchors: RubricDimension['anchors'] = {};
    const description: RootContent[] = [];
    for (const node of b.nodes) {
      const items = node.type === 'list' ? (node as List).children.map(anchorOf) : [];
      if (items.length && items.every(Boolean)) {
        for (const [score, nodes] of items as [1 | 2 | 3 | 4, RootContent[]][]) anchors[score] = await renderInline(nodes);
      } else description.push(node);
    }
    if (!anchors[1] || !anchors[4]) diag.error(file, `Rubric "${b.title}" needs "**1:**" and "**4:**" anchors in a list`);
    if (!hasContent(description)) diag.error(file, `Rubric "${b.title}" needs a short description`);
    rubric.push({ key: b.key, title: b.title, descriptionHtml: await renderNodes(description), anchors });
  }

  // Hints: a list, gentlest first.
  const hintList = section('hints').find((n): n is List => n.type === 'list');
  const hintsHtml = hintList ? await Promise.all(hintList.children.map((item) => renderInline(item.children))) : [];
  inRange('Hints', hintsHtml.length, HINTS_RANGE);

  // Reference solution: an H3 per deliverable (same heading), plus optional extra H3s.
  const s = splitH3(section('reference-solution'));
  const byDeliverable: Record<string, string> = {};
  const extra: RootContent[] = [...s.before];
  const keys = new Set(deliverables.map((x) => x.key));
  for (const b of s.blocks) {
    if (keys.has(b.key)) byDeliverable[b.key] = await renderNodes(b.nodes);
    else extra.push(b.heading, ...b.nodes);
  }
  const unanswered = deliverables.filter((x) => !byDeliverable[x.key]);
  if (unanswered.length) diag.error(file, `Reference Solution has no "### " section for: ${unanswered.map((x) => x.title).join(', ')}`);
  const solutionHasDiagram = section('reference-solution').some((n) => n.type === 'code' && n.lang === 'mermaid');
  if (!solutionHasDiagram) diag.error(file, 'Reference Solution needs at least one ```mermaid diagram');

  const meta = { ...fmData, deliverableCount: deliverables.length, rubricKeys: rubric.map((x) => x.key) };
  const scenarioText = plainText(section('scenario'));
  return {
    brief: {
      meta,
      scenarioHtml: await renderNodes(section('scenario')),
      requirementsHtml: await renderNodes(section('requirements')),
      constraintsHtml: await renderNodes(section('constraints')),
      deliverables,
      rubric,
      hintsHtml,
    },
    solution: {
      id: meta.id,
      byDeliverable,
      extraHtml: await renderNodes(extra),
      commonMistakesHtml: await renderNodes(section('common-mistakes')),
    },
    search: {
      id: `challenge:${meta.id}`,
      kind: 'challenge',
      topicId: meta.relatedTopics[0]!,
      topicTitle: 'Design challenge',
      title: meta.title,
      text: `${meta.summary} ${scenarioText}`.slice(0, 400),
      tags: [meta.area],
      anchor: meta.id,
    },
  };
}
