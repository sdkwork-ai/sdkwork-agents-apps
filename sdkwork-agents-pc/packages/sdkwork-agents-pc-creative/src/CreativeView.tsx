import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type MouseEvent,
} from 'react';
import { CreativeInputBox, consumeCreativeHandoff } from '@sdkwork/agents-pc-commons';
import {
  readAccountScopedItem,
  removeAccountScopedItem,
  writeAccountScopedItem,
} from '@sdkwork/agents-pc-core/session';
import { ImageDetailModal } from '@sdkwork/agents-pc-inspiration';
import { ArrowDown, SidebarOpen, Sparkles } from 'lucide-react';
import { uuid } from '@sdkwork/utils';

import type { CreativeMediaItem, CreativeMessage, CreativeSession } from './types';
import { CreativeSidebar } from './components/CreativeSidebar';
import { CreativeEmptyState } from './components/CreativeEmptyState';
import { CreativeToolbar } from './components/CreativeToolbar';
import { CreativeConversation } from './components/CreativeConversation';
import type { PromptHistoryItem } from './components/CreativeHistoryLog';
import {
  creativeModeLabel,
  formatCreativeTime,
  resolveCreativeMedia,
  splitCreativeMedia,
} from './presentation';
import { isCreativePlaceholderSessionTitle, translateCreativeText } from './i18n';

import { CreativeService, CreativeSessionStore } from './services/CreativeService';
import {
  buildCreativeCommandOptions,
  resolveCreativeSubmissionPrompt,
} from './services/creativeCommandOptions';

/** Account-scoped prompt history (see `@sdkwork/agents-pc-core/session`). */
const CREATIVE_PROMPT_HISTORY_KEY = 'creative_prompt_history_logs';
/** Maximum stored prompt-history entries. */
const PROMPT_HISTORY_LIMIT = 50;

/** Composer settings shape, owned by the shared creative input box. */
type CreativeComposerInitialSettings = ComponentProps<typeof CreativeInputBox>['initialSettings'];

function createDefaultCreativeSession(): CreativeSession {
  return {
    id: 'default',
    title: translateCreativeText('agents.creative.view.defaultSessionTitle'),
    messages: [],
  };
}

function isPromptHistoryItem(value: unknown): value is PromptHistoryItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<PromptHistoryItem>;
  return typeof item.id === 'string'
    && typeof item.prompt === 'string'
    && typeof item.mode === 'string'
    && typeof item.timestamp === 'number';
}

/**
 * Reads the persisted prompt history.
 *
 * The previous initializer seeded two demo prompts for every account, so the
 * 历史记录 panel presented content the user never generated. A missing or
 * malformed store now starts empty.
 */
function readPromptHistory(): PromptHistoryItem[] {
  const saved = readAccountScopedItem(CREATIVE_PROMPT_HISTORY_KEY);
  if (!saved) return [];
  try {
    const parsed: unknown = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.filter(isPromptHistoryItem) : [];
  } catch (error) {
    console.error('Failed to read the creative prompt history.', error);
    return [];
  }
}

export interface CreativeViewProps {
  /** Default modality selected in the generation dialog (`image`, `video`, `agent`, …). */
  defaultCreationMode?: string;
}

