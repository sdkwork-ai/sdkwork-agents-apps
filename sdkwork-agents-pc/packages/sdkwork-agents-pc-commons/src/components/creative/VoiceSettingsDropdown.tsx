import React, { useState } from 'react';
import { Mic, Search, Play, Pause, Check } from 'lucide-react';
import { cn } from '../MarkdownRenderer';
import { useAdaptiveDropdown } from '../../hooks/useAdaptiveDropdown';
import { translateAgentsPcCreativeText } from '../../i18n/registry';

export const VOICE_CATEGORIES = [
  { id: 'all', labelKey: 'agents.creative.voice.category.all' },
  { id: 'zh', labelKey: 'agents.creative.voice.category.zh' },
  { id: 'en', labelKey: 'agents.creative.voice.category.en' },
  { id: 'multi', labelKey: 'agents.creative.voice.category.multi' },
  { id: 'dialect', labelKey: 'agents.creative.voice.category.dialect' }
] as const;

/** One built-in fallback voice. Copy is resolved at render time, not at import. */
export interface CreativeVoiceOption {
  id: string;
  nameKey: string;
  category: string;
  tagKeys: readonly string[];
  premium: boolean;
  duration: string;
}

/**
 * Fallback voices for a speech model whose vendor voice list is unknown (the
 * catalog publishes dynamic voice bindings for ElevenLabs / Seed TTS). A model
 * with a known vendor voice list renders that list instead.
 */
export const VOICE_OPTIONS: readonly CreativeVoiceOption[] = [
  {
    id: 'zh_male_1',
    nameKey: 'agents.creative.voice.option.zh_male_1',
    category: 'zh',
    tagKeys: [
      'agents.creative.voice.tag.male',
      'agents.creative.voice.tag.energetic',
      'agents.creative.voice.tag.clear',
    ],
    premium: true,
    duration: '0:05'
  },
  {
    id: 'zh_female_1',
    nameKey: 'agents.creative.voice.option.zh_female_1',
    category: 'zh',
    tagKeys: [
      'agents.creative.voice.tag.female',
      'agents.creative.voice.tag.broadcast',
      'agents.creative.voice.tag.lyrical',
    ],
    premium: false,
    duration: '0:06'
  },
  {
    id: 'zh_female_2',
    nameKey: 'agents.creative.voice.option.zh_female_2',
    category: 'zh',
    tagKeys: [
      'agents.creative.voice.tag.female',
      'agents.creative.voice.tag.sweet',
      'agents.creative.voice.tag.anime',
    ],
    premium: true,
    duration: '0:04'
  },
  {
    id: 'zh_male_2',
    nameKey: 'agents.creative.voice.option.zh_male_2',
    category: 'zh',
    tagKeys: [
      'agents.creative.voice.tag.male',
      'agents.creative.voice.tag.calm',
      'agents.creative.voice.tag.narration',
    ],
    premium: false,
    duration: '0:07'
  },
  {
    id: 'en_male_1',
    nameKey: 'agents.creative.voice.option.en_male_1',
    category: 'en',
    tagKeys: [
      'agents.creative.voice.tag.male',
      'agents.creative.voice.tag.british',
      'agents.creative.voice.tag.magnetic',
    ],
    premium: true,
    duration: '0:05'
  },
  {
    id: 'en_female_1',
    nameKey: 'agents.creative.voice.option.en_female_1',
    category: 'en',
    tagKeys: [
      'agents.creative.voice.tag.female',
      'agents.creative.voice.tag.american',
      'agents.creative.voice.tag.news',
    ],
    premium: false,
    duration: '0:05'
  },
  {
    id: 'multi_1',
    nameKey: 'agents.creative.voice.option.multi_1',
    category: 'multi',
    tagKeys: [
      'agents.creative.voice.tag.multilingual',
      'agents.creative.voice.tag.documentary',
    ],
    premium: true,
    duration: '0:08'
  },
  {
    id: 'dialect_1',
    nameKey: 'agents.creative.voice.option.dialect_1',
    category: 'dialect',
    tagKeys: [
      'agents.creative.voice.tag.female',
      'agents.creative.voice.tag.sichuan',
      'agents.creative.voice.tag.lively',
    ],
    premium: false,
    duration: '0:06'
  },
];

/** Localized display name of a built-in fallback voice. */
export function resolveVoiceOptionName(id: string): string {
  const option = VOICE_OPTIONS.find((item) => item.id === id);
  return option ? translateAgentsPcCreativeText(option.nameKey) : '';
}

