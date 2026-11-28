import { isRouteErrorResponse, useRouteError } from 'react-router';
import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { NotFoundIllustration, SearchIllustration } from '@/components/ui/illustrations';

export function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const message = isRouteErrorResponse(error)
    ? error.statusText || String(error.data)
    : error instanceof Error
      ? error.message
      : 'Unknown error';

  return (
    <div role="alert" className="mx-auto max-w-xl px-4 py-10 sm:py-16">
      <EmptyState
        headingLevel={1}
        illustration={notFound ? <NotFoundIllustration /> : <SearchIllustration />}
        title={notFound ? 'Not found' : 'Something went wrong'}
        action={
          <>
            <ButtonLink to="/">Back to the dashboard</ButtonLink>
            {!notFound && (
              <Button variant="outline" onClick={() => window.location.reload()}>
                Reload the page
              </Button>
            )}
          </>
        }
      >
        <p>{message}</p>
        {!notFound && <p className="mt-2">Reloading usually fixes this. If you’re offline, reconnect and try again.</p>}
      </EmptyState>
    </div>
  );
}
