import { useState, type FormEvent } from 'react';
import { notesApi } from '@/lib/notes/client';
import { Icon } from '@/components/Icon';
import { Button } from '@/components/ui/Button';
import { inputClass } from '@/components/ui/controls';

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/**
 * Passphrase prompt for the parts of the app stored on the server (notes, challenge attempts).
 * `embedded` is for a panel inside a page with its own heading: no autofocus (which would scroll past the page) and an h2.
 */
export function LockScreen({ title, onUnlocked, embedded = false }: { title: string; onUnlocked: () => void; embedded?: boolean }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await notesApi.unlock(password);
      onUnlocked();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  };

  const Heading = embedded ? 'h2' : 'h1';
  return (
    <div className={`mx-auto max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-md ${embedded ? '' : 'mt-8 sm:mt-16'}`}>
      <span className="flex size-11 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
        <Icon name="lock" className="size-5" />
      </span>
      <Heading className="mt-4 text-2xl font-extrabold tracking-tight text-fg">{title}</Heading>
      <p className="mt-1 text-sm text-muted">Enter your passphrase. This browser stays unlocked for 30 days.</p>
      <form onSubmit={(e) => void submit(e)} className="mt-5 space-y-3">
        <label htmlFor="notes-passphrase" className="block text-sm font-medium text-fg">
          Passphrase
        </label>
        <input
          id="notes-passphrase"
          type="password"
          autoComplete="current-password"
          autoFocus={!embedded}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? 'notes-passphrase-error' : undefined}
          className={`${inputClass} ${error ? 'animate-shake border-danger' : ''}`}
        />
        {error && (
          <p id="notes-passphrase-error" role="alert" className="flex items-center gap-1.5 text-sm font-medium text-danger-ink">
            <Icon name="alert" className="size-4 shrink-0" />
            {error}
          </p>
        )}
        <Button type="submit" loading={busy} disabled={!password} className="w-full">
          {busy ? 'Unlocking…' : 'Unlock'}
        </Button>
      </form>
    </div>
  );
}
