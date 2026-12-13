import { translateAgentsPcText } from '@sdkwork/agents-pc-commons';
import type { AgentsPcI18nLocale } from '@sdkwork/agents-pc-commons';

import { agentsPcCanvasBoardEnUs } from './en-US/agents/canvas/board';
import { agentsPcCanvasNodesEnUs } from './en-US/agents/canvas/nodes';
import { agentsPcCanvasPanelsEnUs } from './en-US/agents/canvas/panels';
import { agentsPcCanvasTemplatesEnUs } from './en-US/agents/canvas/templates';
import { agentsPcCanvasToolbarEnUs } from './en-US/agents/canvas/toolbar';
import { agentsPcCanvasBoardZhCn } from './zh-CN/agents/canvas/board';
import { agentsPcCanvasNodesZhCn } from './zh-CN/agents/canvas/nodes';
import { agentsPcCanvasPanelsZhCn } from './zh-CN/agents/canvas/panels';
import { agentsPcCanvasTemplatesZhCn } from './zh-CN/agents/canvas/templates';
import { agentsPcCanvasToolbarZhCn } from './zh-CN/agents/canvas/toolbar';

const zhCnMessages = {
  ...agentsPcCanvasBoardZhCn,
  ...agentsPcCanvasToolbarZhCn,
  ...agentsPcCanvasTemplatesZhCn,
  ...agentsPcCanvasNodesZhCn,
  ...agentsPcCanvasPanelsZhCn,
} as const;

const enUsMessages = {
  ...agentsPcCanvasBoardEnUs,
  ...agentsPcCanvasToolbarEnUs,
  ...agentsPcCanvasTemplatesEnUs,
  ...agentsPcCanvasNodesEnUs,
  ...agentsPcCanvasPanelsEnUs,
} as const satisfies Record<keyof typeof zhCnMessages, string>;

export type AgentsPcCanvasMessageKey = keyof typeof zhCnMessages;

const canvasMessages: Record<AgentsPcI18nLocale, Record<string, string>> = {
  'zh-CN': zhCnMessages,
  'en-US': enUsMessages,
};

/**
 * Translates canvas copy from the locale projected onto `<html lang>` by the
 * application root, falling back to zh-CN and then the key itself.
 */
export function t(
  key: AgentsPcCanvasMessageKey,
  params?: Readonly<Record<string, string | number>>,
): string {
  return translateAgentsPcText(canvasMessages, key, params);
}

const colorKeys = {
  yellow: 'agents.canvas.color.yellow',
  pink: 'agents.canvas.color.pink',
  cyan: 'agents.canvas.color.cyan',
  emerald: 'agents.canvas.color.emerald',
  orange: 'agents.canvas.color.orange',
  purple: 'agents.canvas.color.purple',
} as const satisfies Record<string, AgentsPcCanvasMessageKey>;

export function tCanvasColor(color: string): string {
  const key = colorKeys[color as keyof typeof colorKeys];
  return key ? t(key) : color;
}

const nodeTitleKeys = {
  text: 'agents.canvas.node.title.text',
  'image-gen': 'agents.canvas.node.title.image',
  'video-gen': 'agents.canvas.node.title.video',
  sticky: 'agents.canvas.node.title.sticky',
} as const satisfies Record<string, AgentsPcCanvasMessageKey>;

export function tCanvasNodeTitle(type: string): string {
  const key = nodeTitleKeys[type as keyof typeof nodeTitleKeys];
  return key ? t(key) : type;
}
