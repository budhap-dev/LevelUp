// @vitest-environment node
import { buildChallenge } from './build-challenge.ts';
import { Diagnostics } from './diagnostics.ts';

const FRONTMATTER = `---
id: sample
title: Sample challenge
summary: Design a thing.
area: system-design
level: Staff
takeHomeHours: 3
relatedTopics: [caching]
lastReviewed: 2026-11-28
---
`;

const rubric = (names: string[]) =>
  names.map((n) => `### ${n}\n\nWhat ${n} covers.\n\n- **1:** weak ${n}\n- **4 — strong:** strong ${n}\n`).join('\n');

interface Options {
  deliverables?: string[];
  dims?: string[];
  hints?: number;
  solutionFor?: string[];
  diagram?: boolean;
}

function source({ deliverables = ['Capacity', 'Architecture', 'Trade-offs'], dims = ['Requirements', 'Design', 'Trade-offs', 'Operability', 'Cost'], hints = 3, solutionFor, diagram = true }: Options = {}) {
  solutionFor ??= deliverables;
  return `${FRONTMATTER}
## Scenario

A company needs a thing.

## Requirements

- 10k requests per second

## Constraints

- Two engineers

## Deliverables

${deliverables.map((d, i) => `### ${i + 1}. ${d}\n\nWrite about ${d}.`).join('\n\n')}

## Rubric

${rubric(dims)}

## Hints

${Array.from({ length: hints }, (_, i) => `1. Hint ${i + 1}`).join('\n')}

## Reference Solution

Overview paragraph.

${solutionFor.map((d) => `### ${d}\n\nAnswer for ${d}.`).join('\n\n')}

${diagram ? '```mermaid\nflowchart LR\n  A --> B\n```' : ''}

### Trade-offs taken

We chose X.

## Common Mistakes

- Forgetting Y.
`;
}

async function build(src: string) {
  const diag = new Diagnostics();
  const result = await buildChallenge({ file: 'challenges/sample.md', source: src }, diag);
  return { result, errors: diag.errors.map((e) => e.message) };
}

describe('buildChallenge', () => {
  it('compiles a valid challenge into a brief and a separate solution', async () => {
    const { result, errors } = await build(source());
    expect(errors).toEqual([]);
    const { brief, solution, search } = result!;
    expect(brief.deliverables.map((d) => [d.key, d.title])).toEqual([
      ['capacity', 'Capacity'],
      ['architecture', 'Architecture'],
      ['trade-offs', 'Trade-offs'],
    ]);
    expect(brief.meta).toMatchObject({ timedMinutes: 45, deliverableCount: 3, rubricKeys: ['requirements', 'design', 'trade-offs', 'operability', 'cost'] });
    expect(brief.rubric[0]).toMatchObject({ title: 'Requirements', anchors: { 1: 'weak Requirements', 4: 'strong Requirements' } });
    expect(brief.rubric[0]!.descriptionHtml).toContain('What Requirements covers');
    expect(brief.hintsHtml).toEqual(['Hint 1', 'Hint 2', 'Hint 3']);
    expect(Object.keys(solution.byDeliverable)).toEqual(['capacity', 'architecture', 'trade-offs']);
    expect(solution.extraHtml).toContain('Overview paragraph');
    expect(solution.extraHtml).toContain('Trade-offs taken');
    expect(solution.commonMistakesHtml).toContain('Forgetting Y');
    // The brief never carries the solution, and neither does search.
    expect(JSON.stringify(brief)).not.toContain('Answer for');
    expect(search).toMatchObject({ kind: 'challenge', anchor: 'sample', title: 'Sample challenge' });
    expect(search.text).not.toContain('Answer for');
  });

  it('reports missing sections', async () => {
    const { result, errors } = await build(`${FRONTMATTER}\n## Scenario\n\nOnly this.\n`);
    expect(result).toBeNull();
    expect(errors[0]).toMatch(/missing or empty sections: Requirements, Constraints/);
  });

  it('checks counts, anchors, solution coverage and the diagram', async () => {
    const { errors } = await build(source({ deliverables: ['A', 'B'], dims: ['One', 'Two'], hints: 6, solutionFor: ['A'], diagram: false }));
    expect(errors).toEqual(
      expect.arrayContaining([
        'Deliverables: found 2, expected 3–7',
        'Rubric dimensions: found 2, expected 5–6',
        'Hints: found 6, expected 3–5',
        'Reference Solution has no "### " section for: B',
        'Reference Solution needs at least one ```mermaid diagram',
      ]),
    );
  });

  it('requires 1 and 4 anchors on every rubric dimension', async () => {
    const src = source().replace('- **4 — strong:** strong Design', '- **3:** fine Design');
    const { errors } = await build(src);
    expect(errors).toContain('Rubric "Design" needs "**1:**" and "**4:**" anchors in a list');
  });

  it('rejects bad frontmatter and a wrong file path', async () => {
    const { errors } = await build(source().replace('area: system-design', 'area: cooking'));
    expect(errors[0]).toMatch(/frontmatter area/);
    const diag = new Diagnostics();
    await buildChallenge({ file: 'challenges/other.md', source: source() }, diag);
    expect(diag.errors.map((e) => e.message)).toContain('file should live at content/challenges/sample.md');
  });
});
