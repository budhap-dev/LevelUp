import { useId, useRef, useState, type ReactNode } from 'react';
import { useProgress, useProgressController, useSaveStatus } from '@/lib/progress/react';
import { ProgressFormatError } from '@/lib/progress/normalise';
import type { ProgressData } from '@/lib/progress/types';
import { lockApp } from '@/lib/app-lock';
import { Icon, type IconName } from '@/components/Icon';
import { buttonClass } from '@/components/ui/Button';
import { HUE, type Hue } from '@/components/ui/hues';
import { IconTile } from '@/components/ui/IconTile';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { NAV } from '@/app/navItems';
import { segmentClass, segmentGroupClass } from '@/components/ui/controls';
import { setNavLayout, useNavLayout, type NavLayout } from '@/lib/navLayout';

function counts(d: ProgressData) {
  const topics = Object.values(d.topics);
  return {
    learned: topics.filter((t) => t.state === 'learned').length,
    revising: topics.filter((t) => t.state === 'needs-revision').length,
    tracked: topics.length,
    bookmarks: Object.keys(d.bookmarks).length,
    notes: Object.keys(d.notes).length,
    reviews: Object.keys(d.reviews).length,
  };
}

function Card({ title, description, children, icon, hue = 'accent' }: { title: string; description?: string; children: ReactNode; icon: IconName; hue?: Hue }) {
  const id = useId(); // titles contain spaces, which would break aria-labelledby
  return (
    <section
      aria-labelledby={id}
      className={`rounded-2xl border bg-surface p-5 shadow-sm sm:p-6 ${hue === 'danger' ? 'border-danger' : 'border-line'}`}
    >
      <div className="flex items-start gap-4">
        <IconTile name={icon} hue={hue} />
        <div className="min-w-0">
          <h2 id={id} className="text-lg font-bold text-fg">
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

const primary = buttonClass();
const secondary = buttonClass({ variant: 'outline' });

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function MenuLayoutChoice() {
  const layout = useNavLayout();
  const options: { value: NavLayout; label: string; icon: IconName }[] = [
    { value: 'side', label: 'Sidebar', icon: 'panelLeft' },
    { value: 'top', label: 'Top bar', icon: 'panelTop' },
  ];
  return (
    <fieldset>
      <legend className="sr-only">Menu layout</legend>
      <div className={segmentGroupClass}>
        {options.map((o) => (
          <label key={o.value} className={segmentClass}>
            <input
              type="radio"
              name="nav-layout"
              value={o.value}
              checked={layout === o.value}
              onChange={(e) => {
                const r = e.currentTarget.parentElement!.getBoundingClientRect();
                setNavLayout(o.value, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
              }}
              className="sr-only"
            />
            <Icon name={o.icon} className="size-4" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SettingsPage() {
  const progress = useProgressController();
  const data = useProgress((d) => d);
  const status = useSaveStatus();
  const c = counts(data);

  const fileRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ name: string; data: ProgressData; dropped: number } | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const resetRef = useRef<HTMLDialogElement>(null);
  const toast = useToast();

  const onFile = async (file: File | undefined) => {
    setError('');
    setMessage('');
    setPreview(null);
    if (!file) return;
    try {
      const result = progress.previewImport(await file.text());
      setPreview({ name: file.name, ...result });
      setMode('merge');
    } catch (e) {
      setError(e instanceof ProgressFormatError ? e.message : 'Could not read that file.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const applyImport = () => {
    if (!preview) return;
    progress.applyImport(preview.data, mode);
    const done = mode === 'merge' ? `Merged progress from ${preview.name}.` : `Replaced your progress with ${preview.name}.`;
    setMessage(done);
    toast('success', mode === 'merge' ? 'Progress merged' : 'Progress replaced', { silent: true });
    setPreview(null);
  };

  const p = preview && counts(preview.data);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Settings"
        icon={NAV.settings.icon}
        hue="accent"
        className="mb-2"
        description="Your progress, bookmarks and notes are stored in this browser only. Export them to back up or move to another device."
      />

      <Card title="Your data" icon="summary" hue="insight">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(
            [
              ['Topics learned', c.learned, 'success', 'check'],
              ['Needs revision', c.revising, 'warning', 'refresh'],
              ['Topics started', c.tracked, 'info', 'book'],
              ['Bookmarks', c.bookmarks, 'special', 'bookmark'],
              ['Notes', c.notes, 'accent', 'note'],
              ['Review cards', c.reviews, 'insight', 'layers'],
            ] as const
          ).map(([label, value, hue, icon]) => (
            <div key={label} className={`rounded-xl p-3.5 ${HUE[hue].soft}`}>
              <dt className={`flex items-center gap-1.5 text-xs font-semibold ${HUE[hue].ink}`}>
                <Icon name={icon} className="size-3.5" />
                {label}
              </dt>
              <dd className="mt-1 font-display text-2xl font-extrabold text-fg tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p className={`mt-4 text-sm ${status.state === 'error' ? 'font-medium text-danger-ink' : 'text-muted'}`} role={status.state === 'error' ? 'alert' : 'status'}>
          {status.state === 'error'
            ? `Couldn't save to this browser (${status.error}). Storage may be full or blocked. Export a backup now.`
            : status.state === 'pending'
              ? 'Saving…'
              : status.savedAt
                ? `All changes saved at ${new Date(status.savedAt).toLocaleTimeString()}.`
                : 'All changes are saved automatically.'}
        </p>
      </Card>

      <Card
        title="Menu layout"
        icon="panelLeft"
        hue="accent"
        description="On screens 1024 px and wider, show the menu as a sidebar or as a bar under the header. You can also switch it with the button next to the theme picker. Phones and tablets always use the bottom tabs."
      >
        <MenuLayoutChoice />
      </Card>

      <Card
        title="Backup & restore"
        icon="download"
        hue="info"
        description="Export downloads a JSON file. Import lets you preview the file, then merge it with or replace your current progress."
      >
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={primary}
            onClick={() => {
              download(`levelup-progress-${new Date().toISOString().slice(0, 10)}.json`, progress.exportJson());
              toast('success', 'Progress exported', { description: 'Check your downloads folder for the JSON file.' });
            }}
          >
            <Icon name="download" className="size-4" />
            Export progress
          </button>
          <label className={`${secondary} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 15V4m0 0-4 4m4-4 4 4M5 20h14" />
            </svg>
            Import from file…
            <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
        </div>

        {error && (
          <p role="alert" className="mt-4 flex animate-shake items-start gap-2 rounded-xl border border-danger bg-danger-soft p-3 text-sm text-danger-ink">
            <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
            <span>
              {error}
              {/* Say how to fix it, unless the message already does. */}
              {!/Update the app/.test(error) && ' Choose a .json file exported from this Settings page.'}
            </span>
          </p>
        )}
        {message && (
          <p role="status" className="mt-4 flex items-center gap-2 rounded-xl bg-success-soft p-3 text-sm font-medium text-success-ink">
            <Icon name="check" className="check-draw size-4 shrink-0" />
            {message}
          </p>
        )}

        {preview && p && (
          <div className="mt-5 animate-pop-in rounded-xl border border-line bg-canvas p-4" aria-label="Import preview" role="region">
            <p className="text-sm text-fg">
              <span className="font-medium">{preview.name}</span> contains {p.tracked} topics ({p.learned} learned), {p.bookmarks} bookmarks, {p.notes} notes and {p.reviews}{' '}
              review cards.
            </p>
            {preview.dropped > 0 && (
              <p className="mt-2 text-sm font-medium text-warning-ink">
                {preview.dropped} invalid {preview.dropped === 1 ? 'entry' : 'entries'} will be skipped.
              </p>
            )}
            <fieldset className="mt-4 space-y-2">
              <legend className="sr-only">How to import</legend>
              {(
                [
                  ['merge', 'Merge', 'Keep both; where both have the same item, the most recently changed one wins.'],
                  ['replace', 'Replace', 'Discard your current progress and use the file instead.'],
                ] as const
              ).map(([value, label, help]) => (
                <label
                  key={value}
                  className="flex cursor-pointer gap-3 rounded-xl border-2 border-line bg-surface p-3 transition-colors duration-200 has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
                >
                  <input type="radio" name="import-mode" value={value} checked={mode === value} onChange={() => setMode(value)} className="mt-1 accent-(--accent)" />
                  <span>
                    <span className="block text-sm font-medium text-fg">{label}</span>
                    <span className="block text-sm text-muted">{help}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="mt-4 flex gap-3">
              <button type="button" className={primary} onClick={applyImport}>
                {mode === 'merge' ? 'Merge progress' : 'Replace progress'}
              </button>
              <button type="button" className={secondary} onClick={() => setPreview(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </Card>

      <Card title="Privacy" icon="lock" hue="neutral" description="LevelUp is protected by a passphrase. Locking signs this browser out and removes its offline copy; your progress stays saved here.">
        <button type="button" className={secondary} onClick={() => void lockApp()}>
          Lock LevelUp on this browser
        </button>
      </Card>

      <Card title="Reset" icon="trash" hue="danger" description="Delete all progress, bookmarks, notes and review history from this browser.">
        <button
          type="button"
          className={buttonClass({ variant: 'destructive' })}
          onClick={() => {
            const d = resetRef.current;
            if (typeof d?.showModal === 'function') d.showModal();
            else d?.setAttribute('open', '');
          }}
        >
          Reset all progress…
        </button>
      </Card>

      <dialog
        ref={resetRef}
        role="alertdialog"
        aria-labelledby="reset-title"
        aria-describedby="reset-desc"
        className="palette m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-6 text-fg shadow-lg"
      >
        <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-danger-soft text-danger">
          <Icon name="alert" className="size-5" />
        </span>
        <h2 id="reset-title" className="mt-4 text-lg font-bold">
          Reset all progress?
        </h2>
        <p id="reset-desc" className="mt-2 text-sm text-muted">
          This permanently deletes {c.tracked} topic statuses, {c.bookmarks} bookmarks and {c.notes} notes from this browser. Export a backup first if you might want them back.
        </p>
        <form method="dialog" className="mt-6 flex justify-end gap-3">
          <button value="cancel" className={secondary} autoFocus>
            Cancel
          </button>
          <button
            value="reset"
            className={buttonClass({ variant: 'destructive' })}
            onClick={() => {
              progress.reset();
              setMessage('All progress was reset.');
              resetRef.current?.removeAttribute('open'); // fallback where <dialog> isn't supported
            }}
          >
            Reset everything
          </button>
        </form>
      </dialog>
    </div>
  );
}
