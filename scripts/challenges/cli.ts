/**
 * Design-challenge attempts from the terminal. Used by Claude to review submissions on request.
 *
 *   npm run challenges -- migrate                               create/upgrade the tables
 *   npm run challenges -- list [--status submitted] [--challenge id]
 *   npm run challenges -- show <attemptId> [--diagrams dir]     brief, rubric, answer and reference solution as text;
 *                                                               --diagrams saves draw.io images there to look at
 *   npm run challenges -- review <attemptId> --file review.json store a review (validated against the rubric)
 *   npm run challenges -- delete-review <reviewId>
 *   npm run challenges -- delete <attemptId>...                 delete attempts (and their reviews)
 *
 * Reads DATABASE_URL from the environment or .env.local. Challenge content comes from src/generated,
 * which `npm run challenges` builds first.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { neon } from '@neondatabase/serverless';
import { htmlToText } from '../../api/_lib/html.ts';
import { CHALLENGES_SCHEMA, createNeonChallengesRepo, reviewMean } from '../../api/_lib/challenges-repo.ts';
import type { Attempt } from '../../src/lib/challenges/types.ts';
import type { ChallengeBrief, ChallengeSolution, Manifest } from '../../src/lib/content/schema.ts';
import { validateReview } from './review.ts';

const GENERATED = resolve('src/generated');

function die(msg: string): never {
  console.error(msg);
  process.exit(1);
}

const readJson = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const loadBrief = (id: string) => {
  const file = join(GENERATED, 'challenges', `${id}.json`);
  return existsSync(file) ? readJson<ChallengeBrief>(file) : die(`Challenge "${id}" not found in src/generated (run npm run content).`);
};
const loadSolution = (id: string) => readJson<ChallengeSolution>(join(GENERATED, 'challenge-solutions', `${id}.json`));

/** Mermaid blocks keep a fence so they read as diagrams; everything else becomes plain text. */
function answerText(html: string): string {
  const fenced = html.replace(/<pre><code class="language-mermaid">([\s\S]*?)<\/code><\/pre>/g, '<p>```mermaid</p><pre>$1</pre><p>```</p>');
  return htmlToText(fenced.replace(/<figure data-type="drawio">[\s\S]*?<\/figure>/g, '<p>[draw.io diagram]</p>'));
}

