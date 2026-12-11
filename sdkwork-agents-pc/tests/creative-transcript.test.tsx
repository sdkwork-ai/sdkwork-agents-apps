import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ReactElement } from 'react';

import { CreativeConversation } from '../packages/sdkwork-agents-pc-creative/src/components/CreativeConversation';
import { groupCreativeTurns } from '../packages/sdkwork-agents-pc-creative/src/conversationTurns';
import {
  creativeAudioCaption,
  creativeDisplayLabel,
  creativeMediaFamily,
  formatCreativeTime,
  resolveCreativeMedia,
  resolveCreativeMode,
} from '../packages/sdkwork-agents-pc-creative/src/presentation';
import type { CreativeMessage } from '../packages/sdkwork-agents-pc-creative/src/types';

/**
 * Render with the exact React copy the package under test uses.
 *
 * This monorepo can hold more than one installed React version (the creative
 * package resolves its own `node_modules`), and mixing React copies makes the
 * server renderer reject the components' hooks. Resolving the package's React
 * first and then its matching `react-dom` keeps the pair consistent wherever
 * the workspace is installed.
 */
const packageRequire = createRequire(
  new URL('../packages/sdkwork-agents-pc-creative/package.json', import.meta.url),
);
const React = packageRequire('react') as {
  createElement: (type: unknown, props?: unknown) => ReactElement;
};
const reactEntry = packageRequire.resolve('react');
const requireNextToReact = createRequire(join(dirname(realpathSync(reactEntry)), 'package.json'));
const { renderToStaticMarkup } = requireNextToReact('react-dom/server') as {
  renderToStaticMarkup: (element: ReactElement) => string;
};

/**
 * Regression tests for the generate page's conversation transcript.
 *
 * The page used to filter assistant messages only, so the user's prompt was
 * never shown; the result frame read `imageUrls` only, so completed video and
 * audio turns rendered nothing; and a failed generation deleted its card,
 * leaving the conversation blank. These tests pin the parts that make the
 * record readable again.
 */

function renderConversation(messages: CreativeMessage[]): string {
  return renderToStaticMarkup(
    React.createElement(CreativeConversation, {
      messages,
      messageLayouts: {},
      carouselIndices: {},
      onPreviewMedia: () => {},
      onSetCarouselIndex: () => {},
      onToggleLayout: () => {},
      onSend: () => {},
      onSaveToAssets: async () => {},
      onDelete: () => {},
    }),
  );
}

function userTurn(text: string): CreativeMessage {
  return {
    id: 'user-1',
    role: 'user',
    text,
    createdAt: '2026-12-11T02:00:00Z',
  };
}

function completedImageTurn(): CreativeMessage {
  return {
    id: 'generation-1',
    role: 'assistant',
    text: '一只赛博朋克猫',
    createdAt: '2026-12-11T02:00:01Z',
    stage: 'completed',
    mode: 'image',
    modelInfo: 'Flux 1.0 Ultra',
    media: [{ kind: 'image', url: 'https://cdn.example/cat.png' }],
  };
}

test('a completed image turn renders the prompt once and the result', () => {
  const markup = renderConversation([userTurn('一只赛博朋克猫'), completedImageTurn()]);

  const promptOccurrences = markup.split('一只赛博朋克猫').length - 1;
  assert.equal(promptOccurrences, 1, 'the prompt belongs to the user turn only');
  assert.match(markup, /https:\/\/cdn\.example\/cat\.png/u);
  assert.match(markup, /查看第 1 张生成图片/u);
  assert.match(markup, /Flux 1\.0 Ultra/u);
});

test('a completed video turn renders a playable video result', () => {
  const markup = renderConversation([
    userTurn('拍一段海浪慢镜头'),
    {
      id: 'generation-video',
      role: 'assistant',
      text: '拍一段海浪慢镜头',
      stage: 'completed',
      mode: 'video',
      media: [{ kind: 'video', url: 'https://cdn.example/wave.mp4' }],
    },
  ]);

  assert.match(markup, /<video[^>]+src="https:\/\/cdn\.example\/wave\.mp4"/u);
  assert.doesNotMatch(markup, /<img/u, 'a video-only turn must not render an image tile');
});

