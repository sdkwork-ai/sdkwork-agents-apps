import React from 'react';
import { AudioLines, Mic, Music2, Waves } from 'lucide-react';
import type { CreativeMediaItem } from '../types';
import type { CreativeAudioFamily } from '../presentation';

interface CreativeAudioListProps {
  items: readonly CreativeMediaItem[];
  /** Caption of the result family: 音乐 / 配音 / 音效 / 音频. */
  caption: string;
  /** Result family, so the row icon never depends on the localized caption. */
  family: CreativeAudioFamily;
}

function captionIcon(family: CreativeAudioFamily) {
  if (family === 'music') return Music2;
  if (family === 'voice') return Mic;
  if (family === 'sfx') return Waves;
  return AudioLines;
}

/**
 * Music / voice / sound-effect results.
 *
 * All three share the `audio` media kind, so the row keeps one width and one
 * player layout across modalities while the caption (and icon) name the exact
 * family the turn produced.
 */
export const CreativeAudioList: React.FC<CreativeAudioListProps> = ({ items, caption, family }) => {
  if (items.length === 0) return null;
  const Icon = captionIcon(family);
  return (
    <ul className="flex w-full flex-col gap-2">
      {items.map((item, index) => (
        <li
          key={`${item.url}-${index}`}
          className="flex items-center gap-3 rounded-xl border border-[var(--ag-color-border,#E5EDF9)] bg-[var(--ag-color-surface,#FFFFFF)] px-3 py-2 dark:border-[#26262A] dark:bg-[#1B1B1E]"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#165DFF]/10 text-[#165DFF] dark:text-[#4080FF]">
            <Icon size={15} />
          </span>
          <span className="w-14 shrink-0 truncate text-[11px] font-medium text-[var(--ag-color-text-secondary,#5B6B88)]">
            {items.length > 1 ? `${caption} ${index + 1}` : caption}
          </span>
          <audio src={item.url} controls preload="metadata" className="h-8 min-w-0 flex-1" />
        </li>
      ))}
    </ul>
  );
};
