import React from 'react';
import type { CreativeMediaItem } from '../types';
import { CreativeMediaTile } from './CreativeMediaTile';

interface GridLayoutProps {
  media: readonly CreativeMediaItem[];
  onPreview: (index: number) => void;
}

/**
 * Classic grid: one frame for a single result, growing columns for sets.
 *
 * The previous grid always reserved a four-column track, so a one-image turn
 * left three empty slots and a video turn rendered nothing at all.
 */
export const GridLayout: React.FC<GridLayoutProps> = ({ media, onPreview }) => {
  if (media.length === 0) return null;
  if (media.length === 1) {
    return (
      <div className="w-full max-w-[720px]">
        <CreativeMediaTile
          item={media[0]}
          index={0}
          onPreview={onPreview}
          className="aspect-[4/3] w-full"
        />
      </div>
    );
  }
  const columns = media.length === 2
    ? 'grid-cols-1 sm:grid-cols-2'
    : media.length === 3
      ? 'grid-cols-2 md:grid-cols-3'
      : 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4';
  return (
    <div className={`grid gap-3 ${columns}`} id="grid-layout">
      {media.map((item, index) => (
        <CreativeMediaTile
          key={`${item.kind}-${item.url}-${index}`}
          item={item}
          index={index}
          onPreview={onPreview}
          className="aspect-square w-full"
        />
      ))}
    </div>
  );
};
