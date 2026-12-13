import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Mic, Radio, Speaker, Headphones, User, Music, Search, Check, Play } from 'lucide-react';
import { cn } from '@sdkwork/agents-pc-commons';
import { voiceService, VoiceConfig } from '../services/VoiceService';
import { toast } from './Toast';
import { t } from '../i18n';

export interface SelectVoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedVoices: string[];
  onSave: (voiceIds: string[], selectedItems: VoiceConfig[]) => void;
  isMulti?: boolean;
}

export const SelectVoiceModal: React.FC<SelectVoiceModalProps> = ({
  isOpen,
  onClose,
  selectedVoices,
  onSave,
  isMulti = false,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [voices, setVoices] = useState<VoiceConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectionSnapshots, setSelectionSnapshots] = useState<Map<string, VoiceConfig>>(new Map());

  const [currentSelection, setCurrentSelection] = useState<string[]>([]);

  const loadVoices = useCallback(async (category: string, nextPage = 1, append = false) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    try {
      const catalog =
        category === 'custom'
          ? await voiceService.getMyVoices(nextPage)
          : await voiceService.getMarketVoices(nextPage);
      setVoices((prev) => (append ? [...prev, ...catalog.items] : catalog.items));
      setPage(catalog.page);
      setHasMore(catalog.hasMore);
    } catch (error) {
      console.error('Failed to load voices:', error);
      toast(
        error instanceof Error ? error.message : t('agents.editor.voice.loadFailed'),
        'error',
      );
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    let cancelled = false;
    setCurrentSelection(selectedVoices);
    setSearchQuery('');
    const category = activeCategory === 'all' ? 'market' : activeCategory;
    void (async () => {
      setLoading(true);
      try {
        const catalog =
          category === 'custom'
            ? await voiceService.getMyVoices(1)
            : await voiceService.getMarketVoices(1);
        if (cancelled) {
          return;
        }
        setVoices(catalog.items);
        setPage(catalog.page);
        setHasMore(catalog.hasMore);
      } catch (error) {
        if (cancelled) {
          return;
        }
        console.error('Failed to load voices:', error);
        toast(
          error instanceof Error ? error.message : t('agents.editor.voice.loadFailed'),
          'error',
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
        }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedVoices, activeCategory]);

  const getIcon = (iconName?: string) => {
    switch (iconName) {
      case 'Mic': return <Mic size={24} />;
      case 'Radio': return <Radio size={24} />;
      case 'Speaker': return <Speaker size={24} />;
      case 'Headphones': return <Headphones size={24} />;
      case 'User': return <User size={24} />;
      default: return <Music size={24} />;
    }
  };

  const categories = [
    { id: 'all', name: t('agents.editor.voice.category.all') },
    { id: 'market', name: t('agents.editor.voice.category.market') },
    { id: 'custom', name: t('agents.editor.voice.category.custom') },
  ];

  const handleSelect = (voice: VoiceConfig) => {
    setSelectionSnapshots((prev) => {
      const next = new Map(prev);
      next.set(voice.id, voice);
      return next;
    });
    if (isMulti) {
      setCurrentSelection(prev =>
        prev.includes(voice.id) ? prev.filter(v => v !== voice.id) : [...prev, voice.id]
      );
    } else {
      setCurrentSelection([voice.id]);
    }
  };

  const filteredVoices = voices.filter(v => {
    const matchesSearch = !searchQuery.trim() ||
      v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (v.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      activeCategory === 'all' || v.categoryId === activeCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1024px] h-[720px] bg-white dark:bg-[#1B1B1E] rounded-2xl flex flex-col z-[101] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 bg-slate-50 dark:bg-[#202024] shrink-0">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-gray-100 mb-1">{t('agents.editor.voice.title')}</h2>
                <p className="text-xs text-slate-500 dark:text-gray-400">{t('agents.editor.voice.subtitle')}</p>
              </div>
              <button
                onClick={onClose}
                className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex flex-1 min-h-0">
              {/* Sidebar */}
              <div className="w-[200px] bg-slate-100 dark:bg-[#151517] py-5 flex flex-col shrink-0">
                <div className="px-5 pb-5">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder={t('agents.editor.voice.searchPlaceholder')}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-[#202024] rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-800 dark:text-gray-200 outline-none transition-colors"
                    />
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-gray-500" size={16} />
                  </div>
                  </div>
                <div className="px-4 space-y-1.5">
                  {categories.map(cat => (
                    <button
                      key={cat.id}
                      onClick={() => setActiveCategory(cat.id)}
                      className={cn(
                        "w-full flex items-center px-4 py-3 rounded-xl text-[14px] font-medium transition-all text-left",
                        activeCategory === cat.id
                        ? "bg-purple-600 box-border text-white"
                        : "text-slate-500 dark:text-gray-400 hover:bg-slate-900/5 dark:hover:bg-white/5 hover:text-slate-800 dark:hover:text-gray-200"
                      )}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
                </div>

              {/* Grid Content */}
              <div className="flex-1 overflow-y-auto custom-scrollbar p-8 bg-slate-50 dark:bg-[#1B1B1E]">
                {loading ? (
                  <div className="text-slate-500 dark:text-gray-500 text-sm text-center py-20 flex flex-col items-center justify-center gap-3">
                    <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
                    {t('agents.editor.voice.loading')}
                  </div>
                ) : filteredVoices.length === 0 ? (
                  <div className="text-slate-500 dark:text-gray-500 text-sm text-center py-32 flex flex-col items-center justify-center">
                    <Music size={32} className="mb-4 text-slate-400 dark:text-gray-600 opacity-50" />
                    {t('agents.editor.voice.empty')}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-5 pb-20">
                    {filteredVoices.map(voice => {
                      const isSelected = currentSelection.includes(voice.id);
                      return (
                        <div
                          key={voice.id}
                          onClick={() => handleSelect(voice)}
                          className={cn(
                            "relative group bg-slate-100 dark:bg-[#202024] rounded-xl p-4 cursor-pointer transition-all hover:-translate-y-1",
                            isSelected
                            ? ""
                            : "hover:bg-slate-200 dark:hover:bg-[#26262A]"
                          )}
                        >
                          {isSelected && (
                            <div className="absolute -top-2 -right-2 w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center text-white z-10">
                              <Check size={12} strokeWidth={3} />
                            </div>
                          )}

                          <div className="flex items-start gap-4">
                            <div className={cn("w-12 h-12 rounded-xl flex flex-shrink-0 items-center justify-center text-white", voice.color || 'bg-purple-500')}>
                              {getIcon(voice.iconName)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-1">
                                <h3 className={cn("font-medium truncate", isSelected ? "text-purple-400" : "text-slate-900 dark:text-gray-100 group-hover:text-slate-900 dark:group-hover:text-white transition-colors")}>
                                  {voice.name}
                                </h3>
                              </div>
                              <p className="text-[12px] text-slate-500 dark:text-gray-400 line-clamp-2 leading-relaxed">
                                {voice.description}
                              </p>
                            </div>
                            </div>

                              <div className="mt-4 pt-3 flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-gray-500">
                              <User size={12} />
                              <span>{voice.author || t('agents.editor.voice.me')}</span>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (voice.audioPreview) {
                                  void new Audio(voice.audioPreview).play().catch(() => {
                                    toast(t('agents.editor.voice.previewFailed'), 'error');
                                  });
                                  return;
                                }
                                toast(t('agents.editor.voice.previewUnavailable'), 'info');
                              }}
                              className="w-7 h-7 rounded-full bg-slate-50 dark:bg-[#151517] flex items-center justify-center text-slate-500 dark:text-gray-400 hover:text-white hover:bg-purple-500 transition-all opacity-0 group-hover:opacity-100"
                            >
                              <Play size={10} fill="currentColor" className="ml-0.5" />
                            </button>
                          </div>
                          </div>
                      );
                    })}
                  </div>
                )}
                {!loading && hasMore && (
                  <div className="flex justify-center pb-8">
                    <button
                      type="button"
                      onClick={() =>
                        void loadVoices(
                          activeCategory === 'all' ? 'market' : activeCategory,
                          page + 1,
                          true,
                        )
                      }
                      disabled={loadingMore}
                      className="px-4 py-2 rounded-lg text-sm bg-slate-900/5 dark:bg-white/5 hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-700 dark:text-gray-300 disabled:opacity-50"
                    >
                      {loadingMore ? t('agents.editor.voice.loadingMore') : t('agents.editor.voice.loadMore')}
                    </button>
                  </div>
                )}
              </div>
              </div>

            {/* Footer */}
            <div className="p-4 bg-slate-50 dark:bg-[#202024] flex items-center justify-between shrink-0">
              <div className="text-sm text-slate-500 dark:text-gray-400">
                {t('agents.editor.voice.selectedPrefix')}<span className="text-purple-400 font-semibold">{currentSelection.length}</span>{t('agents.editor.voice.selectedSuffix')}
                {isMulti && <span className="ml-2 text-xs text-slate-500 dark:text-gray-500">{t('agents.editor.voice.multiSelectHint')}</span>}
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={onClose}
                  className="px-5 py-2 rounded-lg text-sm font-medium text-slate-700 dark:text-gray-300 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors"
                >
                  {t('agents.editor.voice.cancel')}
                </button>
                <button
                  onClick={() => {
                    const selectedItems = currentSelection
                      .map((id) => selectionSnapshots.get(id))
                      .filter((item): item is VoiceConfig => Boolean(item));
                    onSave(currentSelection, selectedItems);
                    onClose();
                  }}
                  className="px-6 py-2 rounded-lg text-sm font-medium bg-purple-600 hover:bg-purple-500 text-white transition-all"
                >
                  {t('agents.editor.voice.confirm')}
                </button>
              </div>
              </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
