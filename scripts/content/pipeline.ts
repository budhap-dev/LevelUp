import { readdir, readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import type { z } from 'zod';
import {
  GlossaryFile,
  GroupsFile,
  PathsFile,
  type ChallengeBrief,
  type ChallengeSolution,
  type GlossaryEntry,
  type Manifest,
  type SearchRecord,
  type Topic,
} from '../../src/lib/content/schema.ts';
import { Diagnostics } from './diagnostics.ts';
import { PRECACHE_MAX_BYTES } from '../pwa/precache-scope.ts';
import { buildTopic, type BuiltTopic } from './build-topic.ts';
import { buildChallenge, type BuiltChallenge } from './build-challenge.ts';

/** content/challenges holds design challenges, not a topic group. */
export const CHALLENGES_DIR = 'challenges';

export interface ContentBuild {
  manifest: Manifest;
  topics: Topic[];
  glossary: GlossaryEntry[];
  challenges: { brief: ChallengeBrief; solution: ChallengeSolution }[];
  search: SearchRecord[];
  diagnostics: Diagnostics;
}

async function readJson<S extends z.ZodType>(file: string, schema: S, rel: string, diag: Diagnostics): Promise<z.output<S> | null> {
  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(file, 'utf8'));
  } catch (e) {
    diag.error(rel, `could not read JSON: ${(e as Error).message}`);
    return null;
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    for (const issue of result.error.issues) diag.error(rel, `${issue.path.join('.') || '(root)'}: ${issue.message}`);
    return null;
  }
  return result.data;
}

