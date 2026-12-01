/**
 * Content model shared by the build-time pipeline (scripts/content) and the app.
 * Keep this file free of browser/Node-specific imports.
 */
import { z } from 'zod';
import { CHALLENGE_AREAS, CHALLENGE_LEVELS, LEVELS, SECTIONS, type ChallengeArea, type ChallengeLevel, type SectionId } from './constants';

export { LEVELS, SECTIONS, type SectionId, type ChallengeArea, type ChallengeLevel };
export const Level = z.enum(LEVELS);
export type Level = z.infer<typeof Level>;

export const TopicStatus = z.enum(['stub', 'draft', 'complete']);
export type TopicStatus = z.infer<typeof TopicStatus>;

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be kebab-case (a-z, 0-9, -)');

/** YAML parses unquoted dates into Date objects; normalise everything to YYYY-MM-DD. */
const IsoDate = z
  .union([z.string(), z.date()])
  .transform((v, ctx) => {
    const d = v instanceof Date ? v : new Date(v);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: 'custom', message: `invalid date: ${String(v)}` });
      return z.NEVER;
    }
    return d.toISOString().slice(0, 10);
  });

export const Group = z.object({
  id: slug,
  title: z.string().min(1),
  description: z.string().min(1),
  /** Short label used in compact UI (badges, filters). */
  shortTitle: z.string().min(1),
});
export type Group = z.infer<typeof Group>;
export const GroupsFile = z.array(Group).min(1);

export const TopicFrontmatter = z.strictObject({
  id: slug,
  title: z.string().min(1),
  group: slug,
  tags: z.array(z.string().min(1)).default([]),
  level: Level,
  estimatedMinutes: z.number().int().positive(),
  related: z.array(slug).default([]),
  lastReviewed: IsoDate,
  status: TopicStatus.default('stub'),
});
export type TopicFrontmatter = z.output<typeof TopicFrontmatter>;


export interface Section {
  id: SectionId;
  title: string;
  html: string;
}

export interface Question {
  /** Stable id, unique within the topic. Review history is keyed on `${topicId}#${id}`. */
  id: string;
  topicId: string;
  question: string;
  level: Level;
  modelAnswerHtml: string;
  lookingForHtml: string;
  /** One HTML fragment per bullet. */
  followUpsHtml: string[];
  /** One HTML fragment per bullet. */
  redFlagsHtml: string[];
}

export interface Flashcard {
  id: string;
  topicId: string;
  /** Plain text. For bullets without a `**Front** — back` shape this is a recall prompt. */
  front: string;
  backHtml: string;
}

export interface TopicMeta extends TopicFrontmatter {
  questionCount: number;
  questionLevels: Record<Level, number>;
  verifyCount: number;
  flashcardCount: number;
  /** Sections present in the file, in display order. */
  sectionIds: SectionId[];
}

export interface Topic {
  meta: TopicMeta;
  sections: Section[];
  questions: Question[];
  flashcards: Flashcard[];
}

export const PathStep = z.strictObject({
  topicId: slug,
  note: z.string().optional(),
  optional: z.boolean().default(false),
});
/** A design challenge that puts a path into practice, shown after its steps. */
export const PathCapstone = z.strictObject({
  challengeId: slug,
  note: z.string().optional(),
});
export const LearningPath = z.strictObject({
  id: slug,
  title: z.string().min(1),
  description: z.string().min(1),
  steps: z.array(PathStep).min(1),
  /** Capstone challenges, in the order to try them. Each must list this path in its frontmatter `paths`. */
  capstones: z.array(PathCapstone).default([]),
});
export type LearningPath = z.output<typeof LearningPath>;
export const PathsFile = z.array(LearningPath);

/**
 * One searchable item. src/generated/search.json holds all of them and is loaded lazily
 * the first time search opens.
 *   topic    — the topic itself (title, tags, TL;DR)
 *   section  — a top-level section, or an H3 sub-heading inside one
 *   question — an interview question (anchor opens it on the topic page)
 *   cheat    — a cheat-sheet flashcard
 *   challenge — a design challenge (title and scenario only; never the reference solution)
 */
