import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { NotFoundIllustration } from '@/components/ui/illustrations';

export function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-6 sm:py-10">
      <EmptyState
        headingLevel={1}
        illustration={<NotFoundIllustration />}
        title="Page not found"
        action={
          <>
            <ButtonLink to="/">Back to the dashboard</ButtonLink>
            <ButtonLink to="/topics" variant="outline">
              Browse topics
            </ButtonLink>
          </>
        }
      >
        That page doesn’t exist. The link may be old, or the address may have a typo. Search with ⌘K or Ctrl K to find a topic.
      </EmptyState>
    </div>
  );
}
