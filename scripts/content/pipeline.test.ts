// @vitest-environment node
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildContent, checkSearchIndexSize } from './pipeline.ts';
import { Diagnostics } from './diagnostics.ts';

const contentDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../content');

describe('real content', () => {
  // The full content build takes a few seconds on CI runners, more than vitest's default 5 s test timeout. Build once.
  let build: Awaited<ReturnType<typeof buildContent>>;
  beforeAll(async () => {
    build = await buildContent(contentDir);
  }, 60_000);

  it('builds without errors', () => {
    expect(build.diagnostics.format(build.diagnostics.errors)).toBe('');
    expect(build.manifest.groups).toHaveLength(10);
    expect(build.topics.length).toBeGreaterThanOrEqual(51);
  });

  it('has one sample (draft or complete) topic per group', () => {
    for (const group of build.manifest.groups) {
      const samples = build.manifest.topics.filter((t) => t.group === group.id && t.status !== 'stub');
      expect(samples.length, `group ${group.id}`).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('search index size check', () => {
  const MiB = 1024 * 1024;

  it('stays quiet well under the precache limit', () => {
    const diag = new Diagnostics();
    checkSearchIndexSize(2 * MiB, diag, 3 * MiB);
    expect(diag.items).toEqual([]);
  });

  it('warns (not errors) once the index nears the limit', () => {
    const diag = new Diagnostics();
    checkSearchIndexSize(2.7 * MiB, diag, 3 * MiB);
    expect(diag.errors).toEqual([]);
    expect(diag.warnings).toHaveLength(1);
    expect(diag.warnings[0]?.message).toMatch(/2\.70 MiB, 90% of the 3\.00 MiB precache limit/);
  });
});
