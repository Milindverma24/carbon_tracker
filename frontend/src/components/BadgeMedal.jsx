import React from 'react';
import { Award, Bus, Flame, Leaf, NotebookPen, Sprout, Target, TrendingDown, Lock } from 'lucide-react';

const ICONS = {
  sprout: Sprout,
  flame: Flame,
  notebook: NotebookPen,
  bus: Bus,
  leaf: Leaf,
  'trending-down': TrendingDown,
  target: Target,
  award: Award,
};

export const TIERS = {
  BRONZE: { label: 'Bronze', ring: '#B8794A', fill: '#F7ECE3', fg: '#7A4A26' },
  SILVER: { label: 'Silver', ring: '#8E9C96', fill: '#EEF1F0', fg: '#4A5751' },
  GOLD: { label: 'Gold', ring: '#E3A21A', fill: '#FDF3DC', fg: '#8A5A00' },
};

/**
 * Round medal. Earned badges show a solid tier-coloured ring; locked badges show a grey face
 * with a turmeric arc tracing progress towards the threshold.
 */
export default function BadgeMedal({ badge, size = 64 }) {
  const Icon = ICONS[badge?.icon] ?? Award;
  const tier = TIERS[badge?.tier] ?? TIERS.BRONZE;
  const earned = !!badge?.awarded;
  const pct = earned ? 1 : Math.max(0, Math.min(1, (badge?.progress ?? 0) / (badge?.threshold || 1)));

  const stroke = Math.max(3, size * 0.07);
  const r = size / 2 - stroke / 2;
  const c = 2 * Math.PI * r;

  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill={earned ? tier.fill : '#F3F6F4'} stroke={earned ? tier.ring : '#DCE3DF'} strokeWidth={stroke} />
        {!earned && pct > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#E3A21A"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${c * pct} ${c}`}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center" style={{ color: earned ? tier.fg : '#9AA7A1' }}>
        <Icon size={size * 0.38} strokeWidth={2} />
      </span>
      {!earned && (
        <span
          className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full border border-line bg-white text-muted"
          style={{ width: size * 0.34, height: size * 0.34 }}
        >
          <Lock size={size * 0.17} />
        </span>
      )}
    </span>
  );
}
