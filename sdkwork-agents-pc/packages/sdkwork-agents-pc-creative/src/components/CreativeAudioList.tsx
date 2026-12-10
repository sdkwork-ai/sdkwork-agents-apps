import React from 'react';
import { Music2 } from 'lucide-react';
import type { CreativeMediaItem } from '../types';

interface CreativeAudioListProps {
  items: readonly CreativeMediaItem[];
}

/**
 * Music / voice / sound-effect results.
 *
 * These are the same media results the server returns for audio modalities,
 * but the conversation only rendered image URLs, so an audio turn showed an
 * empty result area with no player.
 */
export const CreativeAudioList: React.FC<CreativeAudioListProps> = ({ items }) => {
  if (items.length === 0) return null;
  return (
    <ul className="flex w-full max-w-[720px] flex-col gap-2">
      {items.map((item, index) => (
        <li
          key={`${item.url}-${index}`}
          className="flex items-center gap-3 rounded-xl border border-[var(--ag-color-border,#E5EDF9)] bg-[var(--ag-color-surface,#FFFFFF)] px-3 py-2 dark:border-[#2a2a2a] dark:bg-[#1a1a1c]"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#165DFF]/10 text-[#165DFF] dark:text-[#4080FF]">
            <Music2 size={15} />
          </span>
          <span className="shrink-0 text-[11px] font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">
            {items.length > 1 ? `音频 ${index + 1}` : '生成音频'}
          </span>
          <audio src={item.url} controls preload="metadata" className="h-8 min-w-0 flex-1" />
        </li>
      ))}
    </ul>
  );
};