/** Saves each draw.io image in an answer and returns the paths, in order. */
function saveDiagrams(html: string, dir: string, prefix: string): string[] {
  const saved: string[] = [];
  for (const m of html.matchAll(/<img src="data:image\/(svg\+xml|png);base64,([A-Za-z0-9+/=]+)"/g)) {
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${prefix}-${saved.length + 1}.${m[1] === 'png' ? 'png' : 'svg'}`);
    writeFileSync(file, Buffer.from(m[2]!, 'base64'));
    saved.push(file);
  }
  return saved;
}

const minutes = (sec: number) => `${Math.round(sec / 60)} min`;

function printAttempt(a: Attempt, diagramsDir?: string) {
  const brief = loadBrief(a.challengeId);
  const solution = loadSolution(a.challengeId);
  const out: string[] = [];
  out.push(`# ${brief.meta.title}`);
  out.push(
    `Attempt ${a.id} · ${a.mode === 'timed' ? `timed (${a.timeLimitMin} min)` : 'take-home'} · ${a.status} · ` +
      `started ${a.startedAt.slice(0, 16).replace('T', ' ')} · time spent ${minutes(a.elapsedSec)} · ` +
      `hints used ${a.hintsRevealed.length}/${brief.hintsHtml.length}`,
  );
  out.push(`Level ${brief.meta.level} · related topics: ${brief.meta.relatedTopics.join(', ')}`);

  out.push('\n## Scenario\n', htmlToText(brief.scenarioHtml));
  out.push('\n## Requirements\n', htmlToText(brief.requirementsHtml));
  out.push('\n## Constraints\n', htmlToText(brief.constraintsHtml));

  out.push('\n## Rubric (score each 1–4)\n');
  for (const d of brief.rubric) {
    out.push(`### ${d.title}  [key: ${d.key}]`, htmlToText(d.descriptionHtml));
    for (const [score, text] of Object.entries(d.anchors)) out.push(`  ${score}: ${htmlToText(text)}`);
  }

  out.push('\n## Submission\n');
  for (const d of brief.deliverables) {
    const html = a.sections[d.key] ?? '';
    out.push(`### ${d.title}`, `Prompt: ${htmlToText(d.promptHtml)}`, '', answerText(html) || '(no answer)');
    if (diagramsDir) for (const file of saveDiagrams(html, diagramsDir, d.key)) out.push(`[draw.io diagram saved: ${file}]`);
    out.push('');
  }
  const extra = Object.keys(a.sections).filter((k) => !brief.deliverables.some((d) => d.key === k));
  if (extra.length) out.push(`(Answers for keys no longer in the challenge: ${extra.join(', ')})`);

  if (Object.keys(a.selfScores).length || a.reflection) {
    out.push('\n## Learner self-assessment\n');
    for (const [k, v] of Object.entries(a.selfScores)) out.push(`  ${k}: ${v}`);
    if (a.reflection) out.push('', a.reflection);
  }

  out.push('\n## Reference solution (for calibration; score against the rubric, not this)\n');
  for (const d of brief.deliverables) out.push(`### ${d.title}`, htmlToText(solution.byDeliverable[d.key] ?? ''), '');
  if (solution.extraHtml) out.push(htmlToText(solution.extraHtml));
  out.push('\n## Common mistakes\n', htmlToText(solution.commonMistakesHtml));

  if (a.reviews.length) {
    out.push('\n## Existing reviews\n');
    for (const r of a.reviews) out.push(`${r.id}  ${r.createdAt.slice(0, 16).replace('T', ' ')}  mean ${reviewMean(r.scores)}  ${r.summary}`);
  }
  console.log(out.join('\n'));
}

async function main() {
  if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');
  const url = process.env.DATABASE_URL ?? die('DATABASE_URL is not set (add it to .env.local or run `npx vercel env pull .env.local`).');
  const repo = createNeonChallengesRepo(url);

  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { status: { type: 'string' }, challenge: { type: 'string' }, file: { type: 'string' }, diagrams: { type: 'string' } },
  });
  const [command, ...args] = positionals;

  switch (command) {
    case 'migrate': {
      const sql = neon(url);
      for (const statement of CHALLENGES_SCHEMA) await sql.query(statement);
      console.log(`Challenge schema up to date (${CHALLENGES_SCHEMA.length} statements).`);
      break;
    }
    case 'list': {
      const rows = (await repo.list(values.challenge)).filter((a) => !values.status || a.status === values.status);
      if (!rows.length) console.log('No attempts.');
      for (const a of rows) {
        const review = a.reviewScore === null ? '' : `  review ${a.reviewScore}/4`;
        console.log(`${a.id}  ${a.status.padEnd(9)}  ${a.updatedAt.slice(0, 16).replace('T', ' ')}  ${a.challengeId} (${a.mode})${review}`);
      }
      break;
    }
    case 'show': {
      const attempt = (await repo.get(args[0] ?? die('Usage: show <attemptId> [--diagrams dir]'))) ?? die('Attempt not found');
      printAttempt(attempt, values.diagrams);
      break;
    }
    case 'review': {
      const id = args[0] ?? die('Usage: review <attemptId> --file review.json');
      const attempt = (await repo.get(id)) ?? die('Attempt not found');
      if (attempt.status === 'draft') die('This attempt is still a draft. Only submitted attempts can be reviewed.');
      const brief = loadBrief(attempt.challengeId);
      const manifest = readJson<Manifest>(join(GENERATED, 'manifest.json'));
      const review = validateReview(readJson(values.file ?? die('Pass the review with --file review.json')), brief.rubric, new Set(manifest.topics.map((t) => t.id)));
      const saved = (await repo.addReview(id, review)) ?? die('Could not store the review');
      console.log(`Stored review ${saved.id} (mean ${reviewMean(saved.scores)}/4) on ${brief.meta.title}.`);
      break;
    }
    case 'delete-review': {
      const id = args[0] ?? die('Usage: delete-review <reviewId>');
      console.log(`${(await repo.removeReview(id)) ? 'Deleted' : 'Not found'}  ${id}`);
      break;
    }
    case 'delete': {
      if (!args.length) die('Usage: delete <attemptId>...');
      for (const id of args) console.log(`${(await repo.remove(id)) ? 'Deleted' : 'Not found'}  ${id}`);
      break;
    }
    default:
      die('Commands: migrate | list [--status s] [--challenge id] | show <id> [--diagrams dir] | review <id> --file f.json | delete-review <id> | delete <id>…');
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await main().catch((e: unknown) => die(e instanceof Error ? e.message : String(e)));
}