/** Read, validate and compile everything under the content directory. Never throws on content problems. */
export async function buildContent(contentDir: string): Promise<ContentBuild> {
  const diag = new Diagnostics();
  const groups = (await readJson(path.join(contentDir, 'groups.json'), GroupsFile, 'groups.json', diag)) ?? [];
  const paths = (await readJson(path.join(contentDir, 'paths.json'), PathsFile, 'paths.json', diag)) ?? [];
  const groupIds = new Set(groups.map((g) => g.id));
  // The glossary is optional; a missing file just means no entries.
  const glossaryPath = path.join(contentDir, 'glossary.json');
  const hasGlossary = await readFile(glossaryPath, 'utf8').then(() => true, () => false);
  const glossary = hasGlossary ? ((await readJson(glossaryPath, GlossaryFile, 'glossary.json', diag)) ?? []) : [];

  const dupGroups = groups.filter((g, i) => groups.findIndex((x) => x.id === g.id) !== i);
  dupGroups.forEach((g) => diag.error('groups.json', `duplicate group id "${g.id}"`));

  const entries = await readdir(contentDir, { withFileTypes: true });
  const files: string[] = [];
  const challengeFiles: string[] = [];
  for (const entry of entries) {
    if (entry.isDirectory() && entry.name === CHALLENGES_DIR) {
      if (groupIds.has(CHALLENGES_DIR)) diag.error('groups.json', `"${CHALLENGES_DIR}" is reserved for design challenges`);
      const inner = await readdir(path.join(contentDir, entry.name), { withFileTypes: true });
      for (const f of inner) if (f.isFile() && f.name.endsWith('.md') && !f.name.startsWith('_')) challengeFiles.push(`${entry.name}/${f.name}`);
      continue;
    }
    if (entry.isDirectory()) {
      if (!groupIds.has(entry.name)) {
        diag.error(`${entry.name}/`, `folder is not a group in groups.json`);
        continue;
      }
      const inner = await readdir(path.join(contentDir, entry.name), { withFileTypes: true });
      for (const f of inner) {
        if (f.isFile() && f.name.endsWith('.md')) files.push(`${entry.name}/${f.name}`);
        else if (f.isFile() && f.name.endsWith('.mdx')) diag.error(`${entry.name}/${f.name}`, 'use .md, not .mdx');
      }
    } else if (entry.isFile() && !['groups.json', 'paths.json', 'glossary.json', '_template.md', 'README.md'].includes(entry.name)) {
      diag.warn(entry.name, 'unexpected file in content root (ignored)');
    }
  }
  files.sort();

  const topics: BuiltTopic[] = [];
  for (const file of files) {
    const source = await readFile(path.join(contentDir, file), 'utf8');
    const topic = await buildTopic({ file, source }, diag);
    if (topic) topics.push(topic);
  }

  // Cross-reference checks.
  const byId = new Map<string, BuiltTopic>();
  for (const t of topics) {
    if (byId.has(t.meta.id)) diag.error(`${t.meta.group}/${t.meta.id}.md`, `duplicate topic id "${t.meta.id}"`);
    byId.set(t.meta.id, t);
  }
  for (const t of topics) {
    const file = `${t.meta.group}/${t.meta.id}.md`;
    if (!groupIds.has(t.meta.group)) diag.error(file, `group "${t.meta.group}" is not defined in groups.json`);
    for (const r of t.meta.related) if (!byId.has(r)) diag.error(file, `related topic "${r}" does not exist`);
  }
  for (const p of paths) {
    const seen = new Set<string>();
    for (const step of p.steps) {
      if (!byId.has(step.topicId)) diag.error('paths.json', `path "${p.id}" references unknown topic "${step.topicId}"`);
      if (seen.has(step.topicId)) diag.error('paths.json', `path "${p.id}" lists "${step.topicId}" twice`);
      seen.add(step.topicId);
    }
  }

  // Design challenges, checked against the topics, their questions and the paths.
  const challenges: BuiltChallenge[] = [];
  for (const file of challengeFiles.sort()) {
    const built = await buildChallenge({ file, source: await readFile(path.join(contentDir, file), 'utf8') }, diag);
    if (built) challenges.push(built);
  }
  const questionRefs = new Set(topics.flatMap((t) => t.questions.map((q) => `${t.meta.id}#${q.id}`)));
  const pathIds = new Set(paths.map((p) => p.id));
  const challengeIds = new Set<string>();
  for (const { brief } of challenges) {
    const { meta } = brief;
    const file = `${CHALLENGES_DIR}/${meta.id}.md`;
    if (challengeIds.has(meta.id)) diag.error(file, `duplicate challenge id "${meta.id}"`);
    challengeIds.add(meta.id);
    for (const r of meta.relatedTopics) if (!byId.has(r)) diag.error(file, `related topic "${r}" does not exist`);
    for (const q of meta.relatedQuestions) if (!questionRefs.has(q)) diag.error(file, `related question "${q}" does not exist`);
    for (const p of meta.paths) if (!pathIds.has(p)) diag.error(file, `path "${p}" does not exist`);
  }
  const challengeById = new Map(challenges.map((c) => [c.brief.meta.id, c.brief.meta]));
  for (const p of paths) {
    const seen = new Set<string>();
    for (const { challengeId } of p.capstones) {
      const meta = challengeById.get(challengeId);
      if (!meta) diag.error('paths.json', `path "${p.id}" has unknown capstone challenge "${challengeId}"`);
      else if (!meta.paths.includes(p.id)) diag.error('paths.json', `capstone "${challengeId}" doesn't list path "${p.id}" in its frontmatter paths`);
      if (seen.has(challengeId)) diag.error('paths.json', `path "${p.id}" lists capstone "${challengeId}" twice`);
      seen.add(challengeId);
    }
  }

  const seenTerms = new Map<string, string>();
  for (const g of glossary) {
    const termKey = g.term.toLowerCase();
    if (seenTerms.has(g.id)) diag.error('glossary.json', `duplicate glossary id "${g.id}"`);
    if ([...seenTerms.values()].includes(termKey)) diag.error('glossary.json', `duplicate glossary term "${g.term}"`);
    seenTerms.set(g.id, termKey);
    if (!groupIds.has(g.group)) diag.error('glossary.json', `"${g.id}": group "${g.group}" is not defined in groups.json`);
    for (const r of g.related) if (!byId.has(r)) diag.error('glossary.json', `"${g.id}": related topic "${r}" does not exist`);
  }
  const sortedGlossary = [...glossary].sort((a, b) => a.term.localeCompare(b.term, 'en', { sensitivity: 'base' }));
  const glossarySearch: SearchRecord[] = sortedGlossary.map((g) => ({
    id: `glossary:${g.id}`,
    kind: 'glossary',
    topicId: g.related[0] ?? '',
    topicTitle: 'Glossary',
    title: g.aka.length ? `${g.term} (${g.aka.join(', ')})` : g.term,
    text: g.definition,
    tags: [],
    anchor: g.id,
  }));

  // Order topics by group order, then by file order within the group.
  const groupOrder = new Map(groups.map((g, i) => [g.id, i]));
  topics.sort((a, b) => (groupOrder.get(a.meta.group) ?? 99) - (groupOrder.get(b.meta.group) ?? 99) || a.meta.title.localeCompare(b.meta.title));

  const search = [...topics.flatMap((t) => t.search), ...glossarySearch, ...challenges.map((c) => c.search)];
  checkSearchIndexSize(Buffer.byteLength(JSON.stringify(search)), diag);

  return {
    manifest: {
      generatedAt: new Date().toISOString(),
      groups,
      topics: topics.map((t) => t.meta),
      paths,
      glossaryCount: sortedGlossary.length,
      challenges: challenges.map((c) => c.brief.meta),
    },
    topics: topics.map(({ search: _search, ...topic }) => topic),
    glossary: sortedGlossary,
    challenges: challenges.map(({ brief, solution }) => ({ brief, solution })),
    search,
    diagnostics: diag,
  };
}

