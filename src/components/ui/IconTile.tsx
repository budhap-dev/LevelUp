import { Icon, type IconName } from '../Icon';
import { HUE, type Hue } from './hues';

const SIZES = { sm: 'size-8 rounded-lg [&_svg]:size-4', md: 'size-10 rounded-xl [&_svg]:size-5', lg: 'size-12 rounded-xl [&_svg]:size-6' } as const;

/** An icon on a soft tint of its hue: the app's way of colour-coding a section, stat or category. */
export function IconTile({ name, hue = 'accent', size = 'md', className = '' }: { name: IconName; hue?: Hue; size?: keyof typeof SIZES; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center ${SIZES[size]} ${HUE[hue].soft} ${HUE[hue].icon} ${className}`}>
      <Icon name={name} />
    </span>
  );
}
