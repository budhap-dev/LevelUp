import { Icon } from '@/components/Icon';
import { setNavLayout, useNavLayout } from '@/lib/navLayout';

/** Header button (desktop only) that flips the menu between the sidebar and the top bar. */
export function NavLayoutToggle() {
  const layout = useNavLayout();
  const next = layout === 'top' ? 'side' : 'top';
  const label = next === 'top' ? 'Move menu to the top' : 'Move menu to the side';
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setNavLayout(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      }}
      className="hidden size-10 items-center justify-center rounded-lg text-fg-soft transition-colors hover:bg-subtle lg:flex"
    >
      <Icon name={next === 'top' ? 'panelTop' : 'panelLeft'} className="size-5" />
    </button>
  );
}