/** Share of the precache limit at which the search index starts warning: early enough to act before CI's build fails. */
export const SEARCH_INDEX_WARN_RATIO = 0.85;

/**
 * The search index ships as one precached chunk (about the size of search.json). Past PRECACHE_MAX_BYTES the
 * service worker build fails, so warn while there is still room to trim records or split the index.
 */
export function checkSearchIndexSize(bytes: number, diag: Diagnostics, limit = PRECACHE_MAX_BYTES) {
  if (bytes < limit * SEARCH_INDEX_WARN_RATIO) return;
  const mib = (n: number) => (n / 1024 / 1024).toFixed(2);
  diag.warn(
    'search.json',
    `search index is ${mib(bytes)} MiB, ${Math.round((bytes / limit) * 100)}% of the ${mib(limit)} MiB precache limit (PRECACHE_MAX_BYTES). ` +
      'Trim search records or split the index before the PWA build fails.',
  );
}

async function writeIfChanged(file: string, content: string) {
  const existing = await readFile(file, 'utf8').catch(() => null);
  if (existing !== content) await writeFile(file, content);
}

/** Write the build to disk, touching only files whose content changed (keeps Vite HMR quiet). */
export async function writeContent(outDir: string, build: ContentBuild) {
  const topicsDir = path.join(outDir, 'topics');
  await mkdir(outDir, { recursive: true });

  // generatedAt changes every run, so compare without it to avoid needless rewrites (and HMR reloads).
  const manifestFile = path.join(outDir, 'manifest.json');
  const comparable = (m: Manifest) => JSON.stringify({ ...m, generatedAt: '' });
  const previous = (await readFile(manifestFile, 'utf8').then(JSON.parse).catch(() => null)) as Manifest | null;
  if (!previous || comparable(previous) !== comparable(build.manifest)) {
    await writeFile(manifestFile, JSON.stringify(build.manifest));
  }

  await writeIfChanged(path.join(outDir, 'search.json'), JSON.stringify(build.search));
  await writeIfChanged(path.join(outDir, 'glossary.json'), JSON.stringify(build.glossary));

  await writeAll(topicsDir, build.topics.map((t) => [t.meta.id, t]));
  await writeAll(path.join(outDir, 'challenges'), build.challenges.map((c) => [c.brief.meta.id, c.brief]));
  await writeAll(path.join(outDir, 'challenge-solutions'), build.challenges.map((c) => [c.solution.id, c.solution]));
}

/** Write `<id>.json` per item into `dir`, removing files for items that no longer exist. */
async function writeAll(dir: string, items: [string, unknown][]) {
  await mkdir(dir, { recursive: true });
  const keep = new Set<string>();
  for (const [id, value] of items) {
    keep.add(`${id}.json`);
    await writeIfChanged(path.join(dir, `${id}.json`), JSON.stringify(value));
  }
  for (const name of await readdir(dir)) {
    if (!keep.has(name)) await rm(path.join(dir, name));
  }
}
