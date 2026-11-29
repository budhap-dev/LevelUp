import { createBrowserRouter, type RouteObject } from 'react-router';
import { Layout } from './Layout';
import { RouteError } from './RouteError';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { NotFound } from './NotFound';
import { PageSkeleton } from '@/components/ui/Skeleton';

/**
 * The dashboard is the landing page, so it ships in the main bundle. Every other page is a
 * separate chunk, loaded the first time its route is visited.
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    errorElement: <RouteError />,
    // First visit straight to a lazy page: show its shape while the chunk loads, not a blank screen.
    hydrateFallbackElement: (
      <div className="px-4 pt-10 sm:px-8 lg:px-12">
        <PageSkeleton />
      </div>
    ),
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, element: <DashboardPage /> },
          { path: 'topics', lazy: async () => ({ Component: (await import('@/features/catalogue/CataloguePage')).CataloguePage }) },
          {
            path: 'topics/:topicId',
            lazy: async () => {
              const m = await import('@/features/topic/TopicPage');
              return { Component: m.TopicPage, loader: m.topicLoader };
            },
          },
          { path: 'interview', lazy: async () => ({ Component: (await import('@/features/interview/InterviewPage')).InterviewPage }) },
          { path: 'flashcards', lazy: async () => ({ Component: (await import('@/features/flashcards/FlashcardsPage')).FlashcardsPage }) },
          { path: 'challenges', lazy: async () => ({ Component: (await import('@/features/challenges/ChallengesPage')).ChallengesPage }) },
          {
            path: 'challenges/:challengeId',
            lazy: async () => {
              const m = await import('@/features/challenges/ChallengePage');
              return { Component: m.ChallengePage, loader: m.loader };
            },
          },
          {
            path: 'challenges/:challengeId/attempts/:attemptId',
            lazy: async () => {
              const m = await import('@/features/challenges/AttemptPage');
              return { Component: m.AttemptPage, loader: m.loader };
            },
          },
          { path: 'paths', lazy: async () => ({ Component: (await import('@/features/paths/PathsPage')).PathsPage }) },
          { path: 'paths/:pathId', lazy: async () => ({ Component: (await import('@/features/paths/PathPage')).PathPage }) },
          { path: 'bookmarks', lazy: async () => ({ Component: (await import('@/features/bookmarks/BookmarksPage')).BookmarksPage }) },
          { path: 'notes', lazy: async () => ({ Component: (await import('@/features/notes/NotesPage')).NotesPage }) },
          { path: 'summary', lazy: async () => ({ Component: (await import('@/features/summary/SummaryPage')).SummaryPage }) },
          { path: 'glossary', lazy: async () => ({ Component: (await import('@/features/glossary/GlossaryPage')).GlossaryPage }) },
          { path: 'settings', lazy: async () => ({ Component: (await import('@/features/settings/SettingsPage')).SettingsPage }) },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