test('a completed audio turn renders a player', () => {
  const markup = renderConversation([
    userTurn('生成一段夏日海滩音乐'),
    {
      id: 'generation-audio',
      role: 'assistant',
      text: '生成一段夏日海滩音乐',
      stage: 'completed',
      mode: 'music',
      operationType: 'text_to_music',
      media: [{ kind: 'audio', url: 'https://cdn.example/beach.mp3' }],
    },
  ]);

  assert.match(markup, /<audio[^>]+src="https:\/\/cdn\.example\/beach\.mp3"/u);
  assert.match(markup, /音乐/u, 'the audio row names its family');
});

test('a sound-effect turn keeps its composer mode and audio caption', () => {
  const markup = renderConversation([
    userTurn('一声闷雷'),
    {
      id: 'generation-sfx',
      role: 'assistant',
      stage: 'completed',
      mode: 'sfx',
      operationType: 'sound_effects',
      media: [{ kind: 'audio', url: 'https://cdn.example/thunder.wav' }],
    },
  ]);

  assert.match(markup, /音效生成/u, 'the chip shows the normalized operation');
  assert.match(markup, /音效/u, 'the player row is captioned as an effect');
  assert.match(markup, /<audio[^>]+src="https:\/\/cdn\.example\/thunder\.wav"/u);
});

test('a digital-human turn renders as a video with its own label', () => {
  const markup = renderConversation([
    userTurn('让这位主播开口说话'),
    {
      id: 'generation-avatar',
      role: 'assistant',
      stage: 'completed',
      mode: 'digital_human',
      operationType: 'avatar_video',
      media: [{ kind: 'video', url: 'https://cdn.example/avatar.mp4' }],
    },
  ]);

  assert.match(markup, /数字人/u);
  assert.match(markup, /<video[^>]+src="https:\/\/cdn\.example\/avatar\.mp4"/u);
});

test('a failed turn keeps the conversation and offers a retry', () => {
  const markup = renderConversation([
    userTurn('会失败的一轮'),
    {
      id: 'generation-failed',
      role: 'assistant',
      text: '会失败的一轮',
      stage: 'failed',
      errorText: '生成失败：上游服务超时',
      mode: 'image',
    },
  ]);

  assert.match(markup, /生成失败：上游服务超时/u);
  assert.match(markup, /重新生成/u);
  assert.equal(markup.split('会失败的一轮').length - 1, 1, 'the prompt is not repeated on the failure card');
});

