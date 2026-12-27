import React, { useState, useRef, useEffect, useMemo, useCallback, ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ChevronLeft, Save, Bot, Brain, Database, Settings2, Sparkles, Edit2, RotateCcw, Copy, Check, Trash2, Mic, Plug, Wand2, MessageSquare, AlertCircle, RefreshCw, ChevronDown, Wrench, Layers, TerminalSquare, Brackets, FileText, PlayCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  UnifiedAgentModelSelector,
  type UnifiedAgentModelSelectorMessages,
} from '@sdkwork/models-pc-picker';
import { Avatar, IconButton } from '@sdkwork/agents-pc-commons';
import { LazyMessageInput } from '../components/LazyMessageInput';
import { agentsDriveUploadService, createAgentAvatarUploadImageService } from '@sdkwork/agents-pc-core/sdk/driveUploadService';
import { toast } from '../components/Toast';
import { agentService, type AgentConfig } from '../services/AgentService';
import { EditBasicInfoModal } from '../components/EditBasicInfoModal';
import { AgentPackageUpload } from '../editor/AgentPackageUpload';
import { parseLocalExpertPackage, type LocalExpertPackagePatch } from '@sdkwork/agents-pc-agent-authoring';
import { uploadAgentArchive } from '@sdkwork/agents-pc-agent-authoring/archive';
import { buildLocalArchiveDistribution, type AgentArchiveDistribution } from '@sdkwork/agents-pc-core/domain/agentRuntimeCatalog';
import { SelectVoiceModal } from '../components/SelectVoiceModal';
import { SelectKnowledgeModal } from '../components/SelectKnowledgeModal';
import { SelectToolsModal, type ToolItem } from '../components/SelectToolsModal';
import { loadRuntimeModelCatalog, type ModelCatalogItem } from '../services/RuntimeCatalogService';
import {
  resolveActiveAgentModelProviderId,
  resolveSelectedAgentModelOptionId,
  toUnifiedAgentModelOptions,
  toUnifiedAgentProviderOptions,
} from '../services/agentModelSelectorCatalog';
import { buildAgentModelSelectorMessages } from './agentModelSelectorMessages';
import './agentModelPanelTheme.css';
import {
  MemorySpacePicker,
  type MemoryPickerSpace,
} from '@sdkwork/memory-pc-commons';
import { agentMemoryService, MAX_CLONED_RECORDS } from '../services/AgentMemoryService';
import { SelectSkillsModal, type SkillItem } from '../components/SelectSkillsModal';
import { DEFAULT_AGENT_CONFIG } from '../components/AgentDefaults';
import { createDefaultAvatar } from '../services/DefaultAvatarService';
import { VoiceConfig } from '../services/VoiceService';
import type { KnowledgeBase } from '../services/KnowledgeSelectionService';
import { t } from '../i18n';

function mergeCapabilitySnapshots<T extends { id: string }>(
  previous: T[],
  selectedIds: string[],
  snapshots: T[],
): T[] {
  const byId = new Map(previous.map((item) => [item.id, item]));
  for (const item of snapshots) {
    byId.set(item.id, item);
  }
  return selectedIds
    .map((id) => byId.get(id))
    .filter((item): item is T => Boolean(item));
}

/**
 * Surfaces the server's problem detail when it has one.
 *
 * The Memory app-api answers a rejected write with a `detail`/`message` body;
 * replacing that with a generic string would hide the only actionable part
 * (quota reached, slug collision, owner mismatch). Non-Error throwables still
 * fall back to text, because `throw "..."` shows up in the wild.
 */
function describeMemoryFailure(error: unknown): string {
  if (error && typeof error === 'object') {
    const candidate = error as { detail?: unknown; message?: unknown; error?: unknown };
    for (const value of [candidate.detail, candidate.message, candidate.error]) {
      if (typeof value === 'string' && value.trim()) {
        return value;
      }
      }
      }
  if (typeof error === 'string' && error.trim()) {
    return error;
  }
  return t('agents.editor.create.unknownError');
}

export interface CreateAgentViewProps {
  onBack: () => void;
  initialAgentId?: string;
  /**
   * Capability panels the embedding deployment cannot serve.
   *
   * A host whose app-api composition omits the owning capability passes the
   * matching ids here and the panel is not rendered at all. Hiding is the
   * honest option: the catalog call behind these panels is bound to the Agents
   * app-api origin, so an unserved owner fails at request time and the user
   * gets an error they can do nothing about. Omitted/empty keeps every panel,
   * which is what the standalone Agent Studio does.
   */
  hiddenCapabilities?: readonly CreateAgentCapability[];
}

/** Capability panels that a host may not be able to serve. */
export type CreateAgentCapability = 'knowledgebase' | 'voice';

interface TestMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  time: string;
}

interface SectionProps {
  title: string;
  icon: React.ReactNode;
  defaultExpanded?: boolean;
  children: React.ReactNode;
  extra?: React.ReactNode;
}

const DEFAULT_AGENT_AVATAR = createDefaultAvatar('agent');
const DEFAULT_TEST_USER_AVATAR = createDefaultAvatar('user');

