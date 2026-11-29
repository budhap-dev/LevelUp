/**
 * Client-side access to compiled content (src/generated, produced by scripts/content).
 * The manifest is small and bundled eagerly; each topic is a lazily loaded chunk.
 */
import type { ChallengeBrief, ChallengeMeta, ChallengeSolution, Group, LearningPath, Manifest, Topic, TopicMeta } from './schema';

const manifestModule = import.meta.glob<Manifest>('/src/generated/manifest.json', { eager: true, import: 'default' });
const manifest = Object.values(manifestModule)[0];
if (!manifest) throw new Error('Content manifest missing. Run "npm run content" (or "npm run dev", which runs it).');

const topicLoaders = import.meta.glob<Topic>('/src/generated/topics/*.json', { import: 'default' });
const challengeLoaders = import.meta.glob<ChallengeBrief>('/src/generated/challenges/*.json', { import: 'default' });
// Reference solutions are their own chunks, loaded only once an attempt is submitted.
const solutionLoaders = import.meta.glob<ChallengeSolution>('/src/generated/challenge-solutions/*.json', { import: 'default' });

export const groups: readonly Group[] = manifest.groups;
export const topics: readonly TopicMeta[] = manifest.topics;
export const paths: readonly LearningPath[] = manifest.paths;
export const glossaryCount: number = manifest.glossaryCount ?? 0;
export const challenges: readonly ChallengeMeta[] = manifest.challenges ?? [];

const topicById = new Map(topics.map((t) => [t.id, t]));
const groupById = new Map(groups.map((g) => [g.id, g]));

export const getTopicMeta = (id: string): TopicMeta | undefined => topicById.get(id);
export const getGroup = (id: string): Group | undefined => groupById.get(id);
export const topicsInGroup = (groupId: string): TopicMeta[] => topics.filter((t) => t.group === groupId);

export async function loadTopic(id: string): Promise<Topic | undefined> {
  const load = topicLoaders[`/src/generated/topics/${id}.json`];
  return load ? load() : undefined;
}

const challengeById = new Map(challenges.map((c) => [c.id, c]));
export const getChallengeMeta = (id: string): ChallengeMeta | undefined => challengeById.get(id);

export async function loadChallenge(id: string): Promise<ChallengeBrief | undefined> {
  const load = challengeLoaders[`/src/generated/challenges/${id}.json`];
  return load ? load() : undefined;
}

export async function loadChallengeSolution(id: string): Promise<ChallengeSolution | undefined> {
  const load = solutionLoaders[`/src/generated/challenge-solutions/${id}.json`];
  return load ? load() : undefined;
}
