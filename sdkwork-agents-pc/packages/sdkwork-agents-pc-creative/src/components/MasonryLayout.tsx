import React from 'react';
import type { CreativeMediaItem } from '../types';
import { CreativeMediaTile } from './CreativeMediaTile';

interface MasonryLayoutProps {
  media: readonly CreativeMediaItem[];
  onPreview: (index: number) => void;
}

/**
 * Poster mosaic: balanced columns that keep every result visible.
 *
 * The previous mosaic hard-coded one hero + three slots, silently hiding any
 * result past the fourth and leaving empty slots for small sets.
 */
export const MasonryLayout: React.FC<MasonryLayoutProps> = ({ media, onPreview }) => {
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
  return (
    <div
      className="columns-1 gap-3 sm:columns-2 md:columns-3 [column-fill:_balance]"
      id="masonry-layout"
    >
      {media.map((item, index) => (
        <div key={`${item.kind}-${item.url}-${index}`} className="mb-3 break-inside-avoid">
          <CreativeMediaTile
            item={item}
            index={index}
            onPreview={onPreview}
            className="aspect-[3/4] w-full"
          />
        </div>
      ))}
    </div>
  );
};