function createAgentWelcomeTestMessage(content: string): TestMessage {
  return {
    id: Date.now().toString(),
    role: 'assistant',
    content,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

const AccordionSection: React.FC<SectionProps> = ({ title, icon, defaultExpanded = false, children, extra }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  return (
    <div className="bg-transparent overflow-hidden group transition-all">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-3.5 shrink-0 bg-transparent hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors relative"
        style={{ borderBottom: expanded ? '1px solid rgba(255,255,255,0.05)' : '1px solid transparent' }}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded flex items-center justify-center bg-slate-900/5 dark:bg-white/5">
            {icon}
          </div>
          <h3 className="font-medium text-[13px] text-slate-800 dark:text-gray-200">{title}</h3>
        </div>
        <div className="flex items-center gap-3">
          {extra && <div onClick={e => e.stopPropagation()}>{extra}</div>}
          <motion.div animate={{ rotate: expanded ? 180 : 0 }} className="text-slate-500 dark:text-gray-500">
            <ChevronDown size={14} />
          </motion.div>
        </div>
      </button>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden bg-black/10"
          >
            <div>
              {children}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const CapabilityBlock: React.FC<{
  title: string;
  icon: ReactNode;
  iconColorClass: string;
  onEdit: () => void;
  items: { id: string; name: string; icon?: ReactNode; desc?: string }[];
  onRemove: (id: string) => void;
  emptyText: string;
  /** Renders nothing at all when the embedding host cannot serve this capability. */
  hidden?: boolean;
}> = ({ title, icon, iconColorClass, onEdit, items, onRemove, emptyText, hidden = false }) => {
  if (hidden) {
    return null;
  }

  return (
    <AccordionSection
      title={title}
      icon={<span className={iconColorClass}>{icon}</span>}
      defaultExpanded={false}
      extra={
        <div className="flex items-center gap-2">
          {items.length > 0 && <span className="text-[10px] bg-slate-900/10 dark:bg-white/10 px-1.5 py-0.5 rounded-full text-slate-500 dark:text-gray-400 leading-none">{items.length}</span>}
          <button
            onClick={(e) => { e.stopPropagation(); onEdit(); }}
            className="text-[11px] font-medium bg-slate-100 dark:bg-[#202024] hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-700 dark:text-gray-300 px-2.5 py-1 rounded transition-colors relative z-10"
          >
            {items.length > 0 ? t('agents.editor.create.capability.manage') : t('agents.editor.create.capability.add')}
          </button>
        </div>
      }
    >
      <div className="bg-transparent">
        {items.length > 0 ? (
          <div className=" dark:divide-white/5">
            <AnimatePresence initial={false}>
              {items.map(item => (
                <motion.div
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.15 }}
                  key={item.id}
                  className="flex items-center justify-between p-3 group/item hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors overflow-hidden"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${iconColorClass} bg-slate-200 dark:bg-[#26262A]`}>
                      {item.icon || icon}
                    </div>
                    <div className="flex-1 min-w-0 pr-2">
                      <div className="text-[12px] text-slate-800 dark:text-gray-200 truncate font-medium">{item.name}</div>
                      {item.desc && <div className="text-[10px] text-slate-500 dark:text-gray-500 truncate mt-0.5">{item.desc}</div>}
                    </div>
                    </div>
                  <button
                    onClick={() => onRemove(item.id)}
                    title={t('agents.editor.create.capability.remove')}
                    className="text-slate-500 dark:text-gray-500 hover:text-red-400 opacity-0 group-hover/item:opacity-100 transition-opacity p-1 rounded hover:bg-slate-900/5 dark:hover:bg-white/5"
                  >
                    <X size={14} />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="text-[12px] text-slate-500 dark:text-gray-500 text-center py-3 px-3 leading-relaxed bg-slate-50 dark:bg-[#151517]">
            {emptyText}
          </div>
        )}
      </div>
    </AccordionSection>
  );
};

export const CreateAgentView: React.FC<CreateAgentViewProps> = ({ onBack, hiddenCapabilities, initialAgentId }) => {
  const { t: tCommon } = useTranslation('common');
  const [prompt, setPrompt] = useState(t('agents.editor.create.defaultPrompt'));
  const [name, setName] = useState(t('agents.editor.create.defaultName'));
  const [desc, setDesc] = useState(t('agents.editor.create.defaultDescription'));
  const [avatar, setAvatar] = useState('');
  const [allowedRoleCodes, setAllowedRoleCodes] = useState<string[]>([]);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState('');
  const [agentType, setAgentType] = useState<AgentConfig['type']>('normal');
  const [model, setModel] = useState(DEFAULT_AGENT_CONFIG.model);
  const [temperature, setTemperature] = useState(DEFAULT_AGENT_CONFIG.temperature);
  const [memoryEnabled, setMemoryEnabled] = useState<boolean>(DEFAULT_AGENT_CONFIG.memoryEnabled);
  const [jsonMode, setJsonMode] = useState<boolean>(DEFAULT_AGENT_CONFIG.jsonMode);
  const [debugMode, setDebugMode] = useState<boolean>(DEFAULT_AGENT_CONFIG.debugMode);

  const [welcomeMessage, setWelcomeMessage] = useState(DEFAULT_AGENT_CONFIG.welcomeMessage);
  const [suggestedPrompts, setSuggestedPrompts] = useState(DEFAULT_AGENT_CONFIG.suggestedPrompts);
  const [showPromptOptimizer, setShowPromptOptimizer] = useState(false);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isModelSelectorOpen, setIsModelSelectorOpen] = useState(false);
  const [isKnowledgeModalOpen, setIsKnowledgeModalOpen] = useState(false);
  const [isToolsModalOpen, setIsToolsModalOpen] = useState(false);
  const [isSkillsModalOpen, setIsSkillsModalOpen] = useState(false);

  const [selectedVoiceIds, setSelectedVoiceIds] = useState<string[]>(DEFAULT_AGENT_CONFIG.voiceIds);
  const [selectedKnowledgeIds, setSelectedKnowledgeIds] = useState<string[]>(DEFAULT_AGENT_CONFIG.knowledgeBaseIds);
  // Knowledge retrieval settings live in the knowledge composition slot policy;
  // they are loaded from the slot and written back on save (see the sync below).
  const [knowledgeTopK, setKnowledgeTopK] = useState<string>('');
  const [knowledgeMinScore, setKnowledgeMinScore] = useState<string>('');
  const [selectedToolIds, setSelectedToolIds] = useState<string[]>(DEFAULT_AGENT_CONFIG.toolIds);
  const [selectedMcpServerKeys, setSelectedMcpServerKeys] = useState<string[]>(
    DEFAULT_AGENT_CONFIG.mcpServerKeys ?? [],
  );
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>(DEFAULT_AGENT_CONFIG.skillIds);
  const [draftId, setDraftId] = useState<string | null>(initialAgentId || null);
  const [agentKind, setAgentKind] = useState<'conversation' | 'local-execution'>('conversation');
  const [runtimeEngine, setRuntimeEngine] = useState<string | undefined>(undefined);
  const [distribution, setDistribution] = useState<AgentConfig['distribution']>(undefined);

  // Shared Drive image-upload service for the avatar field; built once from
  // the declared `agent.avatar` upload intent (DRIVE_SPEC.md section 18).
  const avatarUploadImageService = useMemo(() => createAgentAvatarUploadImageService(), []);

  const [voiceSnapshots, setVoiceSnapshots] = useState<VoiceConfig[]>([]);
  const [kbSnapshots, setKbSnapshots] = useState<KnowledgeBase[]>([]);
  const [toolSnapshots, setToolSnapshots] = useState<ToolItem[]>([]);
  const [skillSnapshots, setSkillSnapshots] = useState<SkillItem[]>([]);
  const [availableModels, setAvailableModels] = useState<ModelCatalogItem[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [memoryOptions, setMemoryOptions] = useState<MemoryPickerSpace[]>([]);
  const [memoriesLoading, setMemoriesLoading] = useState(false);
  const [memoriesError, setMemoriesError] = useState('');
  const [memoryBusyKey, setMemoryBusyKey] = useState<string | undefined>(undefined);
  const [isMemoryPickerOpen, setIsMemoryPickerOpen] = useState(false);
  // `null` means "the user named no memory", which is exactly the state the
  // default memory is attached for.
  const [chosenMemorySpaceId, setChosenMemorySpaceId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchModels = async () => {
      setModelsLoading(true);
      try {
        const models = await loadRuntimeModelCatalog();
        if (cancelled) {
          return;
        }
        setAvailableModels(models);
        if (models.length > 0 && model === DEFAULT_AGENT_CONFIG.model) {
          setModel(models[0].id);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed to load model catalog:', err);
          toast(t('agents.editor.create.modelCatalogLoadFailed'), 'error');
        }
      } finally {
        if (!cancelled) {
          setModelsLoading(false);
        }
        }
    };
    void fetchModels();
    return () => {
      cancelled = true;
    };
  }, []);

  // Model selection is `sdkwork-models`' UI: the editor only adapts the runtime
  // engine catalog to the picker's shape and feeds back the chosen model id.
  // Deriving the four props from state (rather than storing them) keeps the
  // picker's selection and the persisted `model` field from drifting apart.
  const modelSelectorMessages = useMemo(
    () => buildAgentModelSelectorMessages(tCommon),
    [tCommon],
  );
  const modelProviderOptions = useMemo(
    () => toUnifiedAgentProviderOptions(availableModels),
    [availableModels],
  );
  const modelOptions = useMemo(
    () => toUnifiedAgentModelOptions(
      availableModels,
      tCommon('agentsConsoleModelSelector.defaultModelLabel', '默认模型'),
    ),
    [availableModels, tCommon],
  );
  const selectedModelOptionId = useMemo(
    () => resolveSelectedAgentModelOptionId(availableModels, model),
    [availableModels, model],
  );
  const activeModelProviderId = useMemo(
    () => resolveActiveAgentModelProviderId(availableModels, model, modelProviderOptions),
    [availableModels, model, modelProviderOptions],
  );
  // The trigger's own label; falls back to the stored id so an agent whose model
  // has been retired from the catalog still shows what it is bound to.
  const selectedModelLabel = useMemo(
    () => modelOptions.find((option) => option.id === selectedModelOptionId)?.label ?? model,
    [model, modelOptions, selectedModelOptionId],
  );
  const selectedModelVendorLabel = useMemo(
    () => modelOptions.find((option) => option.id === selectedModelOptionId)?.vendorName ?? '',
    [modelOptions, selectedModelOptionId],
  );

  // Memory attachment. The user owns many memories and one of them is the
  // default; the default is what an agent gets when the user names none, so the
  // editor resolves the attachment here rather than persisting a "no choice"
  // marker for the runtime to interpret.
  const loadMemories = useCallback(async () => {
    setMemoriesLoading(true);
    setMemoriesError('');
    try {
      const memories = await agentMemoryService.listUserMemories();
      setMemoryOptions(memories.map((memory) => ({
        spaceId: memory.spaceId,
        displayName: memory.displayName,
        spaceType: memory.spaceType,
        isDefault: memory.isDefault,
      })));
    } catch (error) {
      console.error('Failed to load memories:', error);
      // Deliberately not a toast: a host that does not serve the Memory app-api
      // still renders this editor, and a failed memory catalog must not look
      // like a failed agent editor.
      setMemoriesError(t('agents.editor.create.memoryLoadFailed'));
    } finally {
      setMemoriesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMemories();
  }, [loadMemories]);

  const defaultMemorySpaceId = memoryOptions.find((memory) => memory.isDefault)?.spaceId;
  const attachedMemorySpaceId = memoryEnabled
    ? chosenMemorySpaceId ?? defaultMemorySpaceId
    : undefined;
  const attachedMemory = memoryOptions.find((memory) => memory.spaceId === attachedMemorySpaceId);

  const handleAttachMemory = async (spaceId: string) => {
    setMemoryBusyKey(spaceId);
    try {
      setChosenMemorySpaceId(spaceId);
      setIsMemoryPickerOpen(false);
      toast(
        t('agents.editor.create.memoryAttached', {
          name: memoryOptions.find((memory) => memory.spaceId === spaceId)?.displayName ?? spaceId,
        }),
        'success',
      );
    } finally {
      setMemoryBusyKey(undefined);
    }
  };

  const handleCreateMemory = async (displayName: string) => {
    setMemoryBusyKey('__create__');
    try {
      const created = await agentMemoryService.createMemory(displayName);
      await loadMemories();
      setChosenMemorySpaceId(created.spaceId);
      setIsMemoryPickerOpen(false);
      toast(t('agents.editor.create.memoryCreated', { name: created.displayName }), 'success');
    } catch (error) {
      console.error('Failed to create memory:', error);
      setMemoriesError(
        t('agents.editor.create.memoryCreateFailed', { detail: describeMemoryFailure(error) }),
      );
    } finally {
      setMemoryBusyKey(undefined);
    }
  };

  const handleCloneMemory = async (sourceSpaceId: string, displayName: string) => {
    setMemoryBusyKey('__create__');
    try {
      const result = await agentMemoryService.cloneMemory(sourceSpaceId, displayName);
      await loadMemories();
      setChosenMemorySpaceId(result.space.spaceId);
      setIsMemoryPickerOpen(false);
      toast(
        result.truncated
          ? t('agents.editor.create.memoryClonedTruncated', {
            name: result.space.displayName,
            limit: MAX_CLONED_RECORDS,
            copied: result.copiedRecords,
          })
          : t('agents.editor.create.memoryCloned', {
            name: result.space.displayName,
            count: result.copiedRecords,
          }),
        result.truncated ? 'error' : 'success',
      );
    } catch (error) {
      console.error('Failed to clone memory:', error);
      setMemoriesError(
        t('agents.editor.create.memoryCloneFailed', { detail: describeMemoryFailure(error) }),
      );
    } finally {
      setMemoryBusyKey(undefined);
    }
  };

  const selectedVoicesData = voiceSnapshots.filter(v => selectedVoiceIds.includes(v.id));
  const selectedKbsData = kbSnapshots.filter(kb => selectedKnowledgeIds.includes(kb.id));
  const selectedToolsData = toolSnapshots.filter(t => selectedToolIds.includes(t.id));
  const selectedSkillsData = skillSnapshots.filter(s => selectedSkillIds.includes(s.id));
  const hiddenCapabilitySet = new Set(hiddenCapabilities ?? []);

  const [testMessages, setTestMessages] = useState<TestMessage[]>(() => [
    createAgentWelcomeTestMessage(DEFAULT_AGENT_CONFIG.welcomeMessage),
  ]);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!initialAgentId) {
      setName(t('agents.editor.create.defaultName'));
      setDesc(t('agents.editor.create.defaultDescription'));
      setPrompt('');
      setAvatar('');
      setAllowedRoleCodes([]);
      setAgentType('normal');
      setModel(DEFAULT_AGENT_CONFIG.model);
      setTemperature(DEFAULT_AGENT_CONFIG.temperature);
      setMemoryEnabled(DEFAULT_AGENT_CONFIG.memoryEnabled);
      setJsonMode(DEFAULT_AGENT_CONFIG.jsonMode);
      setDebugMode(DEFAULT_AGENT_CONFIG.debugMode);
      setWelcomeMessage(DEFAULT_AGENT_CONFIG.welcomeMessage);
      setTestMessages([createAgentWelcomeTestMessage(DEFAULT_AGENT_CONFIG.welcomeMessage)]);
      setSuggestedPrompts(DEFAULT_AGENT_CONFIG.suggestedPrompts);
      setSelectedVoiceIds(DEFAULT_AGENT_CONFIG.voiceIds);
      setSelectedKnowledgeIds(DEFAULT_AGENT_CONFIG.knowledgeBaseIds);
      setKnowledgeTopK('');
      setKnowledgeMinScore('');
      setSelectedToolIds(DEFAULT_AGENT_CONFIG.toolIds);
      setSelectedMcpServerKeys(DEFAULT_AGENT_CONFIG.mcpServerKeys ?? []);
      setSelectedSkillIds(DEFAULT_AGENT_CONFIG.skillIds);
      setDraftId(null);
      return undefined;
    }

    let cancelled = false;
    setDraftId(null);

    void (async () => {
      try {
        const agent = await agentService.getAgent(initialAgentId);
        if (cancelled) {
          return;
        }
        if (!agent?.id) {
          toast(t('agents.editor.create.agentNotFound'), 'error');
          onBack();
          return;
        }
        setDraftId(agent.id);
        setAgentKind(agent.agentKind === 'local-execution' ? 'local-execution' : 'conversation');
        setRuntimeEngine(agent.runtimeEngine);
        setDistribution(agent.distribution);
        setName(agent.name);
        setDesc(agent.description || '');
        setPrompt(agent.systemPrompt ?? '');
        setAvatar(agent.avatar || '');
        setAllowedRoleCodes(agent.allowedRoleCodes ?? []);
        if (agent.avatar?.startsWith('drive://')) {
          void agentsDriveUploadService.resolvePreviewUrl(agent.avatar)
            .then((url) => {
              if (!cancelled) setAvatarPreviewUrl(url);
            })
            .catch(() => {
              if (!cancelled) setAvatarPreviewUrl('');
            });
        } else {
          setAvatarPreviewUrl(agent.avatar || '');
        }
        setAgentType(agent.type);
        setModel(agent.model || DEFAULT_AGENT_CONFIG.model);
        setTemperature(agent.temperature ?? DEFAULT_AGENT_CONFIG.temperature);
        setMemoryEnabled(agent.memoryEnabled ?? DEFAULT_AGENT_CONFIG.memoryEnabled);
        setJsonMode(agent.jsonMode ?? DEFAULT_AGENT_CONFIG.jsonMode);
        setDebugMode(agent.debugMode ?? DEFAULT_AGENT_CONFIG.debugMode);
        setSuggestedPrompts(agent.suggestedPrompts ?? DEFAULT_AGENT_CONFIG.suggestedPrompts);
        setSelectedVoiceIds(agent.voiceIds ?? DEFAULT_AGENT_CONFIG.voiceIds);
        setSelectedKnowledgeIds(agent.knowledgeBaseIds ?? DEFAULT_AGENT_CONFIG.knowledgeBaseIds);
        // The retrieval depth and score floor live on the knowledge slot
        // policy, not on the agent record, so they are read separately. A slot
        // read failure must not abort the form: the fields simply stay empty.
        try {
          const retrieval = await agentService.getAgentKnowledgeRetrievalSettings(agent.id);
          if (!cancelled) {
            setKnowledgeTopK(retrieval.topK !== undefined ? String(retrieval.topK) : '');
            setKnowledgeMinScore(
              retrieval.minScore !== undefined ? String(retrieval.minScore) : '',
            );
          }
        } catch {
          if (!cancelled) {
            console.error('Failed to load agent knowledge retrieval settings');
          }
        }
        setSelectedToolIds(agent.toolIds ?? DEFAULT_AGENT_CONFIG.toolIds);
    setSelectedMcpServerKeys(agent.mcpServerKeys ?? []);
        setSelectedSkillIds(agent.skillIds ?? DEFAULT_AGENT_CONFIG.skillIds);
        const nextWelcomeMessage = agent.welcomeMessage ?? DEFAULT_AGENT_CONFIG.welcomeMessage;
        setWelcomeMessage(nextWelcomeMessage);
        setTestMessages([createAgentWelcomeTestMessage(nextWelcomeMessage)]);
        // The attachment lives on a composition slot, not on the agent record,
        // so it is fetched separately. A slot read failure must not abort the
        // rest of the form: the user still gets an editable agent, and the
        // memory panel simply shows the default.
        if (agent.memoryEnabled !== false) {
          try {
            const memorySpaceId = await agentService.getAgentMemorySpaceId(agent.id);
            if (!cancelled && memorySpaceId) {
              setChosenMemorySpaceId(memorySpaceId);
            }
          } catch {
            if (!cancelled) {
              console.error('Failed to load agent memory attachment');
            }
            }
            }
      } catch {
        if (cancelled) {
          return;
        }
        toast(t('agents.editor.create.loadFailed'), 'error');
        onBack?.();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [initialAgentId, onBack]);

  const packageDistribution = distribution?.kind === 'archive' ? distribution : undefined;

  const resolveAgentDisplayAvatar = () => (
    avatarPreviewUrl || (!avatar.startsWith('drive://') ? avatar : '') || DEFAULT_AGENT_AVATAR
  );

  const parseOptionalNumber = (value: string): number | undefined => {
    const trimmed = value.trim();
    if (!trimmed) {
      return undefined;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : undefined;
  };
  const knowledgeTopKValue = parseOptionalNumber(knowledgeTopK);
  const knowledgeMinScoreValue = parseOptionalNumber(knowledgeMinScore);

  const buildCurrentAgentConfig = (agentId?: string, memorySpaceId?: string): AgentConfig => ({
    ...(agentId ? { id: agentId } : {}),
    name,
    description: desc,
    ...(avatar ? { avatar } : {}),
    type: agentType,
    systemPrompt: prompt,
    knowledgeBaseIds: selectedKnowledgeIds,
    ...(knowledgeTopKValue !== undefined ? { knowledgeTopK: knowledgeTopKValue } : {}),
    ...(knowledgeMinScoreValue !== undefined
      ? { knowledgeMinScore: knowledgeMinScoreValue }
      : {}),
    welcomeMessage,
    debugMode,
    jsonMode,
    memoryEnabled,
    // Only send a space when one is actually attached. `memoryEnabled: false`
    // already means "detach"; sending an id alongside it would contradict
    // itself, and an unresolvable catalog (Memory app-api not served here) must
    // leave any existing attachment alone rather than delete it.
    ...(memoryEnabled && memorySpaceId ? { memorySpaceId } : {}),
    model,
    temperature,
    suggestedPrompts,
    voiceIds: selectedVoiceIds,
    toolIds: selectedToolIds,
    skillIds: selectedSkillIds,
    mcpServerKeys: selectedMcpServerKeys,
    allowedRoleCodes,
  });

  /**
   * The memory this agent should be attached to once the form is saved.
   *
   * A user who never picks a memory gets the default one, so this is where "the
   * default memory" stops being a UI concept and becomes a `space_id`. When the
   * user owns no default yet it is created here: saving with memory switched on
   * is the user asking for one, and an attachment naming a space Memory never
   * provisioned would resolve to nothing at runtime.
   *
   * A failure here is deliberately non-fatal and returns `undefined`, which the
   * save path turns into "leave the existing attachment alone": a Memory outage
   * must not stop the user from saving the agent they were editing.
   */
  const resolveMemoryAttachmentForSave = async (): Promise<string | undefined> => {
    if (!memoryEnabled) {
      return undefined;
    }
    if (chosenMemorySpaceId) {
      return chosenMemorySpaceId;
    }
    if (defaultMemorySpaceId) {
      return defaultMemorySpaceId;
    }
    try {
      const created = await agentMemoryService.ensureDefaultMemory();
      setChosenMemorySpaceId(created.spaceId);
      void loadMemories();
      return created.spaceId;
    } catch (error) {
      console.error('Failed to provision the default memory:', error);
      return undefined;
    }
  };

  const resolveMutableAgentId = (): string | undefined => {
    if (draftId) {
      return draftId;
    }
    if (initialAgentId) {
      throw new Error('Editable agent is not owned by the current user');
    }
    return undefined;
  };

  const persistCurrentAgentConfig = async (agentId?: string): Promise<AgentConfig> => {
    const config = buildCurrentAgentConfig(agentId, await resolveMemoryAttachmentForSave());
    if (agentId) {
      const updatedAgent = await agentService.updateAgent(agentId, config);
      return {
        ...config,
        ...updatedAgent,
        id: updatedAgent.id ?? agentId,
      };
    }

    const createdAgent = await agentService.createAgent(config);
    if (!createdAgent.id) {
      throw new Error('Created agent id is required');
    }
    setDraftId(createdAgent.id);
    return {
      ...config,
      ...createdAgent,
      id: createdAgent.id,
    };
    };

  const ensurePersistedAgentForRuntime = async (): Promise<AgentConfig> => {
    return persistCurrentAgentConfig(resolveMutableAgentId());
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      const savedAgent = await persistCurrentAgentConfig(resolveMutableAgentId());
      if (savedAgent.id) {
        setDraftId(savedAgent.id);
      }
      toast(t('agents.editor.create.draftSaved'), 'success');
    } catch (error) {
      toast(t('agents.editor.create.saveFailed'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!name.trim()) {
      toast(t('agents.editor.create.nameRequired'), 'error');
      return;
    }
    setPublishing(true);
    try {
      const savedAgent = await persistCurrentAgentConfig(resolveMutableAgentId());
      if (!savedAgent.id) {
        throw new Error('Created agent id is required');
      }
      setDraftId(savedAgent.id);
      await agentService.publishAgent(savedAgent.id);
      toast(t('agents.editor.create.publishSuccess'), 'success');
      onBack(); // navigate back after publishing
    } catch (error) {
      toast(t('agents.editor.create.publishFailed'), 'error');
    } finally {
      setPublishing(false);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [testMessages, isTyping]);

  const handleTestSend = async (content: string) => {
    if (!content.trim() || isTyping) return;

    const newMsg: TestMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: content,
      time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
    };

    setTestMessages(prev => [...prev, newMsg]);
    setIsTyping(true);

    try {
      const preview = await agentService.requestPreviewResponse({
        config: await ensurePersistedAgentForRuntime(),
        content,
        debugMode,
        memoryEnabled,
        model,
        temperature,
      });
      setTestMessages(prev => [...prev, {
        id: preview.executionId,
        role: 'assistant',
        content: preview.content,
        time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})
      }]);
    } catch (error) {
      toast(t('agents.editor.create.previewFailed'), 'error');
    } finally {
      setIsTyping(false);
    }
  };

  const handleCopy = (id: string, content: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleRestartTest = () => {
    setTestMessages([createAgentWelcomeTestMessage(welcomeMessage)]);
    setIsTyping(false);
  };

  const applyPackagePatch = (patch: LocalExpertPackagePatch): void => {
    if (patch.name !== undefined) setName(patch.name);
    if (patch.description !== undefined) setDesc(patch.description);
    if (patch.avatar !== undefined) {
      setAvatar(patch.avatar);
      if (/^https?:\/\//u.test(patch.avatar)) setAvatarPreviewUrl(patch.avatar);
    }
    if (patch.model !== undefined) setModel(patch.model);
    if (patch.systemPrompt !== undefined) setPrompt(patch.systemPrompt);
    if (patch.temperature !== undefined) setTemperature(patch.temperature);
    if (patch.memoryEnabled !== undefined) setMemoryEnabled(patch.memoryEnabled);
    if (patch.memorySpaceId !== undefined) setChosenMemorySpaceId(patch.memorySpaceId);
    if (patch.knowledgeBaseIds !== undefined) setSelectedKnowledgeIds([...patch.knowledgeBaseIds]);
    if (patch.knowledgeTopK !== undefined) setKnowledgeTopK(patch.knowledgeTopK === null ? '' : String(patch.knowledgeTopK));
    if (patch.knowledgeMinScore !== undefined) setKnowledgeMinScore(patch.knowledgeMinScore === null ? '' : String(patch.knowledgeMinScore));
    if (patch.toolIds !== undefined) setSelectedToolIds([...patch.toolIds]);
    if (patch.skillIds !== undefined) setSelectedSkillIds([...patch.skillIds]);
    if (patch.mcpServerKeys !== undefined) setSelectedMcpServerKeys([...patch.mcpServerKeys]);
    if (patch.voiceIds !== undefined) setSelectedVoiceIds([...patch.voiceIds]);
    if (patch.welcomeMessage !== undefined) {
      setWelcomeMessage(patch.welcomeMessage);
      setTestMessages([createAgentWelcomeTestMessage(patch.welcomeMessage)]);
    }
    if (patch.suggestedPrompts !== undefined) setSuggestedPrompts([...patch.suggestedPrompts]);
    if (patch.debugMode !== undefined) setDebugMode(patch.debugMode);
    if (patch.jsonMode !== undefined) setJsonMode(patch.jsonMode);
    if (patch.allowedRoleCodes !== undefined) setAllowedRoleCodes([...patch.allowedRoleCodes]);
  };

  const handleUploadPackageVersion = async (uploaded: AgentArchiveDistribution, file: File): Promise<void> => {
    if (!draftId) return;
    try {
      const base = buildLocalArchiveDistribution(runtimeEngine);
      const parsed = await parseLocalExpertPackage(file, base.entrypoint ?? 'manifest.json');
      const patch = parsed.patch;
      const distributionUpdate = {
        ...base,
        version: parsed.version,
        entrypoint: parsed.entrypoint,
        driveUri: uploaded.driveUri,
        fileName: uploaded.fileName,
        sizeBytes: uploaded.sizeBytes,
        checksum: uploaded.checksum ?? null,
      };
      const saved = await agentService.updateAgent(draftId, {
        distribution: distributionUpdate,
        ...(patch.name === undefined ? {} : { name: patch.name }),
        ...(patch.description === undefined ? {} : { description: patch.description }),
        ...(patch.systemPrompt === undefined ? {} : { systemPrompt: patch.systemPrompt }),
        ...(patch.model === undefined ? {} : { model: patch.model }),
        ...(patch.temperature === undefined ? {} : { temperature: patch.temperature }),
        ...(patch.memoryEnabled === undefined ? {} : { memoryEnabled: patch.memoryEnabled }),
        ...(patch.memorySpaceId === undefined ? {} : { memorySpaceId: patch.memorySpaceId }),
        ...(patch.knowledgeBaseIds === undefined ? {} : { knowledgeBaseIds: patch.knowledgeBaseIds }),
        ...(patch.knowledgeTopK === undefined || patch.knowledgeTopK === null ? {} : { knowledgeTopK: patch.knowledgeTopK }),
        ...(patch.knowledgeMinScore === undefined || patch.knowledgeMinScore === null ? {} : { knowledgeMinScore: patch.knowledgeMinScore }),
        ...(patch.toolIds === undefined ? {} : { toolIds: patch.toolIds }),
        ...(patch.skillIds === undefined ? {} : { skillIds: patch.skillIds }),
        ...(patch.mcpServerKeys === undefined ? {} : { mcpServerKeys: patch.mcpServerKeys }),
        ...(patch.voiceIds === undefined ? {} : { voiceIds: patch.voiceIds }),
        ...(patch.welcomeMessage === undefined ? {} : { welcomeMessage: patch.welcomeMessage }),
        ...(patch.suggestedPrompts === undefined ? {} : { suggestedPrompts: patch.suggestedPrompts }),
        ...(patch.debugMode === undefined ? {} : { debugMode: patch.debugMode }),
        ...(patch.jsonMode === undefined ? {} : { jsonMode: patch.jsonMode }),
        ...(patch.allowedRoleCodes === undefined ? {} : { allowedRoleCodes: patch.allowedRoleCodes }),
      });
      setDistribution(saved.distribution ?? distributionUpdate);
      applyPackagePatch(patch);
    } catch (error) {
      toast(error instanceof Error && error.message ? error.message : t('agents.editor.create.saveFailed'), 'error');
    }
  };

  const handleOptimizePrompt = async () => {
    setShowPromptOptimizer(true);
    try {
      const result = await agentService.optimizePrompt({
        config: await ensurePersistedAgentForRuntime(),
        prompt,
      });
      setPrompt(result.optimizedPrompt);
      toast(t('agents.editor.create.promptOptimized'), 'success');
    } catch (error) {
      toast(t('agents.editor.create.promptOptimizeFailed'), 'error');
    } finally {
      setShowPromptOptimizer(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="flex flex-col flex-1 min-w-0 min-h-0 bg-white dark:bg-[#1B1B1E] text-slate-800 dark:text-gray-200"
    >
      {/* Header */}
      <div className="h-14 flex items-center justify-between px-4 shrink-0 bg-slate-50 dark:bg-[#202024]">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-gray-200 transition-colors"
        >
          <ChevronLeft size={20} />
          <span className="text-sm">{t('agents.editor.create.back')}</span>
        </button>

        <div className="flex items-center gap-3">
          <button
            className="px-4 py-1.5 rounded text-sm text-slate-700 dark:text-gray-300 hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors disabled:opacity-50"
            onClick={handleSaveDraft}
            disabled={saving || publishing}
          >
            {saving ? t('agents.editor.create.saving') : t('agents.editor.create.saveDraft')}
          </button>
          <button
            className="px-4 py-1.5 rounded text-sm bg-[#165DFF] hover:bg-[#4080FF] active:bg-[#0E42D2] text-white transition-colors flex items-center gap-1.5 disabled:opacity-50"
            onClick={handlePublish}
            disabled={saving || publishing}
          >
            <Save size={14} />
            {publishing ? t('agents.editor.create.publishing') : t('agents.editor.create.publish')}
          </button>
        </div>
        </div>

      {/* 3-Column Layout (1.5 : 1.5 : 2) */}
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* Column 1: System Prompt (Left - 1.5/5 = 30%) */}
        <div className="w-[30%] shrink-0 flex flex-col min-h-0 bg-white dark:bg-[#1B1B1E]">
          {/* Persona / System Prompt */}
          <div className="flex flex-col flex-1 min-h-0">
            <div className="p-4 flex items-center justify-between bg-slate-50/70 dark:bg-[#202024]/50 sticky top-0">
              <div className="flex items-center gap-2">
                <Brain size={16} className="text-purple-500" />
                <h3 className="font-medium text-sm text-slate-800 dark:text-gray-200">{t('agents.editor.create.personaTitle')}</h3>
              </div>
              <button
                onClick={handleOptimizePrompt}
                disabled={showPromptOptimizer || !prompt.trim()}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-purple-500/10 text-purple-400 hover:bg-purple-500/20 transition-colors text-xs font-medium disabled:opacity-50"
              >
                {showPromptOptimizer ? <RefreshCw size={12} className="animate-spin" /> : <Wand2 size={12} />}
                {t('agents.editor.create.aiOptimize')}
              </button>
            </div>
            <div className="flex-1 flex flex-col min-h-0 relative">
              <div className="h-9 flex items-center gap-3 px-3 bg-white dark:bg-[#1B1B1E]">
                 <button className="text-[11px] text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-gray-200 flex items-center gap-1 px-1.5 py-1 rounded hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors"><TerminalSquare size={12}/>{t('agents.editor.create.variables')} ( {'{{var}}'} )</button>
                 <button className="text-[11px] text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-gray-200 flex items-center gap-1 px-1.5 py-1 rounded hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors"><Brackets size={12}/>{t('agents.editor.create.snippets')}</button>
                 <button className="text-[11px] text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-gray-200 flex items-center gap-1 px-1.5 py-1 rounded hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors"><FileText size={12}/>{t('agents.editor.create.templates')}</button>
              </div>
              <textarea
                placeholder={t('agents.editor.create.promptPlaceholder')}
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                className="flex-1 w-full bg-white dark:bg-[#151517] text-[13px] text-slate-700 dark:text-gray-300 outline-none focus:bg-white dark:focus:bg-[#1B1B1E] resize-none custom-scrollbar transition-all leading-loose p-4"
              />
              <div className="py-2 px-4 text-[11px] text-slate-500 dark:text-gray-500 flex justify-between bg-white dark:bg-[#1B1B1E]">
                <span>{t('agents.editor.create.shiftEnterNewline')}</span>
                <span>{prompt.length}{t('agents.editor.create.characterCountSuffix')}</span>
              </div>
              </div>
              </div>


              </div>

        {/* Column 2: Configuration (Middle - 1.5/5 = 30%) */}
        <div className="w-[30%] shrink-0 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-[#151517]">
          <div className="flex flex-col">

            {/* Basic Info */}
            <div className="bg-transparent p-4 flex gap-3 items-center cursor-pointer hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors" onClick={() => setIsEditModalOpen(true)}>
              <Avatar src={resolveAgentDisplayAvatar()} alt={name} className="w-12 h-12 rounded-lg bg-slate-200 dark:bg-[#26262A] shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <div className="text-[15px] font-semibold text-slate-800 dark:text-gray-200 truncate pr-4">{name}</div>
                  <button className="text-[11px] text-blue-400 font-medium bg-blue-500/10 px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">{t('agents.editor.create.edit')}</button>
                </div>
                <div className="text-[12px] text-slate-500 dark:text-gray-400 line-clamp-2 leading-relaxed">{desc}</div>
              </div>
              </div>

            {agentKind === 'local-execution' && draftId ? (
              <div className="border-b border-slate-200/70 dark:border-white/5 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[13px] font-medium text-slate-800 dark:text-gray-200">
                    {t('agents.catalog.home.updatePackage')}
                  </h4>
                  {packageDistribution?.version ? (
                    <span className="rounded bg-slate-900/[0.05] dark:bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] text-slate-500 dark:text-gray-400">
                      {packageDistribution.version}
                    </span>
                  ) : null}
                </div>
                {packageDistribution?.driveUri ? (
                  <div className="truncate text-[11px] text-slate-500 dark:text-gray-400">
                    {packageDistribution.fileName ?? packageDistribution.driveUri}
                  </div>
                ) : null}
                <AgentPackageUpload
                  upload={(file, onProgress) => uploadAgentArchive({
                    file,
                    agentId: draftId,
                    engineId: runtimeEngine,
                    onProgress,
                  })}
                  submitLabel={t('agents.catalog.home.updatePackage')}
                  onUploaded={(uploaded, file) => { void handleUploadPackageVersion(uploaded, file); }}
                />
              </div>
            ) : null}

            {/* Model & Strategy */}
            <AccordionSection
              title={t('agents.editor.create.modelSection')}
              icon={<span className="text-blue-400"><Brain size={13} /></span>}
              defaultExpanded={true}
            >
              <div className="space-y-4 p-4 bg-transparent">
                <div className="sdkwork-agent-model-panel bg-white dark:bg-[#1B1B1E] rounded-lg p-2.5 flex items-center gap-3">
                  <div className="w-7 h-7 rounded-md bg-blue-500/10 text-blue-500 flex items-center justify-center shrink-0">
                    <Brain size={13} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-medium text-slate-800 dark:text-gray-200 leading-none mb-1 truncate" title={selectedModelLabel}>
                      {selectedModelLabel}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-gray-500 leading-none truncate">
                      {modelsLoading
                        ? t('agents.editor.create.modelsLoading')
                        : selectedModelVendorLabel || t('agents.editor.create.switchModelHint')}
                    </div>
                    </div>
                  <UnifiedAgentModelSelector
                    activeProviderId={activeModelProviderId}
                    fallbackLabel={model}
                    messages={modelSelectorMessages}
                    onOpenChange={setIsModelSelectorOpen}
                    onSelectModelOption={(option) => {
                      setModel(option.modelId);
                      toast(t('agents.editor.create.modelSwitched', { label: option.label }), 'success');
                    }}
                    open={isModelSelectorOpen}
                    options={modelOptions}
                    providerOptions={modelProviderOptions}
                    selectedModelOptionId={selectedModelOptionId}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] font-medium mb-2">
                    <span className="text-slate-500 dark:text-gray-400">{t('agents.editor.create.temperature')}</span>
                    <span className="text-blue-400 bg-blue-500/10 px-1.5 rounded">{temperature}</span>
                  </div>
                  <input
                    type="range"
                    min="0" max="2" step="0.1"
                    value={temperature}
                    onChange={e => setTemperature(parseFloat(e.target.value))}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 dark:text-gray-500 mt-1">
                    <span>{t('agents.editor.create.temperatureDeterministic')}</span>
                    <span>{t('agents.editor.create.temperatureCreative')}</span>
                  </div>
                  </div>
                  </div>
            </AccordionSection>

            {/* Memory & Context */}
            <AccordionSection
              title={t('agents.editor.create.memorySection')}
              icon={<span className="text-indigo-400"><Database size={13} /></span>}
              defaultExpanded={true}
            >
              <div className="bg-transparent dark:divide-white/5">
                <div className="p-4 flex items-center justify-between hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors">
                  <div>
                    <div className="text-[13px] font-medium text-slate-800 dark:text-gray-200 mb-0.5">{t('agents.editor.create.memoryLongTerm')}</div>
                    <div className="text-[11px] text-slate-500 dark:text-gray-500 max-w-[280px] leading-relaxed">{t('agents.editor.create.memoryLongTermDesc')}</div>
                  </div>
                  <button
                    onClick={() => setMemoryEnabled(!memoryEnabled)}
                    className={`w-9 h-5 rounded-full relative transition-colors shrink-0 ${memoryEnabled ? 'bg-blue-600' : 'bg-slate-200 dark:bg-[#26262A]'}`}
                  >
                    <motion.div
                      layout
                      className="w-3.5 h-3.5 bg-white rounded-full absolute top-[2px] dark:bg-[#1B1B1E]"
                      initial={false}
                      animate={{ left: memoryEnabled ? '18px' : '3px' }}
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    />
                  </button>
                </div>

                <AnimatePresence>
                  {memoryEnabled && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden bg-white dark:bg-[#1B1B1E]"
                    >
                      <div className="p-4 flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[12px] text-slate-500 dark:text-gray-400">{t('agents.editor.create.memoryVariables')}</span>
                          <span className="text-[10px] text-blue-400 bg-blue-500/10 px-2 py-1 rounded cursor-pointer hover:bg-blue-500/20 transition-colors">{t('agents.editor.create.viewDatabase')}</span>
                        </div>
                          <div className="text-[11px] text-slate-500 dark:text-gray-500 leading-relaxed bg-blue-500/5 p-2 rounded">
                          <span className="text-blue-400 mr-1">TIPS:</span> {t('agents.editor.create.memoryTipsBody')}
                        </div>
                        </div>
                          <div className="px-4 pb-4 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[12px] text-slate-500 dark:text-gray-400">{t('agents.editor.create.attachedMemory')}</div>
                            <div className="text-[13px] font-medium text-slate-800 dark:text-gray-200 mt-0.5 truncate">
                              {attachedMemory?.displayName
                                ?? (memoriesLoading ? t('agents.editor.create.memoryLoading') : t('agents.editor.create.memoryNone'))}
                            </div>
                            </div>
                          <button
                            type="button"
                            onClick={() => {
                              setIsMemoryPickerOpen(true);
                              // A host whose Memory app-api was unreachable at mount
                              // would otherwise open an empty picker with no way out.
                              if (memoryOptions.length === 0 && !memoriesLoading) {
                                void loadMemories();
                              }
                            }}
                            className="shrink-0 text-[11px] px-2.5 py-1.5 rounded text-slate-600 dark:text-gray-300 hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors"
                          >
                            {t('agents.editor.create.selectMemory')}
                          </button>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-gray-500 leading-relaxed">
                          {attachedMemory?.isDefault
                            ? t('agents.editor.create.memoryDefaultHint')
                            : chosenMemorySpaceId
                              ? t('agents.editor.create.memoryChosenHint')
                              : t('agents.editor.create.memoryAutoHint')}
                        </div>
                        {!memoriesLoading && memoryOptions.length === 0 && memoriesError && (
                          <div className="text-[11px] leading-relaxed text-amber-600 dark:text-amber-400 bg-amber-500/5 p-2 rounded">
                            {memoriesError}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </AccordionSection>

            <MemorySpacePicker
              open={isMemoryPickerOpen}
              onOpenChange={setIsMemoryPickerOpen}
              spaces={memoryOptions}
              attachedSpaceId={attachedMemorySpaceId}
              loading={memoriesLoading}
              errorMessage={memoriesError}
              busyKey={memoryBusyKey}
              onRetry={() => void loadMemories()}
              onAttach={handleAttachMemory}
              onCreate={(input) => void handleCreateMemory(input.displayName)}
              onClone={(input) => void handleCloneMemory(input.sourceSpaceId, input.displayName)}
            />

            {/* Capabilities Expansion -> Separate Blocks */}

            <CapabilityBlock
              title={t('agents.editor.create.voiceCapability')}
              icon={<Mic size={14} />}
              iconColorClass="text-orange-400"
              onEdit={() => setIsVoiceModalOpen(true)}
              items={selectedVoicesData.map(v => ({ id: v.id, name: v.name, desc: v.description }))}
              onRemove={id => setSelectedVoiceIds(prev => prev.filter(x => x !== id))}
              emptyText={t('agents.editor.create.voiceEmpty')}
              hidden={hiddenCapabilitySet.has('voice')}
            />

            <CapabilityBlock
              title={t('agents.editor.create.knowledgeCapability')}
              icon={<Database size={14} />}
              iconColorClass="text-purple-400"
              onEdit={() => setIsKnowledgeModalOpen(true)}
              items={selectedKbsData.map(k => ({ id: k.id, name: k.name, desc: k.description }))}
              onRemove={id => setSelectedKnowledgeIds(prev => prev.filter(x => x !== id))}
              emptyText={t('agents.editor.create.knowledgeEmpty')}
              hidden={hiddenCapabilitySet.has('knowledgebase')}
            />
            {!hiddenCapabilitySet.has('knowledgebase') && (
              <div className="flex flex-wrap items-center gap-4 px-1 text-xs text-slate-500 dark:text-gray-400">
                <label className="flex items-center gap-2">
                  {t('agents.editor.create.retrievalTopK')}
                  <input
                    type="number"
                    min={1}
                    max={32}
                    step={1}
                    value={knowledgeTopK}
                    onChange={(event) => setKnowledgeTopK(event.target.value)}
                    placeholder={t('agents.editor.create.retrievalTopKPlaceholder')}
                    className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-purple-400 dark:border-white/10 dark:bg-slate-900 dark:text-gray-200"
                  />
                </label>
                <label className="flex items-center gap-2">
                  {t('agents.editor.create.retrievalMinScore')}
                  <input
                    type="number"
                    min={0}
                    max={1}
                    step={0.05}
                    value={knowledgeMinScore}
                    onChange={(event) => setKnowledgeMinScore(event.target.value)}
                    placeholder={t('agents.editor.create.retrievalMinScorePlaceholder')}
                    className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 outline-none focus:border-purple-400 dark:border-white/10 dark:bg-slate-900 dark:text-gray-200"
                  />
                </label>
              </div>
            )}

            {/* Extended Capabilities: Plugins & Skills */}
            <AccordionSection
              title={t('agents.editor.create.extendedCapabilities')}
              icon={<span className="text-emerald-400"><Wrench size={13} /></span>}
              defaultExpanded={false}
              extra={
                <div className="flex items-center gap-2">
                  {(selectedToolIds.length + selectedSkillIds.length) > 0 && <span className="text-[10px] bg-slate-900/10 dark:bg-white/10 px-1.5 py-0.5 rounded-full text-slate-500 dark:text-gray-400 leading-none">{selectedToolIds.length + selectedSkillIds.length}</span>}
                </div>
              }
            >
              <div className="bg-transparent flex flex-col pt-0">

                {/* Tools & MCP Group */}
                <div className="">
                  <div className="flex items-center justify-between px-4 pt-4 pb-2">
                    <div className="flex items-center gap-2">
                      <Wrench size={12} className="text-emerald-400" />
                      <span className="text-[12px] font-medium text-slate-700 dark:text-gray-300">{t('agents.editor.create.toolsGroup')}</span>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); setIsToolsModalOpen(true); }}
                      className="text-[10px] font-medium bg-slate-100 dark:bg-[#202024] hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-700 dark:text-gray-300 px-2 py-0.5 rounded transition-colors"
                    >
                      {t('agents.editor.create.add')}
                    </button>
                  </div>
                  {selectedToolsData.length > 0 ? (
                    <div className=" dark:divide-white/5 px-2 pb-2">
                      <AnimatePresence initial={false}>
                        {selectedToolsData.map(item => (
                          <motion.div
                            layout
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.15 }}
                            key={item.id}
                            className="flex items-center justify-between p-2 rounded-lg group/item hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors overflow-hidden"
                          >
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <div className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-emerald-400 bg-slate-200 dark:bg-[#26262A]">
                                {item.icon || <Wrench size={12} />}
                              </div>
                              <div className="flex-1 min-w-0 pr-2">
                                <div className="text-[12px] text-slate-800 dark:text-gray-200 truncate font-medium">{item.name}</div>
                                {item.description && <div className="text-[10px] text-slate-500 dark:text-gray-500 truncate mt-0.5">{item.description}</div>}
                              </div>
                              </div>
                            <button
                              onClick={() => setSelectedToolIds(prev => prev.filter(x => x !== item.id))}
                               title={t('agents.editor.create.capability.remove')}
                              className="text-slate-500 dark:text-gray-500 hover:text-red-400 opacity-0 group-hover/item:opacity-100 transition-opacity p-1 rounded hover:bg-slate-900/5 dark:hover:bg-white/5"
                            >
                              <X size={14} />
                            </button>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500 dark:text-gray-500 text-center py-3 px-4 mx-2 mb-3 bg-slate-50 dark:bg-[#151517] rounded-lg">
                      {t('agents.editor.create.toolsEmpty')}
                    </div>
                  )}
                </div>

                {/* Agent Skills Group */}
                <div className="">
                  <div className="flex items-center justify-between px-4 pt-4 pb-2">
                    <div className="flex items-center gap-2">
                      <Layers size={12} className="text-[#4080FF]" />
                      <span className="text-[12px] font-medium text-slate-700 dark:text-gray-300">Agent Skills</span>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); setIsSkillsModalOpen(true); }}
                      className="text-[10px] font-medium bg-slate-100 dark:bg-[#202024] hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-700 dark:text-gray-300 px-2 py-0.5 rounded transition-colors"
                    >
                      {t('agents.editor.create.add')}
                    </button>
                  </div>
                  {selectedSkillsData.length > 0 ? (
                    <div className=" dark:divide-white/5 px-2 pb-2">
                      <AnimatePresence initial={false}>
                        {selectedSkillsData.map(item => (
                          <motion.div
                            layout
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.15 }}
                            key={item.id}
                            className="flex items-center justify-between p-2 rounded-lg group/item hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors overflow-hidden"
                          >
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                              <div className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 text-[#4080FF] bg-slate-200 dark:bg-[#26262A]">
                                {item.icon || <Layers size={12} />}
                              </div>
                              <div className="flex-1 min-w-0 pr-2">
                                <div className="text-[12px] text-slate-800 dark:text-gray-200 truncate font-medium">{item.name}</div>
                                {item.description && <div className="text-[10px] text-slate-500 dark:text-gray-500 truncate mt-0.5">{item.description}</div>}
                              </div>
                              </div>
                            <button
                              onClick={() => setSelectedSkillIds(prev => prev.filter(x => x !== item.id))}
                               title={t('agents.editor.create.capability.remove')}
                              className="text-slate-500 dark:text-gray-500 hover:text-red-400 opacity-0 group-hover/item:opacity-100 transition-opacity p-1 rounded hover:bg-slate-900/5 dark:hover:bg-white/5"
                            >
                              <X size={14} />
                            </button>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500 dark:text-gray-500 text-center py-3 px-4 mx-2 mb-3 bg-slate-50 dark:bg-[#151517] rounded-lg">
                      {t('agents.editor.create.skillsEmpty')}
                    </div>
                  )}
                </div>

                </div>
            </AccordionSection>

            {/* Advanced Settings */}
            <AccordionSection
              title={t('agents.editor.create.advancedSection')}
              icon={<span className="text-slate-500 dark:text-gray-400"><AlertCircle size={13} /></span>}
              defaultExpanded={false}
            >
              <div className="bg-transparent dark:divide-white/5">
                <div className="p-4 flex items-center justify-between hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors">
                  <div>
                    <div className="text-[13px] font-medium text-slate-800 dark:text-gray-200 mb-0.5">{t('agents.editor.create.jsonMode')}</div>
                    <div className="text-[11px] text-slate-500 dark:text-gray-500 max-w-[200px]">{t('agents.editor.create.jsonModeDesc')}</div>
                  </div>
                  <button
                    onClick={() => setJsonMode(!jsonMode)}
                    className={`w-9 h-5 rounded-full transition-colors relative shrink-0 ml-4 ${jsonMode ? 'bg-orange-500' : 'bg-slate-200 dark:bg-[#26262A]'}`}
                  >
                    <motion.div
                      layout
                      className="w-3.5 h-3.5 bg-white rounded-full absolute top-[2px] dark:bg-[#1B1B1E]"
                      initial={false}
                      animate={{ left: jsonMode ? '18px' : '3px' }}
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    />
                  </button>
                </div>
                </div>
            </AccordionSection>

            {/* Conversation Experience */}
            <AccordionSection
              title={t('agents.editor.create.conversationSection')}
              icon={<span className="text-pink-400"><MessageSquare size={13} /></span>}
              defaultExpanded={true}
            >
              <div className="p-4 space-y-4 bg-transparent">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-gray-400 mb-1.5">{t('agents.editor.create.welcomeLabel')}</label>
                  <textarea
                    value={welcomeMessage}
                    onChange={e => setWelcomeMessage(e.target.value)}
                    className="w-full bg-white dark:bg-[#1B1B1E] rounded-lg p-2.5 text-[12px] text-slate-700 dark:text-gray-300 outline-none resize-none h-20 transition-all custom-scrollbar"
                     placeholder={t('agents.editor.create.welcomePlaceholder')}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-gray-400 mb-1.5">{t('agents.editor.create.startersLabel')}</label>
                  <div className="space-y-1.5">
                    {suggestedPrompts.map((p, i) => (
                      <div key={i} className="flex gap-1.5">
                        <input
                          value={p}
                          onChange={e => {
                            const newP = [...suggestedPrompts];
                            newP[i] = e.target.value;
                            setSuggestedPrompts(newP);
                          }}
                          className="flex-1 bg-white dark:bg-[#1B1B1E] rounded-md px-2.5 py-1.5 text-[12px] text-slate-700 dark:text-gray-300 outline-none transition-all h-8"
                          placeholder={t('agents.editor.create.starterPlaceholder')}
                        />
                        <button
                          onClick={() => setSuggestedPrompts(prev => prev.filter((_, idx) => idx !== i))}
                          className="w-8 h-8 flex items-center justify-center text-slate-500 dark:text-gray-500 hover:text-red-400 transition-colors bg-white dark:bg-[#1B1B1E] rounded-md"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() => setSuggestedPrompts(prev => [...prev, ''])}
                      className="w-full py-1.5 rounded-md text-[11px] text-slate-500 dark:text-gray-500 hover:text-slate-700 dark:hover:text-gray-300 transition-all bg-white/70 dark:bg-[#1B1B1E]/50 hover:bg-white dark:hover:bg-[#1B1B1E]"
                    >
                      {t('agents.editor.create.addStarter')}
                    </button>
                  </div>
                  </div>
                  </div>
            </AccordionSection>

          </div>
          </div>

        {/* Column 3: Test Chat (Right - 2/5 = 40%) */}
        <div className="w-[40%] shrink-0 flex flex-col min-h-0 bg-white dark:bg-[#1B1B1E] relative">
          {/* Test Chat Header */}
          <div className="h-14 flex items-center justify-between px-5 shrink-0 bg-slate-50 dark:bg-[#202024]">
            <div className="flex items-center gap-3">
              <span className="text-[15px] font-medium text-slate-800 dark:text-gray-200 flex items-center gap-2"><PlayCircle size={16} className="text-green-500"/>{t('agents.editor.create.previewTitle')}</span>
              {isTyping && (
                <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#00b42a]/10 text-[#00b42a] text-[11px]">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00b42a] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#00b42a]"></span>
                  </span>
                  {t('agents.editor.create.thinking')}
                </span>
              )}
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-gray-400 cursor-pointer hover:text-slate-800 dark:hover:text-gray-200">
                <input type="checkbox" checked={debugMode} onChange={e => setDebugMode(e.target.checked)} className="accent-blue-500 w-3 h-3" />
                {t('agents.editor.create.showThinking')}
              </label>
              <div className="w-px h-3 bg-slate-900/10 dark:bg-white/10"></div>
              <button
                onClick={handleRestartTest}
                className="text-slate-500 dark:text-gray-400 hover:text-red-400 transition-colors flex items-center gap-1.5 text-xs font-medium"
                title={t('agents.editor.create.clearTooltip')}
              >
                <Trash2 size={14} />
                {t('agents.editor.create.clear')}
              </button>
            </div>
            </div>

          {/* Test Chat Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar bg-slate-50 dark:bg-[#1B1B1E]">
            {testMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-500 dark:text-gray-500 space-y-4">
                <Bot size={48} className="text-slate-400 dark:text-gray-600 opacity-50" />
                <p className="text-sm">{t('agents.editor.create.emptyChat')}</p>
              </div>
            ) : (
              <AnimatePresence initial={false}>
                {testMessages.map(msg => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex gap-3 group ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                  >
                    <Avatar
                      src={msg.role === 'user' ? DEFAULT_TEST_USER_AVATAR : resolveAgentDisplayAvatar()}
                      alt={msg.role}
                      className="w-9 h-9 rounded-lg shrink-0 mt-1 bg-slate-200 dark:bg-[#26262A]"
                    />
                    <div className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} max-w-[80%]`}>
                      <div className="flex items-center gap-2 mb-1.5 px-1">
                        <span className="text-[12px] font-medium text-slate-500 dark:text-gray-400">
                          {msg.role === 'user' ? t('agents.editor.create.userRole') : name}
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-gray-600">{msg.time}</span>
                      </div>

                      <div className="relative group/bubble">
                        <div className={`rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed whitespace-pre-wrap ${
                          msg.role === 'user'
                          ? 'bg-[#00b42a] text-white rounded-tr-sm'
                          : 'bg-slate-200 dark:bg-[#26262A] text-slate-800 dark:text-gray-200 rounded-tl-sm'
                        }`}>
                          {msg.content}
                        </div>

                        {/* Hover Actions */}
                        {msg.role === 'assistant' && (
                          <div className="absolute -right-10 top-2 opacity-0 group-hover/bubble:opacity-100 transition-opacity flex flex-col gap-1">
                            <button
                              onClick={() => handleCopy(msg.id, msg.content)}
                              className="p-1.5 rounded-md text-slate-500 dark:text-gray-400 hover:text-slate-800 dark:hover:text-gray-200 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors"
                              title={t('agents.editor.create.copy')}
                            >
                              {copiedId === msg.id ? <Check size={14} className="text-[#00b42a]" /> : <Copy size={14} />}
                            </button>
                          </div>
                        )}
                      </div>
                      </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            )}

            {/* Typing Indicator */}
            {isTyping && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex gap-3"
              >
                <Avatar
                  src={resolveAgentDisplayAvatar()}
                  alt="assistant"
                  className="w-9 h-9 rounded-lg shrink-0 mt-1 bg-slate-200 dark:bg-[#26262A]"
                />
                <div className="flex flex-col items-start">
                  <div className="flex items-center gap-2 mb-1.5 px-1">
                    <span className="text-[12px] font-medium text-slate-500 dark:text-gray-400">{name}</span>
                  </div>
                    <div className="bg-slate-200 dark:bg-[#26262A] rounded-2xl rounded-tl-sm px-4 py-3.5">
                    <div className="flex gap-1 items-center h-2">
                      <motion.div className="w-1.5 h-1.5 bg-gray-400 rounded-full" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0 }} />
                      <motion.div className="w-1.5 h-1.5 bg-gray-400 rounded-full" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }} />
                      <motion.div className="w-1.5 h-1.5 bg-gray-400 rounded-full" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }} />
                    </div>
                    </div>
                    </div>
              </motion.div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Test Chat Input */}
          <div className="bg-white dark:bg-[#1B1B1E]">
            {suggestedPrompts.length > 0 && testMessages.length <= 1 && (
              <div className="px-5 pb-2 pt-1 flex gap-2 flex-wrap min-h-[36px]">
                {suggestedPrompts.filter(p => p).map((p, i) => (
                  <button
                    key={i}
                    onClick={() => handleTestSend(p)}
                    className="px-3 py-1.5 rounded-full bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 text-xs transition-colors shrink-0 whitespace-nowrap"
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
            <LazyMessageInput
              onSend={handleTestSend}
              uploadResourceId={draftId ?? undefined}
              resolveUploadResourceId={async () => {
                const persisted = await ensurePersistedAgentForRuntime();
                if (!persisted.id) throw new Error('Persisted Agent id is required for uploads.');
                return persisted.id;
              }}
              isTyping={isTyping}
              onStop={() => setIsTyping(false)}
              placeholder={t('agents.editor.create.testPlaceholder')}
              defaultHeight={110}
              resizable={false}
            />
          </div>
          </div>

          </div>

      <EditBasicInfoModal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        initialName={name}
        initialDesc={desc}
        initialAvatar={avatar}
        initialAllowedRoleCodes={allowedRoleCodes}
        avatarService={avatarUploadImageService}
        avatarAppResourceId={() => draftId ?? undefined}
        onEnsureAvatarAnchor={async () => {
          const persisted = await ensurePersistedAgentForRuntime();
          return persisted.id ?? null;
        }}
        onSave={(newName, newDesc, newAvatar, nextAllowedRoleCodes) => {
           setAllowedRoleCodes(nextAllowedRoleCodes);
           setName(newName);
           setDesc(newDesc);
           if (newAvatar) {
             setAvatar(newAvatar);
             if (newAvatar.startsWith('drive://')) {
               // The drive uri is the durable identity; the short-lived
               // delivery URL stays display-only.
               void agentsDriveUploadService.resolvePreviewUrl(newAvatar)
                 .then((url) => setAvatarPreviewUrl(url))
                 .catch(() => setAvatarPreviewUrl(''));
             } else {
               setAvatarPreviewUrl('');
             }
             }
           setIsEditModalOpen(false);
           toast(t('agents.editor.create.basicInfoUpdated'), 'success');
        }}
      />
      <SelectVoiceModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        selectedVoices={selectedVoiceIds}
        isMulti={false}
        onSave={(ids, items) => {
          setSelectedVoiceIds(ids);
          setVoiceSnapshots((prev) => mergeCapabilitySnapshots(prev, ids, items));
          toast(t('agents.editor.create.voiceConfigured', { count: ids.length }), 'success');
        }}
      />
      <SelectKnowledgeModal
        isOpen={isKnowledgeModalOpen}
        onClose={() => setIsKnowledgeModalOpen(false)}
        selectedKbIds={selectedKnowledgeIds}
        onSave={(ids, items) => {
          setSelectedKnowledgeIds(ids);
          setKbSnapshots((prev) => mergeCapabilitySnapshots(prev, ids, items));
          toast(t('agents.editor.create.knowledgeMounted', { count: ids.length }), 'success');
        }}
      />
      <SelectToolsModal
        isOpen={isToolsModalOpen}
        onClose={() => setIsToolsModalOpen(false)}
        selectedToolIds={selectedToolIds}
        onSave={(ids, items) => {
          // Third-party MCP selections become mcp composition slots (the
          // runtime expands their bound servers per turn); engine tools stay
          // tool slots.
          const categoryById = new Map(items.map((item) => [item.id, item.category]));
          const mcpKeys = ids.filter((id) => categoryById.get(id) === 'mcp');
          const engineToolIds = ids.filter((id) => categoryById.get(id) !== 'mcp');
          setSelectedToolIds(engineToolIds);
          setSelectedMcpServerKeys(mcpKeys);
          setToolSnapshots((prev) => mergeCapabilitySnapshots(prev, ids, items));
          toast(
            t('agents.editor.create.toolsEnabled', {
              count: engineToolIds.length,
              mcp: mcpKeys.length,
            }),
            'success',
          );
        }}
      />
      <SelectSkillsModal
        isOpen={isSkillsModalOpen}
        onClose={() => setIsSkillsModalOpen(false)}
        selectedSkillIds={selectedSkillIds}
        onSave={(ids, items) => {
          setSelectedSkillIds(ids);
          setSkillSnapshots((prev) => mergeCapabilitySnapshots(prev, ids, items));
          toast(t('agents.editor.create.skillsInjected', { count: ids.length }), 'success');
        }}
      />
    </motion.div>
  );
};

/**
 * Canonical name for the single agent detail editor.
 *
 * `CreateAgentView` is kept as the legacy alias because hosts already import
 * it; both names render the same editor, used for creation and reconfiguration
 * of conversation agents.
 */
export const AgentEditorView = CreateAgentView;
export type AgentEditorViewProps = CreateAgentViewProps;