test('an in-flight turn shows its real stage instead of a fabricated percentage', () => {
  const markup = renderConversation([
    userTurn('排队中的一轮'),
    {
      id: 'generation-pending',
      role: 'assistant',
      text: '排队中的一轮',
      stage: 'thinking',
      stageLabel: '排队中',
      mode: 'image',
    },
  ]);

  assert.match(markup, /排队中/u);
  assert.doesNotMatch(markup, /<img[^>]+src="https:\/\//u);
});

test('an in-flight audio turn uses the compact row, not a visual frame', () => {
  const markup = renderConversation([
    userTurn('正在创作的音乐'),
    {
      id: 'generation-music-pending',
      role: 'assistant',
      stage: 'loading',
      stageLabel: '创作音乐中...',
      mode: 'music',
      operationType: 'text_to_music',
    },
  ]);

  assert.match(markup, /创作音乐中/u);
  assert.match(markup, /通常需要十几秒/u);
  assert.doesNotMatch(markup, /aspect-\[2\.39\/1\]/u, 'audio does not reserve a visual frame');
});

test('an in-flight digital-human turn keeps the visual video frame', () => {
  const markup = renderConversation([
    userTurn('正在生成的数字人'),
    {
      id: 'generation-avatar-pending',
      role: 'assistant',
      stage: 'loading',
      stageLabel: '生成视频中...',
      mode: 'digital_human',
      operationType: 'avatar_video',
    },
  ]);

  assert.match(markup, /生成视频中/u);
  assert.match(markup, /aspect-\[2\.39\/1\]/u);
});

test('a completed turn without usable results says so instead of rendering nothing', () => {
  const markup = renderConversation([
    userTurn('结果链接失效的一轮'),
    {
      id: 'generation-empty',
      role: 'assistant',
      text: '结果链接失效的一轮',
      stage: 'completed',
      mode: 'image',
      media: [],
    },
  ]);

  assert.match(markup, /没有返回可展示的结果/u);
  assert.match(markup, /重新生成/u);
});

test('a deferred turn shows a result-loading state, not a missing-result warning', () => {
  const markup = renderConversation([
    userTurn('历史记录的一轮'),
    {
      id: 'generation-deferred',
      role: 'assistant',
      stage: 'completed',
      mode: 'image',
      media: [],
      mediaPending: true,
    },
  ]);

  assert.match(markup, /正在加载生成结果/u);
  assert.doesNotMatch(markup, /没有返回可展示的结果/u);
});

test('turns pair prompts with replies and keep orphan replies renderable', () => {
  const turns = groupCreativeTurns([
    { id: 'u1', role: 'user', text: '第一轮' },
    { id: 'a1', role: 'assistant', text: '第一轮' },
    { id: 'a2', role: 'assistant', text: '没有提示词的结果' },
    { id: 'u2', role: 'user', text: '第三轮' },
  ]);

  assert.equal(turns.length, 3);
  assert.equal(turns[0].user?.id, 'u1');
  assert.equal(turns[0].assistant?.id, 'a1');
  assert.equal(turns[1].user, undefined);
  assert.equal(turns[1].assistant?.id, 'a2');
  assert.equal(turns[2].assistant, undefined, 'a prompt without a reply is still its own turn');
});

test('media resolution preserves vendor order and falls back to per-kind arrays', () => {
  const ordered = resolveCreativeMedia({
    id: 'm-ordered',
    role: 'assistant',
    media: [
      { kind: 'image', url: 'https://cdn.example/a.png' },
      { kind: 'video', url: 'https://cdn.example/b.mp4' },
      { kind: 'audio', url: 'https://cdn.example/c.mp3' },
    ],
  });
  assert.deepEqual(ordered.map((item) => item.kind), ['image', 'video', 'audio']);

  const legacy = resolveCreativeMedia({
    id: 'm-legacy',
    role: 'assistant',
    imageUrls: ['https://cdn.example/legacy.png'],
    videoUrls: ['https://cdn.example/legacy.mp4'],
  });
  assert.deepEqual(legacy.map((item) => item.kind), ['image', 'video']);
});

test('turn timestamps are short and tolerate missing values', () => {
  assert.equal(formatCreativeTime(undefined), '');
  assert.equal(formatCreativeTime('not-a-date'), '');
  const now = new Date();
  assert.match(formatCreativeTime(now.toISOString(), now), /^今天 \d{2}:\d{2}$/u);
  assert.match(formatCreativeTime('2020-01-02T03:04:05Z'), /^\d{2}-\d{2} \d{2}:\d{2}$/u);
});

test('wire modalities and operations normalize onto the composer taxonomy', () => {
  assert.equal(resolveCreativeMode('video', 'avatar_video'), 'digital_human');
  assert.equal(resolveCreativeMode('video', 'avatar'), 'digital_human');
  assert.equal(resolveCreativeMode('video', 'motion_mimicry'), 'action');
  assert.equal(resolveCreativeMode('sfx', 'sound_effects'), 'sfx');
  assert.equal(resolveCreativeMode('sound_effects', 'sound_effects'), 'sfx');
  assert.equal(resolveCreativeMode('audio'), 'voice');
  assert.equal(resolveCreativeMode('image', 'image_edit'), 'image');

  assert.equal(creativeDisplayLabel('video', 'avatar_video'), '数字人');
  assert.equal(creativeDisplayLabel('image', 'image_edit'), '图片编辑');
  assert.equal(creativeDisplayLabel('video', 'motion_mimicry'), '动作模仿');
  assert.equal(creativeDisplayLabel('agent', 'text_to_image'), 'Agent 模式');

  assert.equal(creativeMediaFamily('music', 'text_to_music'), 'audio');
  assert.equal(creativeMediaFamily('voice', 'speech'), 'audio');
  assert.equal(creativeMediaFamily('digital_human', 'avatar_video'), 'video');
  assert.equal(creativeMediaFamily('agent'), 'image');

  assert.equal(creativeAudioCaption('voice', 'speech'), '配音');
  assert.equal(creativeAudioCaption('sfx', 'sound_effects'), '音效');
  assert.equal(creativeAudioCaption('music', 'text_to_music'), '音乐');
});
