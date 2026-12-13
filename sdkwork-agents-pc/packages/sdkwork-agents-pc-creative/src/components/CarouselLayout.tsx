import React from 'react';
import { Play } from 'lucide-react';
import type { CreativeMediaItem } from '../types';
import { CreativeMediaTile } from './CreativeMediaTile';
import { translateCreativeText } from '../i18n';

interface CarouselLayoutProps {
  media: readonly CreativeMediaItem[];
  activeIdx: number;
  onSetCarouselIndex: (index: number) => void;
  onPreview: (index: number) => void;
}

/**
 * Focus carousel: one large result plus a thumbnail rail.
 *
 * The active index is clamped to the real result count, so a stale index (the
 * sidebar used to reassemble a turn with a different result count) can no
 * longer show a blank stage.
 */
export const CarouselLayout: React.FC<CarouselLayoutProps> = ({
  media,
  activeIdx,
  onSetCarouselIndex,
  onPreview,
}) => {
  if (media.length === 0) return null;
  const safeIdx = Math.min(Math.max(activeIdx, 0), media.length - 1);
  const active = media[safeIdx];
  return (
    <div className="flex flex-col gap-3" id="carousel-layout">
      <div className="relative w-full overflow-hidden rounded-2xl bg-[var(--ag-color-surface-muted,#EAF1FB)] dark:bg-[#151517]">
        <CreativeMediaTile
          item={active}
          index={safeIdx}
          onPreview={onPreview}
          className="aspect-[16/9] w-full"
          fit="contain"
        />
        {media.length > 1 && (
          <span className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-lg bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
            {safeIdx + 1} / {media.length}
          </span>
        )}
      </div>

      {media.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 select-none">
          {media.map((item, index) => (
            <button
              key={`${item.kind}-${item.url}-${index}`}
              type="button"
              onClick={() => onSetCarouselIndex(index)}
              aria-label={translateCreativeText('agents.creative.carousel.switchAria', { index: index + 1 })}
              aria-pressed={safeIdx === index}
              className={`relative size-16 shrink-0 overflow-hidden rounded-lg border transition-all ${
                safeIdx === index
                  ? 'border-[#4080FF] opacity-100 ring-2 ring-[#4080FF]/25'
                  : 'border-transparent opacity-70 hover:opacity-100'
              }`}
            >
              {item.kind === 'video' ? (
                <span className="flex size-full items-center justify-center bg-black text-white/85">
                  <Play size={14} fill="currentColor" />
                </span>
              ) : (
                <img
                  src={item.url}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 size-full object-cover"
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
