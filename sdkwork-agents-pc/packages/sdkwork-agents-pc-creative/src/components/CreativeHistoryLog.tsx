import React, { useState } from 'react';
import {
  Play,
  CornerDownLeft,
  Trash2,
  Search,
  History,
  Info
} from 'lucide-react';
import {
  CREATIVE_CREATION_TYPES,
  type CreativeCreationTypeDefinition,
} from '@sdkwork/agents-pc-core/sdk/creationTypes';
import { cn } from '@sdkwork/agents-pc-commons';
import { creativeModeLabel, resolveCreativeMode } from '../presentation';
import { translateCreativeText } from '../i18n';

export interface PromptHistoryItem {
  id: string;
  prompt: string;
  mode: string; // agent, image, video, music, voice, digital_human, action
  timestamp: number;
  settings?: {
    model?: string;
    ratio?: string;
    resolution?: string;
    duration?: number;
    videoMode?: string;
    count?: number;
    style?: string;
    [key: string]: any;
  };
}

interface CreativeHistoryLogProps {
  historyLogs: PromptHistoryItem[];
  onReRun: (item: PromptHistoryItem) => void;
  onLoadConfig: (item: PromptHistoryItem) => void;
  onDeleteLog: (id: string) => void;
  onClearLogs: () => void;
}

/**
 * Accent colors per creation type. Labels and icons come from the shared
 * taxonomy (`creationTypes`), so the history panel and the transcript chip can
 * never disagree about what a mode is called.
 */
