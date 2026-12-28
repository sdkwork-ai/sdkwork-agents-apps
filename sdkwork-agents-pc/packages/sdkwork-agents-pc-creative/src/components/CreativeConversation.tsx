import React from 'react';
import type { CreativeMessage } from '../types';
import { groupCreativeTurns } from '../conversationTurns';
import { CreativeMessageItem } from './CreativeMessageItem';
import { CreativeUserMessage } from './CreativeUserMessage';

interface CreativeConversationProps {
  messages: readonly CreativeMessage[];
  messageLayouts: Record<string, 'grid' | 'masonry' | 'carousel'>;
  carouselIndices: Record<string, number>;
  onPreviewMedia: (message: CreativeMessage, index: number) => void;
  onSetCarouselIndex: (messageId: string, index: number) => void;
  onToggleLayout: (messageId: string) => void;
  onSend: (text: string, mode: string, settings?: Record<string, unknown>) => void;
  onSaveToAssets: (message: CreativeMessage) => Promise<void>;
  onDelete: (messageId: string) => void;
}

/**
 * The generate page's conversation transcript: one prompt bubble followed by
 * the generation reply it produced, oldest first.
 */
export const CreativeConversation: React.FC<CreativeConversationProps> = ({
  messages,
  messageLayouts,
  carouselIndices,
  onPreviewMedia,
  onSetCarouselIndex,
  onToggleLayout,
  onSend,
  onSaveToAssets,
  onDelete,
}) => {
  const turns = React.useMemo(() => groupCreativeTurns(messages), [messages]);
  return (
    <div className="flex w-full flex-col gap-8">
      {turns.map((turn) => (
        <section key={turn.key} className="flex w-full flex-col gap-3">
          {turn.user && <CreativeUserMessage message={turn.user} />}
          {turn.assistant && (
            <CreativeMessageItem
              message={turn.assistant}
              layout={messageLayouts[turn.assistant.id] || 'grid'}
              carouselIndex={carouselIndices[turn.assistant.id] || 0}
              onPreviewMedia={onPreviewMedia}
              onSetCarouselIndex={(index) => onSetCarouselIndex(turn.assistant!.id, index)}
              onToggleLayout={() => onToggleLayout(turn.assistant!.id)}
              onSend={onSend}
              onSaveToAssets={onSaveToAssets}
              onDelete={() => onDelete(turn.assistant!.id)}
            />
          )}
        </section>
      ))}
    </div>
  );
};