/** One vendor voice the selected speech model exposes. */
export interface VoiceSettingsVoiceOption {
  /** Vendor voice id submitted as `parameters.voice`. */
  id: string;
  label: string;
}

interface VoiceSettingsDropdownProps {
  selectedVoice: string;
  setSelectedVoice: (voice: string) => void;
  voiceSettingsPlacement: 'top' | 'bottom';
  dropdownRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  /** Vendor voices of the selected model; absent for unprofiled models. */
  voices?: readonly VoiceSettingsVoiceOption[];
}

export const VoiceSettingsDropdown: React.FC<VoiceSettingsDropdownProps> = ({
  selectedVoice,
  setSelectedVoice,
  voiceSettingsPlacement,
  dropdownRef,
  onClose,
  voices
}) => {
  const [activeVoiceCategory, setActiveVoiceCategory] = useState('all');
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const offersVendorVoices = voices !== undefined && voices.length > 0;
  const vendorVoices = offersVendorVoices ? [...(voices ?? [])] : [];

  const filteredOptions = VOICE_OPTIONS.filter(v => {
    const matchesCategory = activeVoiceCategory === 'all' || v.category === activeVoiceCategory;
    const matchesSearch = translateAgentsPcCreativeText(v.nameKey)
      .toLowerCase()
      .includes(searchQuery.toLowerCase()) ||
        v.tagKeys.some(tagKey => translateAgentsPcCreativeText(tagKey)
          .toLowerCase()
          .includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const { placement, maxHeight } = useAdaptiveDropdown(dropdownRef, voiceSettingsPlacement, 360);

  if (offersVendorVoices) {
    return (
      <div
        ref={dropdownRef}
        className={cn(
          "absolute left-0 sm:left-[80px] w-[calc(100vw-32px)] sm:w-[380px] max-w-[380px] bg-white rounded-2xl z-50 animate-in fade-in zoom-in-95 duration-100 flex flex-col overflow-y-auto custom-scrollbar dark:bg-[#202024]",
          placement === 'top' ? "bottom-full mb-2" : "top-full mt-2"
        )}
        style={{ maxHeight: maxHeight === null ? '360px' : `${maxHeight}px` }}
      >
        <div className="p-3 pb-2 shrink-0 flex items-center justify-between px-4">
          <span className="text-[14px] font-medium text-zinc-800 dark:text-zinc-200">{translateAgentsPcCreativeText('agents.creative.voice.choose')}</span>
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{translateAgentsPcCreativeText('agents.creative.voice.providedByModel')}</span>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
          {vendorVoices.map(voice => (
            <button
              key={voice.id}
              onClick={() => {
                setSelectedVoice(voice.id);
                onClose();
              }}
              className={cn(
                "w-full flex items-center justify-between gap-3 p-3 rounded-xl transition-colors text-left",
                selectedVoice === voice.id ? "bg-[#165DFF]/10" : "hover:bg-black/5 dark:hover:bg-[#26262A]"
              )}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 bg-black/5 text-zinc-500 dark:bg-[#26262A] dark:text-zinc-300">
                  <Mic size={16} />
                </div>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className={cn("text-[14px] font-medium truncate", selectedVoice === voice.id ? "text-[#4080FF]" : "text-zinc-800 dark:text-zinc-200")}>
                    {voice.label}
                  </span>
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono truncate">{voice.id}</span>
                </div>
              </div>
              {selectedVoice === voice.id && (
                <div className="bg-[#165DFF] rounded-full p-1 shrink-0">
                  <Check size={12} className="text-white stroke-[3]" />
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={dropdownRef}
      className={cn(
        "absolute left-0 sm:left-[80px] w-[calc(100vw-32px)] sm:w-[420px] max-w-[420px] bg-white rounded-2xl z-50 animate-in fade-in zoom-in-95 duration-100 flex flex-col overflow-y-auto custom-scrollbar dark:bg-[#202024]",
        placement === 'top' ? "bottom-full mb-2" : "top-full mt-2"
      )}
      style={{ maxHeight: maxHeight === null ? '450px' : `${maxHeight}px` }}
    >
      {/* Header & Categories */}
      <div className="p-3 pb-2 shrink-0">
        <div className="flex items-center justify-between mb-3 px-1">
          <span className="text-[14px] font-medium text-zinc-800 dark:text-zinc-200">{translateAgentsPcCreativeText('agents.creative.voice.choose')}</span>
            <button className="text-[12px] flex items-center gap-1 text-[#4080FF] hover:text-[#4080FF] transition-colors">
            <Mic size={12} /> {translateAgentsPcCreativeText('agents.creative.voice.mine')}
          </button>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1">
          {VOICE_CATEGORIES.map(category => (
            <button
              key={category.id}
              onClick={(e) => {
                e.stopPropagation();
                setActiveVoiceCategory(category.id);
              }}
              className={cn(
                "px-3 py-1.5 rounded-full text-[13px] whitespace-nowrap transition-colors",
                activeVoiceCategory === category.id
                ? "bg-[#165DFF]/10 text-[#4080FF]"
                : "bg-black/5 dark:bg-[#1B1B1E] text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-black/10 dark:hover:bg-[#26262A]"
              )}
            >
              {translateAgentsPcCreativeText(category.labelKey)}
            </button>
          ))}
        </div>
        </div>

      {/* Search Input */}
      <div className="px-3 py-2 shrink-0">
        <div className="relative flex items-center w-full">
          <Search size={14} className="absolute left-3 text-zinc-500 dark:text-[#B4B7BE]" />
          <input
            type="text"
            placeholder={translateAgentsPcCreativeText('agents.creative.voice.searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 bg-zinc-100 dark:bg-black/40 rounded-lg pl-8 pr-3 text-[13px] text-zinc-800 dark:text-zinc-200 outline-none transition-colors placeholder:text-zinc-600"
          />
        </div>
        </div>

      {/* Voice List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
        {filteredOptions.map(voice => (
          <div
            key={voice.id}
            className={cn(
              "group flex flex-col gap-2 p-3 rounded-xl transition-colors cursor-pointer relative overflow-hidden",
              selectedVoice === voice.id ? "bg-[#165DFF]/10" : "hover:bg-black/5 dark:hover:bg-[#26262A]"
            )}
            onClick={() => {
              setSelectedVoice(voice.id);
              onClose();
              setPlayingVoiceId(null);
            }}
          >
            <div className="flex justify-between items-start w-full relative z-10">
              <div className="flex items-center gap-3">
                <button
                  className={cn(
                    "w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all",
                    playingVoiceId === voice.id
                    ? "bg-[#165DFF] text-white"
                    : "bg-[#333] text-zinc-300 group-hover:bg-[#165DFF]/20 group-hover:text-[#4080FF]"
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPlayingVoiceId(playingVoiceId === voice.id ? null : voice.id);
                  }}
                >
                  {playingVoiceId === voice.id ? <Pause size={16} className="fill-current" /> : <Play size={16} className="fill-current ml-0.5" />}
                </button>
                <div className="flex flex-col gap-0.5">
                  <div className="flex items-center gap-2">
                    <span className={cn("text-[14px] font-medium", selectedVoice === voice.id ? "text-[#4080FF]" : "text-zinc-800 dark:text-zinc-200")}>
                      {translateAgentsPcCreativeText(voice.nameKey)}
                    </span>
                    {voice.premium && (
                      <span className="text-[10px] font-bold text-[#facc15] bg-[#facc15]/10 px-1.5 py-0.5 rounded uppercase tracking-wider">
                        Pro
                      </span>
                    )}
                  </div>
                  <div className="flex gap-1.5 flex-wrap items-center mt-1">
                    {voice.tagKeys.map(tagKey => (
                      <span key={tagKey} className="text-[11px] text-zinc-500 dark:text-[#B4B7BE]">
                        {translateAgentsPcCreativeText(tagKey)}
                      </span>
                    ))}
                  </div>
                  </div>
                  </div>
              <div className="flex flex-col items-end gap-2">
                {selectedVoice === voice.id && (
                  <div className="bg-[#165DFF] rounded-full p-1">
                     <Check size={12} className="text-white stroke-[3]" />
                  </div>
                )}
                <span className="text-[12px] font-mono text-zinc-600 dark:text-[#B4B7BE]">
                   {voice.duration}
                </span>
              </div>
              </div>
              </div>
        ))}

        {filteredOptions.length === 0 && (
          <div className="py-10 flex flex-col items-center justify-center text-zinc-500 gap-2 dark:text-[#B4B7BE]">
            <Mic size={24} className="opacity-50" />
            <span className="text-[13px]">{translateAgentsPcCreativeText('agents.creative.voice.empty')}</span>
          </div>
        )}
      </div>
      </div>
  );
};
