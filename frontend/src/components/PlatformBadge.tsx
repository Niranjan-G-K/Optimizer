export const PLATFORM_STYLES: Record<
  string,
  { name: string; bg: string; text: string; border: string; dot: string }
> = {
  blinkit: {
    name: 'Blinkit',
    bg: 'bg-amber-100',
    text: 'text-amber-950',
    border: 'border-amber-300',
    dot: 'bg-amber-400',
  },
  zepto: {
    name: 'Zepto',
    bg: 'bg-purple-100',
    text: 'text-purple-900',
    border: 'border-purple-300',
    dot: 'bg-purple-600',
  },
  instamart: {
    name: 'Swiggy Instamart',
    bg: 'bg-orange-100',
    text: 'text-orange-900',
    border: 'border-orange-300',
    dot: 'bg-orange-500',
  },
  bigbasket: {
    name: 'BigBasket',
    bg: 'bg-lime-100',
    text: 'text-lime-900',
    border: 'border-lime-300',
    dot: 'bg-lime-600',
  },
};

export function PlatformBadge({
  slug,
  label,
  size = 'sm',
}: {
  slug: string;
  label?: string;
  size?: 'xs' | 'sm' | 'md';
}) {
  const style = PLATFORM_STYLES[slug] ?? {
    name: label || slug,
    bg: 'bg-slate-100',
    text: 'text-slate-800',
    border: 'border-slate-300',
    dot: 'bg-slate-500',
  };

  const sizeClass =
    size === 'xs'
      ? 'px-2 py-0.5 text-[11px]'
      : size === 'md'
        ? 'px-3 py-1 text-sm'
        : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${style.bg} ${style.text} ${style.border} ${sizeClass}`}
    >
      <span className={`h-2 w-2 rounded-full ${style.dot}`} />
      {label ?? style.name}
    </span>
  );
}
