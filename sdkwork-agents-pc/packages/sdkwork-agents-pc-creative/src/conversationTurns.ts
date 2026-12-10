import type { CreativeMessage } from './types';

/**
 * One conversation turn: the user's prompt and the generation reply it
 * produced.
 *
 * The transcript used to render only assistant messages, so a reloaded
 * conversation was a stack of result cards with the prompt repeated as a
 * title. Grouping turns keeps the prompt where the user wrote it and gives the
 * result card its own slot, which is also what makes an in-flight or failed
 * reply visible next to the message it answers.
 */
export interface CreativeTurn {
  /** Stable React key; the prompt id when present, else the reply id. */
  key: string;
  user?: CreativeMessage;
  assistant?: CreativeMessage;
}

/**
 * Pairs prompts with their replies in order.
 *
 * A reply with no prompt (a legacy record, or a turn whose prompt was deleted)
 * still renders on its own; two consecutive prompts each stay their own turn
 * instead of being merged.
 */
export function groupCreativeTurns(messages: readonly CreativeMessage[]): CreativeTurn[] {
  const turns: CreativeTurn[] = [];
  let openTurn: CreativeTurn | null = null;

  for (const message of messages) {
    if (message.role === 'user') {
      if (openTurn) turns.push(openTurn);
      openTurn = { key: `${message.id}-turn`, user: message };
      continue;
    }
    if (openTurn) {
      openTurn.assistant = message;
      turns.push(openTurn);
      openTurn = null;
    } else {
      turns.push({ key: `${message.id}-turn`, assistant: message });
    }
  }

  if (openTurn) turns.push(openTurn);
  return turns;
}