const MODE_ACCENTS: Record<string, { color: string; bg: string }> = {
  agent: { color: 'text-[#4080FF]', bg: 'bg-[#165DFF]/10' },
  image: { color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  video: { color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
  music: { color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
  voice: { color: 'text-fuchsia-400', bg: 'bg-fuchsia-500/10' },
  sfx: { color: 'text-teal-400', bg: 'bg-teal-500/10' },
  digital_human: { color: 'text-sky-400', bg: 'bg-sky-500/10' },
  action: { color: 'text-orange-400', bg: 'bg-orange-500/10' },
};

interface ModeMeta {
  icon: CreativeCreationTypeDefinition['icon'];
  color: string;
  bg: string;
}

const MODE_META: Record<string, ModeMeta> = Object.fromEntries(
  CREATIVE_CREATION_TYPES.map((type) => [
    type.id,
    {
      icon: type.icon,
      ...(MODE_ACCENTS[type.id] ?? { color: 'text-zinc-500 dark:text-[#B4B7BE]', bg: 'bg-zinc-500/10' }),
    },
  ]),
);

/** Short filter-tab label key of each creation family. */
const MODE_TAB_KEYS: Record<string, string> = {
  image: 'agents.creative.history.modeTab.image',
  video: 'agents.creative.history.modeTab.video',
  music: 'agents.creative.history.modeTab.music',
  voice: 'agents.creative.history.modeTab.voice',
  sfx: 'agents.creative.history.modeTab.sfx',
  digital_human: 'agents.creative.history.modeTab.digital_human',
  action: 'agents.creative.history.modeTab.action',
  agent: 'agents.creative.history.modeTab.agent',
};

function historyModeTabLabel(mode: string): string {
  const key = MODE_TAB_KEYS[mode];
  return key ? translateCreativeText(key) : creativeModeLabel(mode);
}

export const CreativeHistoryLog: React.FC<CreativeHistoryLogProps> = ({
  historyLogs,
  onReRun,
  onLoadConfig,
  onDeleteLog,
  onClearLogs
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<string>('all');

  const filteredLogs = historyLogs.filter(log => {
    const matchesSearch = log.prompt.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = activeFilter === 'all' || log.mode === activeFilter;
    return matchesSearch && matchesType;
  });

  const getFormatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return `${date.getMonth() + 1}-${date.getDate()} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Search Bar */}
      <div className="px-3 pt-2 pb-1.5 shrink-0">
        <div className="relative flex items-center bg-zinc-100 rounded-xl px-2.5 py-1.5 focus-within:bg-white transition-all dark:bg-[#26262A] dark:focus-within:bg-[#202024]">
          <Search size={14} className="text-zinc-400 shrink-0 dark:text-zinc-500" />
          <input
            type="text"
            placeholder={translateCreativeText('agents.creative.history.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent outline-none ring-0 text-xs text-zinc-800 placeholder-zinc-400 focus:outline-none focus:ring-0 ml-1.5 dark:text-zinc-200 dark:placeholder-zinc-500"
          />
        </div>
        </div>

      {/* Filter Tabs Scrollable Row */}
      <div className="px-3 py-1 flex gap-1 overflow-x-auto shrink-0 custom-scrollbar-hide select-none whitespace-nowrap">
        <button
          onClick={() => setActiveFilter('all')}
          className={cn(
            "px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer",
            activeFilter === 'all'
            ? "bg-[#165DFF]/10 text-[#0E42D2] dark:text-[#4080FF]"
                : "text-zinc-500 hover:text-zinc-800 bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-200 dark:bg-[#26262A]"
            )}
          >
            {translateCreativeText('agents.creative.history.all')}
          </button>
            {Object.entries(MODE_META).map(([key, meta]) => (
          <button
            key={key}
            onClick={() => setActiveFilter(key)}
            className={cn(
              "px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all cursor-pointer flex items-center gap-1",
              activeFilter === key
              ? "bg-[#165DFF]/10 text-[#0E42D2] dark:text-[#4080FF]"
              : "text-zinc-500 hover:text-zinc-800 bg-zinc-100 dark:text-zinc-400 dark:hover:text-zinc-200 dark:bg-[#26262A]"
        )}
              >
                <meta.icon size={10} className={meta.color} />
                <span>{historyModeTabLabel(key)}</span>
                  </button>
                ))}
                </div>

                  {/* Header Panel Actions */}
                  <div className="px-3 py-2 flex items-center justify-between text-[11px] font-semibold text-zinc-400 uppercase tracking-wider select-none shrink-0 mb-1 dark:text-zinc-500">
                    <span>{translateCreativeText('agents.creative.history.count', { count: filteredLogs.length })}</span>
                      {historyLogs.length > 0 && (
                        <button
                          onClick={() => {
                            onClearLogs();
                          }}
                          className="text-rose-400/80 hover:text-rose-400 transition-colors lowercase font-normal cursor-pointer text-[10px]"
                        >
                          {translateCreativeText('agents.creative.history.clear')}
                        </button>
        )}
      </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto px-3 py-1 space-y-2.5 custom-scrollbar">
          {filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 px-4 text-center text-zinc-400 dark:text-zinc-500">
              <History size={24} className="text-zinc-300 mb-2 dark:text-zinc-600" />
              <p className="text-[12px]">{translateCreativeText('agents.creative.history.emptyTitle')}</p>
                <p className="text-[10px] text-zinc-400 mt-1 dark:text-zinc-600">{translateCreativeText('agents.creative.history.emptyHint')}</p>
      </div>
    ) : (
      filteredLogs.map((log) => {
        const meta = MODE_META[resolveCreativeMode(log.mode)] ?? {
          icon: CREATIVE_CREATION_TYPES[0].icon,
          color: 'text-zinc-500 dark:text-[#B4B7BE]',
          bg: 'bg-zinc-100 dark:text-zinc-400 dark:bg-[#26262A]',
        };
        const IconComp = meta.icon;

        return (
          <div
            key={log.id}
            className="group relative flex flex-col p-3 rounded-xl bg-zinc-50 hover:bg-zinc-100 transition-all dark:bg-[#202024] dark:hover:bg-[#26262A]"
          >
            {/* Mode and Time Header */}
            <div className="flex items-center justify-between mb-1.5">
              <div className={cn("flex items-center gap-1.5 px-2 py-0.5 rounded text-[9px] font-semibold tracking-wider", meta.bg)}>
                <IconComp size={10} className={meta.color} />
                <span className="text-zinc-600 uppercase dark:text-zinc-300">{creativeModeLabel(resolveCreativeMode(log.mode))}</span>
      </div>
        <span className="text-[10px] text-zinc-400 font-mono dark:text-zinc-600">{getFormatTime(log.timestamp)}</span>
      </div>

        {/* Prompt Text */}
        <div className="text-xs text-zinc-700 font-medium break-all line-clamp-3 leading-relaxed mb-2 dark:text-zinc-300" title={log.prompt}>
          {log.prompt}
      </div>

        {/* Associated Output Parameters */}
        {log.settings && Object.keys(log.settings).length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {log.settings.model && (
              <span className="px-1.5 py-0.5 rounded bg-zinc-100 text-[9px] text-zinc-500 font-mono dark:bg-[#26262A] dark:text-zinc-400">
                {log.settings.model}
              </span>
            )}
            {log.settings.ratio && (
              <span className="px-1.5 py-0.5 rounded bg-zinc-100 text-[9px] text-zinc-500 font-mono dark:bg-[#26262A] dark:text-zinc-400">
                {translateCreativeText('agents.creative.history.ratio', { value: log.settings.ratio })}
              </span>
            )}
            {log.settings.style && (
              <span className="px-1.5 py-0.5 rounded bg-zinc-100 text-[9px] text-zinc-500 font-mono dark:bg-[#26262A] dark:text-zinc-400">
                {translateCreativeText('agents.creative.history.style', { value: log.settings.style })}
              </span>
            )}
            {log.settings.duration && (
              <span className="px-1.5 py-0.5 rounded bg-zinc-100 text-[9px] text-zinc-500 font-mono dark:bg-[#26262A] dark:text-zinc-400">
                {translateCreativeText('agents.creative.history.duration', { value: log.settings.duration })}
              </span>
            )}
            {log.settings.count && (
              <span className="px-1.5 py-0.5 rounded bg-zinc-100 text-[9px] text-zinc-500 font-mono dark:bg-[#26262A] dark:text-zinc-400">
                {translateCreativeText('agents.creative.history.countField', { value: log.settings.count })}
              </span>
            )}
            {log.settings.videoMode && (
              <span className="px-1.5 py-0.5 rounded bg-zinc-100 text-[9px] text-zinc-500 font-mono dark:bg-[#26262A] dark:text-zinc-400">
                {translateCreativeText('agents.creative.history.videoMode', { value: log.settings.videoMode })}
              </span>
            )}
      </div>
    )}

    {/* Hover Control Overlay */}
    <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 backdrop-blur-md p-1 rounded-lg dark:bg-[#151517]/90">
      <button
        onClick={() => onLoadConfig(log)}
        title={translateCreativeText('agents.creative.history.loadConfig')}
        className="p-1 rounded hover:bg-white/10 text-[#4080FF] hover:text-[#4080FF] transition-all cursor-pointer"
      >
        <CornerDownLeft size={13} />
      </button>
        <button
          onClick={() => onReRun(log)}
          title={translateCreativeText('agents.creative.history.rerun')}
          className="p-1 rounded hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 transition-all cursor-pointer"
        >
          <Play size={13} fill="currentColor" />
        </button>
          <button
            onClick={() => onDeleteLog(log.id)}
            title={translateCreativeText('agents.creative.history.delete')}
            className="p-1 rounded hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 transition-all cursor-pointer"
          >
            <Trash2 size={13} />
          </button>
      </div>
      </div>
  );
})
)}
</div>
</div>
  );
};