export const CreativeView = ({ defaultCreationMode = 'agent' }: CreativeViewProps) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const [sessions, setSessions] = useState<CreativeSession[]>(() => [createDefaultCreativeSession()]);
  const [activeSessionId, setActiveSessionId] = useState('default');
  const activeSessionIdRef = useRef(activeSessionId);
  activeSessionIdRef.current = activeSessionId;
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;

  const [historyLogs, setHistoryLogs] = useState<PromptHistoryItem[]>(readPromptHistory);

  const [inputKey, setInputKey] = useState(0);
  const [currentDefaultValue, setCurrentDefaultValue] = useState('');
  const [currentInitialMode, setCurrentInitialMode] = useState(defaultCreationMode);
  const [currentInitialSettings, setCurrentInitialSettings] = useState<CreativeComposerInitialSettings>(undefined);
  const [autoSaveToDrive, setAutoSaveToDrive] = useState(false);
  const [autoSaveBusy, setAutoSaveBusy] = useState(false);
  const [autoSaveAvailable, setAutoSaveAvailable] = useState(true);

  /**
   * Follows a host URL that names the creation sub-surface.
   *
   * A host routes `/playground/image`, `/playground/video` and
   * `/playground/music` to this page and passes the mode down. The page stays
   * mounted across those navigations, so the mode has to be re-projected into
   * the composer; a deep link would otherwise land on the previous mode. The
   * composer is remounted through `inputKey` because its own mode state is
   * initialized once per instance.
   */
  const lastProjectedCreationMode = useRef(defaultCreationMode);
  useEffect(() => {
    if (lastProjectedCreationMode.current === defaultCreationMode) {
      return;
    }
    lastProjectedCreationMode.current = defaultCreationMode;
    setCurrentInitialMode(defaultCreationMode);
    setInputKey((key) => key + 1);
  }, [defaultCreationMode]);

  /**
   * Loads the caller's automatic Drive sync switch once on mount. A
   * deployment without the preference endpoint simply hides the toggle; the
   * storage-center policy still decides whether a result may be copied.
   */
  useEffect(() => {
    let cancelled = false;
    void CreativeService.getAutoSaveToDrive()
      .then((enabled) => {
        if (!cancelled) setAutoSaveToDrive(enabled);
      })
      .catch(() => {
        if (!cancelled) setAutoSaveAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleAutoSaveToDrive = async () => {
    if (autoSaveBusy) return;
    setAutoSaveBusy(true);
    try {
      const enabled = await CreativeService.setAutoSaveToDrive(!autoSaveToDrive);
      setAutoSaveToDrive(enabled);
      showToast(translateCreativeText(
        enabled
          ? 'agents.creative.toolbar.autoSaveOnToast'
          : 'agents.creative.toolbar.autoSaveOffToast',
      ));
    } catch {
      showToast(translateCreativeText('agents.creative.toolbar.autoSaveFailed'));
    } finally {
      setAutoSaveBusy(false);
    }
  };

  const onLoadConfig = (item: PromptHistoryItem) => {
    setCurrentDefaultValue(item.prompt);
    setCurrentInitialMode(item.mode);
    setCurrentInitialSettings(item.settings as CreativeComposerInitialSettings);
    setInputKey((prev) => prev + 1);
    showToast(translateCreativeText('agents.creative.view.loadedHistoryConfig'));
  };

  const onReRun = (item: PromptHistoryItem) => {
    showToast(translateCreativeText('agents.creative.view.rerunningHistory'));
    void handleSend(item.prompt, item.mode, item.settings);
  };

  const onDeleteLog = (id: string) => {
    setHistoryLogs((prev) => {
      const updated = prev.filter((entry) => entry.id !== id);
      writeAccountScopedItem(CREATIVE_PROMPT_HISTORY_KEY, JSON.stringify(updated));
      return updated;
    });
    showToast(translateCreativeText('agents.creative.view.deletedHistoryLog'));
  };

  const onClearLogs = () => {
    setHistoryLogs([]);
    removeAccountScopedItem(CREATIVE_PROMPT_HISTORY_KEY);
    showToast(translateCreativeText('agents.creative.view.clearedHistory'));
  };

  useEffect(() => {
    let cancelled = false;
    void CreativeService.getSessions().then((data) => {
      if (cancelled || data.length === 0) return;
      // Merge instead of replace: a generation dispatched while the load was
      // in flight lives only in local state (the backend page predates it),
      // and a replace used to wipe the pending card and the typed prompt.
      setSessions((prev) => {
        const byId = new Map(prev.map((session) => [session.id, session] as const));
        const merged: CreativeSession[] = data.map((loaded) => {
          const existing = byId.get(loaded.id);
          if (!existing) return loaded;
          byId.delete(loaded.id);
          const messages = loaded.messages.length >= existing.messages.length
            ? loaded.messages
            : existing.messages;
          const placeholderTitle = isCreativePlaceholderSessionTitle(existing.title);
          return {
            ...loaded,
            messages,
            title: placeholderTitle ? loaded.title : existing.title,
            isPinned: existing.isPinned || loaded.isPinned,
          };
        });
        // Local-only sessions (created mid-load, no records yet) survive.
        for (const local of byId.values()) merged.push(local);
        return merged;
      });
      // Keep the conversation the user is looking at; only fall back to the
      // newest loaded session when the untouched placeholder has no local
      // activity and the user has not created/started another conversation
      // while the history request was in flight.
      const currentActiveId = activeSessionIdRef.current;
      const currentActiveSession = sessionsRef.current.find(
        (session) => session.id === currentActiveId,
      );
      const hasLocalActivity = currentActiveId !== 'default'
        || (currentActiveSession?.messages.length ?? 0) > 0;
      const active = hasLocalActivity
        && (currentActiveSession || data.some((session) => session.id === currentActiveId))
        ? currentActiveId
        : data[0].id;
      setActiveSessionId(active);
      // The sidebar read already resolved media for the newest conversation;
      // only reload when the active session was part of the deferred list (or
      // was created locally after the list read started). Reloading an already
      // resolved session only duplicated the list query on every mount.
      const loadedActive = data.find((session) => session.id === active);
      const needsMediaReload = !loadedActive
        || loadedActive.agentHistoryPending === true
        || loadedActive.messages.some((message) => message.mediaPending === true);
      if (needsMediaReload) {
        void CreativeService.loadSession(active, {
          agentSessionId: loadedActive?.agentSessionId,
          title: loadedActive?.title,
        }).then((session) => {
          if (cancelled || !session) return;
          setSessions((current) => current.map((candidate) => (
            candidate.id === active
              ? (
                session.messages.length >= candidate.messages.length
                  ? {
                      ...session,
                      title: candidate.title,
                      isPinned: candidate.isPinned,
                      agentSessionId: session.agentSessionId ?? candidate.agentSessionId,
                    }
                  : candidate
              )
              : candidate
          )));
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Interactive state
  const [selectedImage, setSelectedImage] = useState<{
    src: string;
    imageUrls?: string[];
    currentIndex?: number;
    prompt?: string;
    author: string;
    avatar: string;
    date?: string;
    likes: number;
    aspectRatio?: string;
    model?: string;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [messageLayouts, setMessageLayouts] = useState<Record<string, 'grid' | 'masonry' | 'carousel'>>({});
  const [carouselIndices, setCarouselIndices] = useState<Record<string, number>>({});

  const toastTimerRef = useRef<number | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3000);
  };
  useEffect(() => () => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
  }, []);

  const handleTogglePin = (id: string) => {
    setSessions((prev) => prev.map((session) => {
      if (session.id !== id) return session;
      const nextPin = !session.isPinned;
      CreativeSessionStore.setPinned(id, nextPin);
      showToast(translateCreativeText(
        nextPin ? 'agents.creative.view.pinned' : 'agents.creative.view.unpinned',
      ));
      return { ...session, isPinned: nextPin };
    }));
  };

  const handleSaveRename = (id: string, customTitle?: string) => {
    const finalTitle = (customTitle || '').trim();
    if (!finalTitle) return;
    setSessions((prev) => prev.map((session) => (
      session.id === id ? { ...session, title: finalTitle } : session
    )));
    // Titles are presentation-only; persist them so a reload keeps the name.
    CreativeSessionStore.rename(id, finalTitle);
    showToast(translateCreativeText('agents.creative.view.renamed'));
  };

  const handleToggleLayout = (msgId: string) => {
    setMessageLayouts((prev) => {
      const current = prev[msgId] || 'grid';
      const next: 'grid' | 'masonry' | 'carousel' = current === 'grid'
        ? 'masonry'
        : current === 'masonry' ? 'carousel' : 'grid';
      showToast(translateCreativeText('agents.creative.view.layoutChanged', {
        layout: translateCreativeText(`agents.creative.view.layout.${next}`),
      }));
      return { ...prev, [msgId]: next };
    });
  };

  const handleDeleteMessage = (msgId: string) => {
    setSessions((prev) => prev.map((session) => {
      if (session.id !== activeSessionId) return session;
      const index = session.messages.findIndex((message) => message.id === msgId);
      if (index === -1) return session;
      const message = session.messages[index];
      // The reply and the prompt it answers are removed together. Deletion is
      // presentational (the generations surface has no record delete), so the
      // server record id is hidden locally or a reload resurrects the turn.
      const generatedIds = new Set<string>();
      if (message.generationId?.trim()) {
        generatedIds.add(message.generationId.trim());
      }
      for (const result of message.results ?? []) {
        if (result.generationId?.trim()) {
          generatedIds.add(result.generationId.trim());
        }
      }
      for (const generationId of generatedIds) {
        CreativeSessionStore.hideRecord(generationId);
      }
      CreativeService.forgetAgentTurn(activeSessionId, message.id);
      const removeFrom = index > 0 && session.messages[index - 1].role === 'user' ? index - 1 : index;
      return {
        ...session,
        messages: session.messages.filter((_, idx) => idx < removeFrom || idx > index),
      };
    }));
    showToast(translateCreativeText('agents.creative.view.deletedGeneration'));
  };

  // Asset catalog: the server auto-saves finished results; this is the manual
  // path for results whose auto-save did not land. Every confirmed save patches
  // the card in place so the user sees the catalog identity without a reload.
  const handleSaveToAssets = async (message: CreativeMessage) => {
    try {
      await CreativeService.saveToAssets(message, (updated) => {
        setSessions((prev) => prev.map((session) => (
          session.messages.some((candidate) => candidate.id === updated.id)
            ? {
              ...session,
              messages: session.messages.map((candidate) => (
                candidate.id === updated.id ? updated : candidate
              )),
            }
            : session
        )));
      });
      showToast(translateCreativeText('agents.creative.view.savedToAssets'));
    } catch (error) {
      const detail = error instanceof Error
        ? error.message
        : translateCreativeText('agents.creative.view.unknownError');
      showToast(translateCreativeText('agents.creative.view.saveToAssetsFailed', { detail }));
    }
  };

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const currentSession = sessions.find((session) => session.id === activeSessionId) || sessions[0];

  /**
   * Keeps the viewport pinned to the newest turn without hijacking reading.
   *
   * The old implementation called `scrollIntoView` on every message change,
   * which scrolled enclosing portal containers, jumped smoothly from the top
   * on every session switch, and yanked the user back down while they were
   * reading older results. A session switch now lands at the bottom instantly;
   * a new turn only follows while the user is already near the bottom.
   */
  const activeSessionRef = useRef(activeSessionId);
  const lastMessageCountRef = useRef(0);
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const messageCount = currentSession?.messages.length ?? 0;
    if (activeSessionRef.current !== activeSessionId) {
      activeSessionRef.current = activeSessionId;
      lastMessageCountRef.current = messageCount;
      container.scrollTop = container.scrollHeight;
      setShowScrollToBottom(false);
      return;
    }
    const grew = messageCount > lastMessageCountRef.current;
    lastMessageCountRef.current = messageCount;
    if (!grew) return;
    const distanceToBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceToBottom < 240) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [activeSessionId, currentSession]);

  const handleScroll = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const distanceToBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    const next = distanceToBottom > 180;
    setShowScrollToBottom((previous) => (previous === next ? previous : next));
  }, []);

  const scrollToBottom = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    setShowScrollToBottom(false);
  }, []);

  // Handle incoming prompt from InspirationView
  useEffect(() => {
    const handoff = consumeCreativeHandoff();
    if (handoff) {
      // The staged settings used to be dropped here, so every inspiration-page
      // submission arrived at `handleSend` with `settings === undefined`.
      void handleSend(
        handoff.prompt,
        handoff.mode,
        handoff.settings as PromptHistoryItem['settings'],
      );
    }
  }, [activeSessionId]);

  const handleSelectSession = (id: string) => {
    setActiveSessionId(id);
    setShowScrollToBottom(false);
    const selected = sessionsRef.current.find((session) => session.id === id);
    // Re-fetch the conversation's own turns: the sidebar list is assembled
    // from the newest global page and truncates conversations that fall
    // outside it, and it defers per-turn media. Only replace when the
    // authoritative list carries at least as many turns, so an in-flight
    // generation never gets dropped.
    void CreativeService.loadSession(id, {
      agentSessionId: selected?.agentSessionId,
      title: selected?.title,
    }).then((session) => {
      if (!session) return;
      setSessions((prev) => prev.map((candidate) => (
        candidate.id === id
          ? (
            session.messages.length >= candidate.messages.length
              ? {
                  ...session,
                  title: candidate.title,
                  isPinned: candidate.isPinned,
                  agentSessionId: session.agentSessionId ?? candidate.agentSessionId,
                }
              : candidate
          )
          : candidate
      )));
    });
  };

  const handleNewChat = () => {
    // A stable uuid doubles as the backend conversation key; timestamp ids
    // collide when two sessions are created within the same millisecond.
    const newId = uuid();
    setSessions((prev) => [
      {
        id: newId,
        title: translateCreativeText('agents.creative.view.newConversationTitle'),
        messages: [],
      },
      ...prev,
    ]);
    setActiveSessionId(newId);
    setShowScrollToBottom(false);
  };

  const handleDeleteSession = (e: MouseEvent, id: string) => {
    e.stopPropagation();
    // Hide the conversation locally so a reload does not resurrect it; the
    // generation records themselves stay (the generations surface has no
    // delete endpoint by contract).
    CreativeSessionStore.setHidden(id, true);
    if (sessions.length <= 1) {
      const resetSession = createDefaultCreativeSession();
      setSessions([resetSession]);
      setActiveSessionId(resetSession.id);
      return;
    }
    const filtered = sessions.filter((session) => session.id !== id);
    setSessions(filtered);
    if (activeSessionId === id) {
      setActiveSessionId(filtered[0].id);
    }
  };

  /** Sessions with a generation in flight; a second send would duplicate turns. */
  const inFlightSessionsRef = useRef<Set<string>>(new Set());

  const handleSend = async (
    text: string,
    mode: string = 'agent',
    settings?: PromptHistoryItem['settings'],
  ) => {
    // Structured-only turns (lyrics-only music, audio-only digital human,
    // reference-only motion mimicry) are valid without a typed prompt. Keep a
    // readable card/history label while sending the empty command prompt the
    // backend requires.
    const { displayPrompt: prompt, commandPrompt } = resolveCreativeSubmissionPrompt(
      text,
      mode,
      settings as Record<string, unknown> | undefined,
      resolveCreationLabel(mode),
    );
    if (!prompt) return;
    const sessionId = activeSessionId;
    if (inFlightSessionsRef.current.has(sessionId)) {
      showToast(translateCreativeText('agents.creative.view.generating'));
      return;
    }

    // Track/Sync in the prompt history panel
    const newLogItem: PromptHistoryItem = {
      id: `log-${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
      prompt,
      mode,
      timestamp: Date.now(),
      settings: settings ?? {
        model: resolveCreationLabel(mode),
        ratio: '1:1',
      },
    };
    setHistoryLogs((prev) => {
      const filtered = prev.filter((entry) => entry.prompt.trim() !== prompt);
      const updated = [newLogItem, ...filtered].slice(0, PROMPT_HISTORY_LIMIT);
      writeAccountScopedItem(CREATIVE_PROMPT_HISTORY_KEY, JSON.stringify(updated));
      return updated;
    });

    const createdAt = new Date().toISOString();
    const userMessage: CreativeMessage = {
      id: `user-${uuid()}`,
      role: 'user',
      text: prompt,
      createdAt,
    };

    // Add the user turn to the session & derive a readable title if needed
    setSessions((prev) => prev.map((session) => {
      if (session.id !== sessionId) return session;
      const title = isCreativePlaceholderSessionTitle(session.title)
        ? (prompt.length > 12 ? `${prompt.slice(0, 12)}...` : prompt)
        : session.title;
            return { ...session, title, messages: [...session.messages, userMessage] };
    }));

    // Held in an object so the closure's assignment stays visible to the
    // control-flow analysis after the awaited call (a local `let` narrowed to
    // `null` and made every read of the pending turn a type error).
    const generation: { pending: CreativeMessage | null } = { pending: null };
    inFlightSessionsRef.current.add(sessionId);
    try {
      await CreativeService.generateContent(prompt, mode, (assistantMessage) => {
        generation.pending = assistantMessage;
        setSessions((prev) => prev.map((session) => {
          if (session.id !== sessionId) return session;
          const exists = session.messages.some((message) => message.id === assistantMessage.id);
          return {
            ...session,
            messages: exists
              ? session.messages.map((message) => (
                message.id === assistantMessage.id ? assistantMessage : message
              ))
              : [...session.messages, assistantMessage],
          };
        }));
      }, mode === 'agent' ? undefined : settings?.model, {
        // Multi-turn continuity: every command of the active session rides the
        // same conversation key, so a reload reassembles the conversation.
        conversationId: sessionId,
        // Structured-only turns keep the card label but send an empty command
        // prompt where the operation requires the attachment/lyrics as driver.
        commandPrompt,
        // Reference images change the operation (image_edit / image_to_video)
        // rather than only decorating it.
        hasReferenceImages: Array.isArray(settings?.refImages)
          && settings.refImages.length > 0,
        // Precise generation mode chosen by the model profile + composer mode.
        ...(typeof settings?.generationMode === 'string'
          ? { generationMode: settings.generationMode }
          : {}),
        // Agent mode: the orchestration model plus the media models the agent
        // may call, carried to the command parameters.
        ...(mode === 'agent' && typeof settings?.agentLlmModel === 'string'
          ? { agentLlmModel: settings.agentLlmModel }
          : {}),
        ...(mode === 'agent' && Array.isArray(settings?.agentImageModels)
          && settings.agentImageModels.length > 0
          ? { agentImageModels: settings.agentImageModels }
          : {}),
        ...(mode === 'agent' && Array.isArray(settings?.agentVideoModels)
          && settings.agentVideoModels.length > 0
          ? { agentVideoModels: settings.agentVideoModels }
          : {}),
        ...buildCreativeCommandOptions(settings, mode),
        // The first upload previews on the pending card while the command runs.
        previewImageUrl: (Array.isArray(settings?.mediaResources)
          ? settings.mediaResources : [])
          .map((resource) => resource.url || resource.uri)
          .find((url): url is string => Boolean(url)),
        // Keep the composer snapshot on the turn: the agent-mode host runner
        // reads the orchestration model / media models / knobs from it, and an
        // exact regenerate after a reload replays the same settings.
        replaySettings: settings as Record<string, unknown> | undefined,
      });
    } catch (error) {
      const reason = error instanceof Error
        ? error.message
        : translateCreativeText('agents.creative.view.unknownError');
      // The reply used to be deleted on failure, leaving a conversation with a
      // prompt and no answer. Keep the turn and render the failure in place, so
      // the transcript stays complete and the retry action has a home.
      const failedMessage: CreativeMessage = {
        id: generation.pending?.id ?? `failed-${uuid()}`,
        role: 'assistant',
        text: prompt,
        createdAt: generation.pending?.createdAt ?? new Date().toISOString(),
        stage: 'failed',
        errorText: reason
          ? translateCreativeText('agents.creative.view.generateFailedWithReason', { reason })
          : translateCreativeText('agents.creative.view.generateFailed'),
        mode: generation.pending?.mode ?? mode,
        operationType: generation.pending?.operationType,
        modelInfo: generation.pending?.modelInfo,
        ...(settings ? { settings: settings as Record<string, unknown> } : {}),
      };
      setSessions((prev) => prev.map((session) => {
        if (session.id !== sessionId) return session;
        const exists = session.messages.some((message) => message.id === failedMessage.id);
        return {
          ...session,
          messages: exists
            ? session.messages.map((message) => (
              message.id === failedMessage.id ? failedMessage : message
            ))
            : [...session.messages, failedMessage],
        };
      }));
      showToast(translateCreativeText('agents.creative.view.generateFailedKept'));
    } finally {
      inFlightSessionsRef.current.delete(sessionId);
    }
  };

  /**
   * Opens the full-resolution viewer for an image result.
   *
   * `index` addresses the turn's visual media list (images and videos), while
   * the image viewer pages through images only, so the index is remapped.
   */
  const handlePreviewMedia = (message: CreativeMessage, index: number) => {
    const visual = splitCreativeMedia(resolveCreativeMedia(message)).visual;
    const item: CreativeMediaItem | undefined = visual[index];
    if (!item || item.kind !== 'image') return;
    const imageUrls = visual
      .filter((candidate) => candidate.kind === 'image')
      .map((candidate) => candidate.url);
    setSelectedImage({
      src: item.url,
      imageUrls,
      currentIndex: Math.max(imageUrls.indexOf(item.url), 0),
      prompt: message.text || '',
      author: translateCreativeText('agents.creative.view.authorMe'),
      avatar: '',
      date: formatCreativeTime(message.createdAt),
      likes: 0,
      model: message.modelInfo,
    });
  };

  const userTurnCount = currentSession
    ? currentSession.messages.filter((message) => message.role === 'user').length
    : 0;
  const lastUpdatedAt = currentSession
    ? [...currentSession.messages].reverse().find((message) => message.createdAt)?.createdAt
    : undefined;

  const openAssetLibrary = () => {
    // The workbench owns surface switching; the creative page only asks for it.
    window.dispatchEvent(new CustomEvent('switch-tab', { detail: { tab: 'assets' } }));
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--ag-color-background,#F4F7FC)] font-sans text-[var(--ag-color-text-primary,#0A1B3D)]">
      <style>{`
        @keyframes scan {
          0% { transform: translateY(-100%); }
          50% { transform: translateY(100%); }
          100% { transform: translateY(-100%); }
        }
        .scanner-bar {
          animation: scan 3s ease-in-out infinite;
        }
        /* User prompts are markdown; keep them at body size without the chat
           surface's article typography taking over the bubble. */
        .creative-prompt-markdown .markdown-body { font-size: inherit; }
        .creative-prompt-markdown .markdown-body p:first-child { margin-top: 0; }
        .creative-prompt-markdown .markdown-body p:last-child { margin-bottom: 0; }
      `}</style>

      {/* Sidebar */}
      <CreativeSidebar
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        handleNewChat={handleNewChat}
        handleSaveRename={handleSaveRename}
        handleTogglePin={handleTogglePin}
        handleDeleteSession={handleDeleteSession}
        historyLogs={historyLogs}
        onReRun={onReRun}
        onLoadConfig={onLoadConfig}
        onDeleteLog={onDeleteLog}
        onClearLogs={onClearLogs}
      />

      {/* Main Content.
          The creative workspace is the canvas (`--ag-color-background`), not a
          panel: the composer, the toolbar, and the cards inside them step up
          onto the surface tone. Painting this wrapper with the surface token
          collapsed that step, so the composer filled with the same tone as the
          page and the empty state had no visible input at all. */}
      <div className="relative flex min-w-0 flex-1 flex-col bg-[var(--ag-color-background,#F4F7FC)]">
        {/* Toggle Sidebar Button */}
        {!isSidebarOpen && (
          <button
            onClick={() => setIsSidebarOpen(true)}
            title={translateCreativeText('agents.creative.view.expandSidebar')}
            aria-label={translateCreativeText('agents.creative.view.expandSidebar')}
            className="absolute left-4 top-4 z-50 cursor-pointer rounded-lg bg-white/80 p-2 text-zinc-600 transition-colors hover:bg-black/5 hover:text-zinc-900 dark:bg-[#151517] dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-200"
          >
            <SidebarOpen size={18} />
          </button>
        )}

        {!currentSession ? (
          <div className="flex h-full flex-1 flex-col items-center justify-center bg-[var(--ag-color-background,#F4F7FC)] text-[var(--ag-color-text-tertiary,#8A97AD)]">
            <div className="mb-4 size-8 animate-spin rounded-full border-2 border-[#165DFF]/30 border-t-[#4080FF]" />
            <p className="text-sm">{translateCreativeText('agents.creative.view.loading')}</p>
          </div>
        ) : currentSession.messages.length === 0 ? (
          /* Empty Landing View */
          <CreativeEmptyState
            activeSessionId={activeSessionId}
            handleSend={(value, creationMode, replaySettings) => {
              setCurrentInitialMode(creationMode);
              setCurrentInitialSettings(
                replaySettings as CreativeComposerInitialSettings,
              );
              void handleSend(
                value,
                creationMode,
                replaySettings as PromptHistoryItem['settings'],
              );
            }}
            initialMode={currentInitialMode}
          />
        ) : (
          /* Conversation View */
          <div className="relative flex min-h-0 flex-1 flex-col">
            <CreativeToolbar
              title={currentSession.title}
              turnCount={userTurnCount}
              lastUpdatedAt={lastUpdatedAt}
              onOpenAssets={openAssetLibrary}
              autoSaveToDrive={autoSaveToDrive}
              autoSaveBusy={autoSaveBusy}
              autoSaveAvailable={autoSaveAvailable}
              onToggleAutoSave={() => { void toggleAutoSaveToDrive(); }}
            />

            {/* Scrollable conversation transcript */}
            <div
              ref={scrollContainerRef}
              onScroll={handleScroll}
              className="custom-scrollbar flex-1 overflow-y-auto bg-[var(--ag-color-background,#F4F7FC)] px-6 py-6"
            >
              <div className="mx-auto w-full max-w-[840px]">
                <CreativeConversation
                  messages={currentSession.messages}
                  messageLayouts={messageLayouts}
                  carouselIndices={carouselIndices}
                  onPreviewMedia={handlePreviewMedia}
                  onSetCarouselIndex={(messageId, index) => {
                    setCarouselIndices((prev) => ({ ...prev, [messageId]: index }));
                  }}
                  onToggleLayout={handleToggleLayout}
                  onSend={(value, creationMode, replaySettings) => {
                    void handleSend(
                      value,
                      creationMode,
                      replaySettings as PromptHistoryItem['settings'],
                    );
                  }}
                  onSaveToAssets={handleSaveToAssets}
                  onDelete={handleDeleteMessage}
                />
              </div>
            </div>

            {showScrollToBottom && (
              <button
                type="button"
                onClick={scrollToBottom}
                className="absolute bottom-28 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[var(--ag-color-border,#E5EDF9)] bg-[var(--ag-color-surface,#FFFFFF)] px-3 py-1.5 text-[11px] font-medium text-[var(--ag-color-text-secondary,#5B6B88)] shadow-md transition-colors hover:text-[var(--ag-color-text-primary,#0A1B3D)] dark:border-[#26262A] dark:bg-[#1B1B1E] dark:text-zinc-300"
              >
                <ArrowDown size={12} />
                {translateCreativeText('agents.creative.view.backToBottom')}
              </button>
            )}

            {/* Bottom input box */}
            <div className="w-full bg-[var(--ag-color-background,#F4F7FC)] p-6">
              <div className="relative mx-auto max-w-[840px]">
                <CreativeInputBox
                  key={`${activeSessionId}-bottom-${inputKey}`}
                  defaultValue={currentDefaultValue}
                  initialMode={currentInitialMode}
                  initialSettings={currentInitialSettings}
                  onSubmit={(val, mode, settings) => {
                    setCurrentInitialMode(mode);
                    setCurrentInitialSettings(settings as CreativeComposerInitialSettings);
                    void handleSend(val, mode, settings);
                    setCurrentDefaultValue('');
                  }}
                  className="w-full"
                />

                {/* Floating footer text */}
                <div className="mt-3 text-center text-[10px] font-medium text-zinc-400 dark:text-[var(--ag-color-text-tertiary,#8A8E96)]">
                  {translateCreativeText('agents.creative.view.aiDisclaimer')}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Global Toast Notification */}
      {toastMessage && (
        <div className="sdkwork-agents-creative-toast fixed left-1/2 z-[100] flex -translate-x-1/2 animate-in items-center gap-2 rounded-lg bg-[#E8F0FF] px-4 py-2 text-xs font-medium text-[#0E42D2] fade-in slide-in-from-top-4 duration-300 dark:bg-[#151517] dark:text-[#4080FF]">
          <Sparkles size={14} className="text-[#165DFF] dark:text-[#4080FF]" />
          {toastMessage}
        </div>
      )}

      {/* High-resolution image viewer */}
      <ImageDetailModal
        isOpen={!!selectedImage}
        onClose={() => setSelectedImage(null)}
        image={selectedImage}
      />
    </div>
  );
};

/** Localized fallback label for a creation mode, used before the catalog resolves. */
function resolveCreationLabel(mode: string): string {
  try {
    return creativeModeLabel(mode);
  } catch {
    return mode;
  }
}
