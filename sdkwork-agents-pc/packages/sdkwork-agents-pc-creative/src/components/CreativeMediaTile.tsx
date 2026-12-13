import React from 'react';
import { Play } from 'lucide-react';
import type { CreativeMediaItem } from '../types';
import { translateCreativeText } from '../i18n';

interface CreativeMediaTileProps {
  item: CreativeMediaItem;
  /** Position inside the turn's visual media list (images and videos). */
  index: number;
  /** Opens the full-screen viewer for an image result. */
  onPreview: (index: number) => void;
  /** Frame classes supplied by the active layout (aspect ratio/size). */
  className: string;
  /** `contain` keeps a full frame visible; `cover` fills the frame. */
  fit?: 'cover' | 'contain';
}

const FIT_CLASS: Record<'cover' | 'contain', string> = {
  cover: 'object-cover',
  contain: 'object-contain',
};

/**
 * One generated result.
 *
 * Images open the high-resolution viewer; videos play inline with their native
 * controls (which must not sit inside a clickable wrapper). Rendering video and
 * audio was previously missing entirely, which is why a video or music turn
 * looked empty.
 */
export const CreativeMediaTile: React.FC<CreativeMediaTileProps> = ({
  item,
  index,
  onPreview,
  className,
  fit = 'cover',
}) => {
  const frame = `relative overflow-hidden rounded-xl bg-[var(--ag-color-surface-muted,#EAF1FB)] ${className}`;
  // A generated video keeps its whole frame visible; cropping it hid the
  // content behind the native controls.
  const mediaClass = `h-full w-full ${FIT_CLASS[item.kind === 'video' ? 'contain' : fit]}`;

  if (item.kind === 'video') {
    return (
      <div className={`${frame} group/tile`}>
        <video
          src={item.url}
          controls
          playsInline
          preload="metadata"
          className={`${mediaClass} bg-black`}
        />
        <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
          <Play size={9} fill="currentColor" />
          {translateCreativeText('agents.creative.media.video')}
        </span>
      </div>
    );
  }

  if (item.kind === 'image') {
    return (
      <button
        type="button"
        onClick={() => onPreview(index)}
        title={translateCreativeText('agents.creative.media.viewImage')}
        aria-label={translateCreativeText('agents.creative.media.viewImageAria', { index: index + 1 })}
        className={`${frame} group/tile block cursor-pointer text-left transition-transform duration-300 hover:scale-[1.005] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4080FF]`}
      >
        <img
          src={item.url}
          alt={translateCreativeText('agents.creative.media.resultAlt', { index: index + 1 })}
          loading="lazy"
          referrerPolicy="no-referrer"
          className={`${mediaClass} transition-transform duration-500 group-hover/tile:scale-[1.02]`}
        />
        <span className="pointer-events-none absolute inset-0 flex items-end bg-black/45 p-2 opacity-0 transition-opacity group-hover/tile:opacity-100">
          <span className="rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
            {translateCreativeText('agents.creative.media.viewImage')}
          </span>
        </span>
      </button>
    );
  }

  return (
    <div className={`${frame} flex items-center justify-center`}>
      <span className="text-xs text-[var(--ag-color-text-tertiary,#8A97AD)]">
        {translateCreativeText('agents.creative.media.unsupported')}
      </span>
    </div>
  );
};
