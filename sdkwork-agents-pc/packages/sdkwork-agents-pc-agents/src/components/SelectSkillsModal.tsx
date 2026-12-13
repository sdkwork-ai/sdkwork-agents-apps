import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Search, Check, Layers } from 'lucide-react';
import { cn } from '@sdkwork/agents-pc-commons';
import { loadSkillCatalogPageByCategory } from '../services/SkillPresetCatalogService';
import { t } from '../i18n';

export interface SkillItem {
  id: string;
  name: string;
  description: string;
  provider: string;
  icon: React.ReactNode;
  category: 'workflow' | 'preset';
}

export interface SelectSkillsModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedSkillIds: string[];
  onSave: (skillIds: string[], selectedItems: SkillItem[]) => void;
}

export const SelectSkillsModal: React.FC<SelectSkillsModalProps> = ({
  isOpen,
  onClose,
  selectedSkillIds,
  onSave,
}) => {
  const [activeTab, setActiveTab] = useState<'workflow' | 'preset'>('workflow');
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [currentSelection, setCurrentSelection] = useState<string[]>([]);
  const [selectionSnapshots, setSelectionSnapshots] = useState<Map<string, SkillItem>>(new Map());

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchQuery.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const loadSkills = useCallback(async (
    category: SkillItem['category'],
    nextPage = 1,
    append = false,
    q = '',
  ) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const catalog = await loadSkillCatalogPageByCategory(category, nextPage, undefined, q || undefined);
      setSkills((prev) => (append ? [...prev, ...catalog.items] : catalog.items));
      setPage(catalog.page);
      setHasMore(catalog.hasMore);
    } catch (loadError) {
      console.error('Failed to load skills catalog:', loadError);
      setError(
        loadError instanceof Error
          ? loadError.message
          : t('agents.editor.skills.loadFailed'),
      );
      if (!append) {
        setSkills([]);
        setHasMore(false);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setCurrentSelection(selectedSkillIds);
    setSearchQuery('');
    setDebouncedQuery('');
    setActiveTab('workflow');
  }, [isOpen, selectedSkillIds]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    void loadSkills(activeTab, 1, false, debouncedQuery);
  }, [activeTab, debouncedQuery, isOpen, loadSkills]);

  const handleSelect = (item: SkillItem) => {
    setSelectionSnapshots((prev) => {
      const next = new Map(prev);
      next.set(item.id, item);
      return next;
    });
    setCurrentSelection(prev =>
      prev.includes(item.id) ? prev.filter(v => v !== item.id) : [...prev, item.id]
    );
  };

  const visibleItems = skills.filter((item) => item.category === activeTab);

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
            <div className="flex items-center justify-between p-6 bg-slate-50 dark:bg-[#202024] shrink-0">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-gray-100 mb-1">{t('agents.editor.skills.title')}</h2>
                <p className="text-xs text-slate-500 dark:text-gray-400">{t('agents.editor.skills.subtitle')}</p>
              </div>
              <button
                onClick={onClose}
                className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex flex-1 min-h-0">
              <div className="w-[200px] bg-slate-100 dark:bg-[#151517] py-5 flex flex-col shrink-0">
                <div className="px-5 pb-5">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder={t('agents.editor.skills.searchPlaceholder')}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-[#202024] rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-800 dark:text-gray-200 outline-none transition-colors"
                    />
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-gray-500" size={16} />
                  </div>
                  </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar px-4 space-y-6">
                  <div>
                    <h3 className="text-[11px] font-semibold text-slate-500 dark:text-gray-500 uppercase tracking-wider mb-2 px-4">{t('agents.editor.skills.typeLabel')}</h3>
                    <div className="space-y-1.5">
                      {[
                        { id: 'workflow' as const, name: t('agents.editor.skills.tab.workflow') },
                        { id: 'preset' as const, name: t('agents.editor.skills.tab.preset') },
                      ].map(tab => (
                        <button
                          key={tab.id}
                          onClick={() => setActiveTab(tab.id)}
                          className={cn(
                            "w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-[14px] font-medium transition-all text-left group",
                            activeTab === tab.id
                            ? "bg-[#165DFF]/10 text-[#4080FF]"
                              : "text-slate-500 dark:text-gray-400 hover:bg-slate-900/5 dark:hover:bg-white/5 hover:text-slate-800 dark:hover:text-gray-200"
                          )}
                        >
                          {tab.name}
                        </button>
                      ))}
                    </div>
                    </div>
                    </div>
                    </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar p-8 bg-slate-50 dark:bg-[#1B1B1E]">
                {loading ? (
                  <div className="text-slate-500 dark:text-gray-500 text-sm text-center py-32 flex flex-col items-center justify-center gap-3">
                    <div className="w-6 h-6 border-2 border-[#165DFF] border-t-transparent rounded-full animate-spin" />
                    {t('agents.editor.skills.loading')}
                  </div>
                ) : error ? (
                  <div className="text-center py-32 flex flex-col items-center justify-center gap-4">
                    <p className="text-sm text-red-400 max-w-md">{error}</p>
                    <button
                      type="button"
                      onClick={() => void loadSkills(activeTab, 1, false, debouncedQuery)}
                      className="px-4 py-2 rounded-xl text-sm bg-slate-900/5 dark:bg-white/5 hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-800 dark:text-gray-200"
                    >
                      {t('agents.editor.skills.retry')}
                    </button>
                  </div>
                ) : visibleItems.length === 0 ? (
                  <div className="text-slate-500 dark:text-gray-500 text-sm text-center py-32 flex flex-col items-center justify-center">
                    <Layers size={32} className="mb-4 text-slate-400 dark:text-gray-600 opacity-50" />
                    {t('agents.editor.skills.empty')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pb-20">
                    {visibleItems.map(item => {
                      const isSelected = currentSelection.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          onClick={() => handleSelect(item)}
                          className={cn(
                            "relative group bg-slate-100 dark:bg-[#202024] rounded-xl p-5 cursor-pointer transition-all hover:-translate-y-1 flex flex-col",
                            isSelected
                            ? "bg-[#165DFF]/5"
                            : "hover:bg-slate-200 dark:hover:bg-[#26262A]"
                          )}
                        >
                          {isSelected && (
                            <div className="absolute top-4 right-4 text-[#165DFF]">
                              <Check size={18} strokeWidth={3} />
                            </div>
                          )}

                          <div className="flex items-center gap-3 mb-3">
                            <div className="w-10 h-10 rounded-lg bg-white dark:bg-[#1B1B1E] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                              {item.icon}
                            </div>
                            <div className="flex-1 min-w-0 pr-4">
                              <h3 className={cn("text-[15px] font-semibold truncate", isSelected ? "text-[#4080FF]" : "text-slate-900 dark:text-gray-100 group-hover:text-slate-900 dark:hover:text-white transition-colors")}>
                                {item.name}
                              </h3>
                                <span className="inline-block mt-1 text-[10px] px-2 py-0.5 rounded-full bg-slate-900/5 dark:bg-white/5 text-slate-500 dark:text-gray-400">
                                {item.provider}
                              </span>
                            </div>
                            </div>

                          <p className="text-[13px] text-slate-500 dark:text-gray-400 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
                {!loading && !error && hasMore && (
                  <div className="flex justify-center pb-6">
                    <button
                      type="button"
                      disabled={loadingMore}
                      onClick={() => void loadSkills(activeTab, page + 1, true, debouncedQuery)}
                      className="px-5 py-2.5 rounded-xl text-sm font-medium bg-slate-900/5 dark:bg-white/5 hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-700 dark:text-gray-300 transition-colors disabled:opacity-50"
                    >
                      {loadingMore ? t('agents.editor.skills.loadingMore') : t('agents.editor.skills.loadMore')}
                    </button>
                  </div>
                )}
              </div>
              </div>

                <div className="p-5 bg-slate-50 dark:bg-[#202024] flex items-center justify-between shrink-0">
              <div className="text-sm text-slate-500 dark:text-gray-400">
                {t('agents.editor.skills.selectedPrefix')}<span className="text-[#4080FF] font-semibold">{currentSelection.length}</span>{t('agents.editor.skills.selectedSuffix')}
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-gray-300 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors"
                >
                  {t('agents.editor.skills.cancel')}
                </button>
                <button
                  onClick={() => {
                    const selectedItems = currentSelection
                      .map((id) => selectionSnapshots.get(id))
                      .filter((item): item is SkillItem => Boolean(item));
                    onSave(currentSelection, selectedItems);
                    onClose();
                  }}
                  className="px-6 py-2.5 rounded-xl text-sm font-medium bg-[#0E42D2] hover:bg-[#165DFF] text-white transition-all"
                >
                  {t('agents.editor.skills.confirm')}
                </button>
              </div>
              </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
