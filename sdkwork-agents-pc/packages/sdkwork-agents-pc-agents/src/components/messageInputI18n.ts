import type { AgentsPcI18nLocale, AgentsPcMessageTable } from '@sdkwork/agents-pc-commons';
import { translateAgentsPcText } from '@sdkwork/agents-pc-commons';

/**
 * Copy of the message composer.
 *
 * The keys keep the historical `chat.messageInput.*` shape because hosts embed
 * this composer next to the chat surface. Both locales are authored here and the
 * lookup resolves the language the host projects onto `<html lang>` per call.
 */
const MESSAGE_INPUT_ZH_CN: AgentsPcMessageTable = {
  "chat.messageInput.defaultPlaceholder": "发送消息...",
  "chat.messageInput.inputPlaceholder": "输入消息...",
  "chat.messageInput.agentTypingPlaceholder": "智能体正在回复...",
  "chat.messageInput.typingPlaceholder": "智能体正在输入...",
  "chat.messageInput.replyPrefix": "回复 {{name}}:",
  "chat.messageInput.dropToSend": "松开鼠标发送文件",
  "chat.messageInput.actions.sendFile": "发送文件",
  "chat.messageInput.actions.screenshot": "截图 (Alt+A)",
  "chat.messageInput.actions.emoji": "表情",
  "chat.messageInput.actions.history": "聊天记录",
  "chat.messageInput.actions.stopRecording": "停止录音并发送",
  "chat.messageInput.actions.recordVoice": "录制语音消息",
  "chat.messageInput.actions.stopGenerating": "停止生成",
  "chat.messageInput.actions.send": "发送 (Enter)",
  "chat.messageInput.toast.stickerNeedsFile": "表情图片需要本地文件或 Drive 资源后才能发送",
  "chat.messageInput.toast.voiceTooShort": "说话时间太短",
  "chat.messageInput.toast.voiceGenerationFailed": "语音文件生成失败，请重试",
  "chat.messageInput.toast.microphoneDenied": "无法访问麦克风，请检查权限后重试",
  "chat.messageInput.toast.screenshotUnsupported": "当前浏览器不支持网页截图",
  "chat.messageInput.toast.screenshotDenied": "无权限进行截图（或在新标签页中打开应用重试）",
  "chat.messageInput.toast.screenshotCancelled": "取消截图",
};

const MESSAGE_INPUT_EN_US: AgentsPcMessageTable = {
  "chat.messageInput.defaultPlaceholder": "Send a message...",
  "chat.messageInput.inputPlaceholder": "Type a message...",
  "chat.messageInput.agentTypingPlaceholder": "The agent is replying...",
  "chat.messageInput.typingPlaceholder": "The agent is typing...",
  "chat.messageInput.replyPrefix": "Replying to {{name}}:",
  "chat.messageInput.dropToSend": "Release to send the file",
  "chat.messageInput.actions.sendFile": "Send a file",
  "chat.messageInput.actions.screenshot": "Screenshot (Alt+A)",
  "chat.messageInput.actions.emoji": "Emoji",
  "chat.messageInput.actions.history": "Chat history",
  "chat.messageInput.actions.stopRecording": "Stop recording and send",
  "chat.messageInput.actions.recordVoice": "Record a voice message",
  "chat.messageInput.actions.stopGenerating": "Stop generating",
  "chat.messageInput.actions.send": "Send (Enter)",
  "chat.messageInput.toast.stickerNeedsFile":
    "A sticker needs a local file or a Drive resource before it can be sent",
  "chat.messageInput.toast.voiceTooShort": "The recording is too short",
  "chat.messageInput.toast.voiceGenerationFailed": "The voice file could not be generated. Try again.",
  "chat.messageInput.toast.microphoneDenied":
    "The microphone is unavailable. Check the permission and try again.",
  "chat.messageInput.toast.screenshotUnsupported": "This browser does not support web screenshots",
  "chat.messageInput.toast.screenshotDenied":
    "Screenshot permission was denied (or open the app in a new tab and retry)",
  "chat.messageInput.toast.screenshotCancelled": "Screenshot cancelled",
};

const MESSAGE_INPUT_MESSAGES: Record<AgentsPcI18nLocale, AgentsPcMessageTable> = {
  "zh-CN": MESSAGE_INPUT_ZH_CN,
  "en-US": MESSAGE_INPUT_EN_US,
};

export function translateMessageInput(
  key: string,
  params?: Record<string, string>,
): string {
  return translateAgentsPcText(MESSAGE_INPUT_MESSAGES, key, params);
}
