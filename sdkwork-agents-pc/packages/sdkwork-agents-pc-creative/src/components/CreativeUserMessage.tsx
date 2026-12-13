import React from 'react';
import { Check, Copy } from 'lucide-react';
import { MarkdownRenderer } from '@sdkwork/agents-pc-commons';
import type { CreativeMessage } from '../types';
import { formatCreativeTime, isOperationTypeText } from '../presentation';
import { translateCreativeText } from '../i18n';

interface CreativeUserMessageProps {
  message: CreativeMessage;
}

/**
 * The user's prompt, as a chat bubble.
 *
 * Prompts were filtered out of the transcript entirely: the history showed a
 * stack of result cards whose title was the prompt text. Rendering the user
 * turn is what turns that stack back into a conversation, and it is also the
 * anchor an in-flight or failed reply attaches to.
 */
export const CreativeUserMessage: React.FC<CreativeUserMessageProps> = ({ message }) => {
  const [copied, setCopied] = React.useState(false);
  const text = (message.text ?? '').trim();
  const missing = message.promptMissing || !text || isOperationTypeText(text);
  const timestamp = formatCreativeTime(message.createdAt);

  const handleCopy = async () => {
    if (missing || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard access can be denied; copying is a convenience, not a state.
    }
  };

  return (
    <div className="flex w-full flex-col items-end gap-1">
      <div className="group/prompt flex w-fit max-w-[min(100%,42rem)] flex-col items-end">
        <div className="w-fit max-w-full rounded-[20px] rounded-tr-[4px] border border-[var(--ag-color-border,#E5EDF9)] bg-[var(--ag-color-surface,#FFFFFF)] px-4 py-3 text-[15px] leading-relaxed text-[var(--ag-color-text-primary,#0A1B3D)] shadow-[0_1px_2px_rgba(10,27,61,0.04)] dark:border-[#26262A] dark:bg-[#26262a] dark:text-gray-100 dark:shadow-none">
          {missing ? (
            <p className="text-[13px] italic text-[var(--ag-color-text-tertiary,#8A97AD)]">
              {translateCreativeText('agents.creative.message.userMissingPrompt')}
            </p>
          ) : (
            <div className="creative-prompt-markdown break-words">
              <MarkdownRenderer content={text} streaming={false} />
            </div>
          )}
        </div>
        <div className="mt-0.5 flex h-6 items-center gap-1">
          {timestamp && (
            <span className="text-[11px] text-[var(--ag-color-text-tertiary,#8A97AD)]">
              {timestamp}
            </span>
          )}
          {!missing && (
            <button
              type="button"
              onClick={() => void handleCopy()}
              title={copied
                ? translateCreativeText('agents.creative.message.userCopied')
                : translateCreativeText('agents.creative.message.userCopyPrompt')}
              aria-label={copied
                ? translateCreativeText('agents.creative.message.userCopiedPrompt')
                : translateCreativeText('agents.creative.message.userCopyPrompt')}
              className="flex size-6 items-center justify-center rounded-md text-[var(--ag-color-text-tertiary,#8A97AD)] opacity-0 transition-opacity hover:bg-black/5 hover:text-[var(--ag-color-text-primary,#0A1B3D)] focus-visible:opacity-100 group-hover/prompt:opacity-100 dark:hover:bg-white/10 dark:hover:text-gray-100"
            >
              {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