export type SearchKind = 'topic' | 'section' | 'question' | 'cheat' | 'glossary' | 'challenge';

export interface SearchRecord {
  /** Unique across the index. */
  id: string;
  kind: SearchKind;
  topicId: string;
  topicTitle: string;
  title: string;
  /** Plain-text snippet used for matching and as a preview. */
  text: string;
  tags: string[];
  level?: Level;
  /** Element id on the topic page to jump to. */
  anchor?: string;
}

/** Shape of src/generated/manifest.json — small, loaded eagerly. */
export interface Manifest {
  generatedAt: string;
  groups: Group[];
  topics: TopicMeta[];
  paths: LearningPath[];
  /** Number of glossary entries; the entries themselves load lazily (src/generated/glossary.json). */
  glossaryCount: number;
  /** Design challenges; each brief and each reference solution is a separate lazy chunk. */
  challenges: ChallengeMeta[];
}

/** One glossary entry (content/glossary.json). Plain text; `backticks` render as code. */
export const GlossaryEntry = z.strictObject({
  id: slug,
  term: z.string().min(1),
  /** Abbreviations and alternative names, also searchable. */
  aka: z.array(z.string().min(1)).default([]),
  group: slug,
  definition: z.string().min(1),
  details: z.array(z.string().min(1)).min(1),
  useCases: z.array(z.string().min(1)).min(1),
  related: z.array(slug).default([]),
});
export type GlossaryEntry = z.output<typeof GlossaryEntry>;
export const GlossaryFile = z.array(GlossaryEntry);

/* ------------------------------------------------------------ Design challenges */

const ChallengeAreaId = z.enum(CHALLENGE_AREAS.map((a) => a.id) as [ChallengeArea, ...ChallengeArea[]]);

/** `topic-id#question-id`, checked against the compiled topics. */
const QuestionRef = z.string().regex(/^[a-z0-9-]+#[a-z0-9-]+$/, 'must look like "topic-id#question-id"');

export const ChallengeFrontmatter = z.strictObject({
  id: slug,
  title: z.string().min(1),
  /** One sentence for cards and search. */
  summary: z.string().min(1),
  area: ChallengeAreaId,
  level: z.enum(CHALLENGE_LEVELS),
  timedMinutes: z.number().int().positive().default(45),
  takeHomeHours: z.number().positive(),
  relatedTopics: z.array(slug).min(1),
  relatedQuestions: z.array(QuestionRef).default([]),
  paths: z.array(slug).default([]),
  lastReviewed: IsoDate,
});
export type ChallengeFrontmatter = z.output<typeof ChallengeFrontmatter>;

export interface Deliverable {
  /** Slug of the heading; keys the learner's answer for this deliverable. */
  key: string;
  title: string;
  promptHtml: string;
}

export interface RubricDimension {
  /** Slug of the heading; keys self-scores and reviews. */
  key: string;
  title: string;
  descriptionHtml: string;
  /** What each score looks like. 1 and 4 are always present; 2 and 3 are optional. */
  anchors: Partial<Record<1 | 2 | 3 | 4, string>>;
}

export interface ChallengeMeta extends ChallengeFrontmatter {
  deliverableCount: number;
  rubricKeys: string[];
}

/** Everything the learner sees before submitting. */
export interface ChallengeBrief {
  meta: ChallengeMeta;
  scenarioHtml: string;
  requirementsHtml: string;
  constraintsHtml: string;
  deliverables: Deliverable[];
  rubric: RubricDimension[];
  hintsHtml: string[];
}

/** Revealed after submission: a separate chunk, so the page never loads it early. */
export interface ChallengeSolution {
  id: string;
  /** Reference answer per deliverable key. */
  byDeliverable: Record<string, string>;
  /** Anything in the solution not under a deliverable heading (e.g. "Trade-offs taken"). */
  extraHtml: string;
  commonMistakesHtml: string;
}
