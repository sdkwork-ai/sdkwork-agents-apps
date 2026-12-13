import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Search, Check, Database, FileText, Clock } from 'lucide-react';
import { cn } from '@sdkwork/agents-pc-commons';
import { knowledgeSelectionService, type KnowledgeBase } from '../services/KnowledgeSelectionService';
import { t } from '../i18n';

export interface SelectKnowledgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedKbIds: string[];
  onSave: (kbIds: string[], selectedItems: KnowledgeBase[]) => void;
}

export const SelectKnowledgeModal: React.FC<SelectKnowledgeModalProps> = ({
  isOpen,
  onClose,
  selectedKbIds,
  onSave,
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'personal' | 'team'>('all');
  const [kbs, setKbs] = useState<KnowledgeBase[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentSelection, setCurrentSelection] = useState<string[]>([]);

  const loadKbs = useCallback(async (cursor?: string, append = false) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const page = await knowledgeSelectionService.getBasesPage(cursor);
      setKbs((prev) => (append ? [...prev, ...page.items] : page.items));
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (loadError) {
      console.error('Failed to load knowledge bases:', loadError);
      setError(
        loadError instanceof Error
          ? loadError.message
          : t('agents.editor.knowledge.loadFailed'),
      );
      if (!append) {
        setKbs([]);
        setHasMore(false);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      setCurrentSelection(selectedKbIds);
      setSearchQuery('');
      setActiveTab('all');
      void loadKbs(undefined, false);
    }
  }, [isOpen, selectedKbIds, loadKbs]);

  const handleSelect = (id: string) => {
    setCurrentSelection(prev =>
      prev.includes(id) ? prev.filter(v => v !== id) : [...prev, id]
    );
  };

  const filteredKbs = kbs.filter(kb => {
    const matchesSearch = !searchQuery.trim() ||
      kb.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (kb.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = activeTab === 'all' || kb.type === activeTab;
    return matchesSearch && matchesTab;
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
                <h2 className="text-xl font-bold text-slate-900 dark:text-gray-100 mb-1">{t('agents.editor.knowledge.title')}</h2>
                <p className="text-xs text-slate-500 dark:text-gray-400">{t('agents.editor.knowledge.subtitle')}</p>
              </div>
              <button
                onClick={onClose}
                className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-500 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex flex-1 min-h-0">
              {/* Sidebar: Tabs */}
              <div className="w-[180px] bg-slate-100 dark:bg-[#151517] py-5 flex flex-col shrink-0">
                <div className="px-4 space-y-1.5 flex-1">
                  {[
                    { id: 'all', name: t('agents.editor.knowledge.tab.all') },
                    { id: 'personal', name: t('agents.editor.knowledge.tab.personal') },
                    { id: 'team', name: t('agents.editor.knowledge.tab.team') },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className={cn(
                        "w-full flex items-center px-4 py-3 rounded-xl text-[14px] font-medium transition-all text-left",
                        activeTab === tab.id
                        ? "bg-blue-600/10 text-blue-400"
                        : "text-slate-500 dark:text-gray-400 hover:bg-slate-900/5 dark:hover:bg-white/5 hover:text-slate-800 dark:hover:text-gray-200"
                      )}
                    >
                      {tab.name}
                    </button>
                  ))}
                </div>
                </div>

              {/* Object List */}
              <div className="flex-1 flex flex-col bg-slate-50 dark:bg-[#1B1B1E] min-w-0">
                <div className="p-6 pb-4 shrink-0 flex items-center justify-between">
                  <div className="relative w-72">
                    <input
                      type="text"
                      placeholder={t('agents.editor.knowledge.searchPlaceholder')}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-[#202024] rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-800 dark:text-gray-200 outline-none transition-colors"
                    />
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-gray-500" size={16} />
                  </div>
                  <div className="text-[13px] text-slate-500 dark:text-gray-500 font-medium">
                    {t('agents.editor.knowledge.totalPrefix')}{filteredKbs.length}{t('agents.editor.knowledge.totalSuffix')}
                  </div>
                  </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                  {loading ? (
                    <div className="text-slate-500 dark:text-gray-500 text-sm text-center py-20 flex flex-col items-center justify-center gap-3">
                      <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                      {t('agents.editor.knowledge.loading')}
                    </div>
                  ) : error ? (
                    <div className="text-slate-500 dark:text-gray-400 text-sm text-center py-20 flex flex-col items-center justify-center gap-4">
                      <p>{error}</p>
                      <button
                        type="button"
                        onClick={() => void loadKbs(undefined, false)}
                        className="px-4 py-2 rounded-lg bg-blue-600/20 text-blue-400 hover:bg-blue-600/30 transition-colors"
                      >
                        {t('agents.editor.knowledge.retry')}
                      </button>
                    </div>
                  ) : filteredKbs.length === 0 ? (
                    <div className="text-slate-500 dark:text-gray-500 text-sm text-center py-32 flex flex-col items-center justify-center">
                      <Database size={32} className="mb-4 text-slate-400 dark:text-gray-600 opacity-50" />
                      {t('agents.editor.knowledge.empty')}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pb-20">
                      {filteredKbs.map(kb => {
                        const isSelected = currentSelection.includes(kb.id);
                        return (
                          <div
                            key={kb.id}
                            onClick={() => handleSelect(kb.id)}
                            className={cn(
                              "relative group bg-slate-100 dark:bg-[#202024] rounded-xl p-5 cursor-pointer transition-all hover:-translate-y-1 flex flex-col h-full",
                              isSelected
                              ? "bg-blue-500/5"
                              : "hover:bg-slate-200 dark:hover:bg-[#26262A]"
                            )}
                          >
                            {isSelected && (
                              <div className="absolute top-4 right-4 text-blue-500">
                                <Check size={18} strokeWidth={3} />
                              </div>
                            )}

                            <div className="flex items-start gap-4 mb-4">
                              <div className="w-12 h-12 rounded-xl bg-slate-200 dark:bg-[#26262A] flex items-center justify-center text-2xl shrink-0 group-hover:scale-105 transition-transform">
                                {kb.logo}
                              </div>
                              <div className="flex-1 min-w-0 pr-6">
                                <h3 className={cn("text-base font-semibold mb-1 truncate", isSelected ? "text-blue-400" : "text-slate-900 dark:text-gray-100 group-hover:text-slate-900 dark:hover:text-white transition-colors")}>
                                  {kb.name}
                                </h3>
                                <div className="text-xs text-slate-500 dark:text-gray-500 flex items-center gap-1.5 flex-wrap">
                                  <span className={cn("px-1.5 py-0.5 rounded uppercase tracking-wider text-[10px]", kb.type === 'team' ? 'bg-[#00b42a]/10 text-[#00b42a]' : 'bg-purple-500/10 text-purple-400')}>
                                    {kb.type}
                                  </span>
                                </div>
                                </div>
                                </div>

                            <p className="text-[13px] text-slate-500 dark:text-gray-400 leading-relaxed mb-4 flex-1 line-clamp-2">
                              {kb.description || t('agents.editor.knowledge.noDescription')}
                            </p>

                              <div className="mt-auto pt-3 flex items-center justify-between text-xs text-slate-500 dark:text-gray-500">
                              <div className="flex items-center gap-1.5">
                                <FileText size={14} /> {kb.count}{t('agents.editor.knowledge.documentCountSuffix')}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Clock size={14} /> {kb.updatedAt ? new Date(kb.updatedAt).toLocaleDateString() : '-'}
                              </div>
                              </div>
                              </div>
                        );
                      })}
                    </div>
                  )}
                  {!loading && hasMore && (
                    <div className="flex justify-center pb-6">
                      <button
                        type="button"
                        disabled={loadingMore}
                        onClick={() => void loadKbs(nextCursor, true)}
                        className="px-5 py-2.5 rounded-xl text-sm font-medium bg-slate-900/5 dark:bg-white/5 hover:bg-slate-900/10 dark:hover:bg-white/10 text-slate-700 dark:text-gray-300 transition-colors disabled:opacity-50"
                      >
                        {loadingMore ? t('agents.editor.knowledge.loadingMore') : t('agents.editor.knowledge.loadMore')}
                      </button>
                    </div>
                  )}
                </div>
                </div>
                </div>

            {/* Footer */}
            <div className="p-5 bg-slate-50 dark:bg-[#202024] flex items-center justify-between shrink-0">
              <div className="text-sm text-slate-500 dark:text-gray-400">
                {t('agents.editor.knowledge.selectedPrefix')}<span className="text-blue-400 font-semibold">{currentSelection.length}</span>{t('agents.editor.knowledge.selectedSuffix')}
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-gray-300 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors"
                >
                  {t('agents.editor.knowledge.cancel')}
                </button>
                <button
                  onClick={() => {
                    const selectedItems = kbs.filter((kb) => currentSelection.includes(kb.id));
                    onSave(currentSelection, selectedItems);
                    onClose();
                  }}
                  className="px-6 py-2.5 rounded-xl text-sm font-medium bg-blue-600 hover:bg-blue-500 text-white transition-all font-semibold"
                >
                  {t('agents.editor.knowledge.confirm')}
                </button>
              </div>
              </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
