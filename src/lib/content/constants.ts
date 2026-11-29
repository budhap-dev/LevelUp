/**
 * Runtime constants shared by the app and the content pipeline.
 * Kept free of Zod so importing them doesn't pull the schema library into the app bundle.
 */
export const LEVELS = ['Foundation', 'Senior', 'Architect'] as const;
export type Level = (typeof LEVELS)[number];

export const SECTIONS = [
  { id: 'tldr', heading: 'TL;DR' },
  { id: 'core-concepts', heading: 'Core Concepts' },
  { id: 'how-it-works', heading: 'How It Works' },
  { id: 'trade-offs', heading: 'When to Use / Trade-offs' },
  { id: 'pitfalls', heading: 'Common Pitfalls & Anti-patterns' },
  { id: 'scenario', heading: 'Real-world Scenario' },
  { id: 'interview-questions', heading: 'Interview Questions' },
  { id: 'cheat-sheet', heading: 'Cheat Sheet' },
  { id: 'further-reading', heading: 'Further Reading' },
] as const;
export type SectionId = (typeof SECTIONS)[number]['id'];

/** Interview-question mix a complete topic aims for (20 in total). */
export const TARGET_QUESTION_MIX: Record<Level, number> = { Foundation: 5, Senior: 8, Architect: 7 };
export const TARGET_QUESTIONS = Object.values(TARGET_QUESTION_MIX).reduce((a, b) => a + b, 0);

/** Design challenges (content/challenges/*.md). */
export const CHALLENGE_AREAS = [
  { id: 'cloud-platform', title: 'Cloud platform' },
  { id: 'system-design', title: 'System design' },
  { id: 'migration', title: 'Migration' },
  { id: 'solution-architecture', title: 'Solution architecture' },
  { id: 'security', title: 'Security' },
  { id: 'ai', title: 'AI' },
  { id: 'leadership', title: 'Leadership' },
  { id: 'data', title: 'Data' },
  { id: 'frontend', title: 'Frontend' },
] as const;
export type ChallengeArea = (typeof CHALLENGE_AREAS)[number]['id'];

export const CHALLENGE_LEVELS = ['Senior', 'Staff', 'Principal'] as const;
export type ChallengeLevel = (typeof CHALLENGE_LEVELS)[number];

/** H2 sections of a challenge file, in order. All are required. */
export const CHALLENGE_SECTIONS = [
  { id: 'scenario', heading: 'Scenario' },
  { id: 'requirements', heading: 'Requirements' },
  { id: 'constraints', heading: 'Constraints' },
  { id: 'deliverables', heading: 'Deliverables' },
  { id: 'rubric', heading: 'Rubric' },
  { id: 'hints', heading: 'Hints' },
  { id: 'reference-solution', heading: 'Reference Solution' },
  { id: 'common-mistakes', heading: 'Common Mistakes' },
] as const;
export type ChallengeSectionId = (typeof CHALLENGE_SECTIONS)[number]['id'];

/** Rubric scores run 1 (weak) … 4 (strong). */
export const RUBRIC_MIN = 1;
export const RUBRIC_MAX = 4;
