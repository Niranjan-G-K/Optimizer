import { useMemo } from 'react';

interface ProductImageProps {
  name: string;
  category: string;
  brand: string;
  emoji: string;
  size?: 'sm' | 'md' | 'lg';
}

const CATEGORY_PALETTES: Record<string, { bg1: string; bg2: string; accent: string }> = {
  'Dairy & Eggs': { bg1: '#eff6ff', bg2: '#dbeafe', accent: '#2563eb' },
  'Fruits & Vegetables': { bg1: '#f0fdf4', bg2: '#dcfce7', accent: '#16a34a' },
  'Bakery & Breakfast': { bg1: '#fffbeb', bg2: '#fef3c7', accent: '#d97706' },
  'Staples & Cooking': { bg1: '#fefce8', bg2: '#fef9c3', accent: '#ca8a04' },
  'Snacks & Beverages': { bg1: '#fdf2f8', bg2: '#fce7f3', accent: '#db2777' },
  'Personal & Home Care': { bg1: '#f0fdfa', bg2: '#ccfbf1', accent: '#0d9488' },
};

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function ProductImage({
  name,
  category,
  brand,
  emoji,
  size = 'md',
}: ProductImageProps) {
  const palette = CATEGORY_PALETTES[category] ?? {
    bg1: '#f8fafc',
    bg2: '#e2e8f0',
    accent: '#059669',
  };

  const dataUri = useMemo(() => {
    const safeBrand = escapeXml(brand.toUpperCase().slice(0, 14));
    const safeEmoji = escapeXml(emoji);
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 120" width="160" height="120">
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${palette.bg1}"/>
            <stop offset="100%" stop-color="${palette.bg2}"/>
          </linearGradient>
        </defs>
        <rect width="160" height="120" rx="18" fill="url(#g)"/>
        <circle cx="132" cy="24" r="24" fill="${palette.accent}" opacity="0.09"/>
        <circle cx="24" cy="102" r="20" fill="${palette.accent}" opacity="0.08"/>
        <rect x="12" y="10" width="84" height="18" rx="9" fill="#ffffff" opacity="0.88"/>
        <text x="54" y="22.5" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="9" font-weight="700" fill="${palette.accent}">${safeBrand}</text>
        <text x="80" y="78" text-anchor="middle" font-size="48">${safeEmoji}</text>
      </svg>
    `.trim();
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }, [brand, emoji, palette.accent, palette.bg1, palette.bg2]);

  const sizeClass =
    size === 'sm'
      ? 'w-12 h-10 rounded-xl'
      : size === 'lg'
        ? 'w-28 h-24 rounded-2xl'
        : 'w-full h-32 rounded-xl';

  return (
    <img
      src={dataUri}
      alt={name}
      loading="lazy"
      className={`object-cover border border-slate-100 select-none ${sizeClass}`}
    />
  );
}
