import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, List as ListIcon, LayoutGrid, FileText, Image as ImageIcon, Presentation, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn, getAgentsPcI18nLocale } from '@sdkwork/agents-pc-commons';
import {
  chatFileLibraryService,
  type ChatLibraryFile,
} from '../services/chatFileLibraryService';

const PAGE_SIZE = 100;
const MAX_PAGES = 10;

type FileKind = 'image' | 'ppt' | 'md' | 'other';

const getFileKind = (file: ChatLibraryFile): FileKind => {
  if (file.mimeType?.startsWith('image/')) return 'image';
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (extension === 'ppt' || extension === 'pptx') return 'ppt';
  if (extension === 'md' || extension === 'markdown') return 'md';
  return 'other';
};

const formatDate = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat(getAgentsPcI18nLocale(), {
    month: 'short',
    day: 'numeric',
  }).format(date);
};

const formatSize = (bytes?: string): string => {
  if (!bytes) return '-';
  const value = Number(bytes);
  if (!Number.isFinite(value) || value <= 0) return '-';
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(2)} MB`;
  return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

export const FileLibraryView = () => {
  const { t } = useTranslation('chat');
  const [activeTab, setActiveTab] = useState<'all' | 'image' | 'file'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [files, setFiles] = useState<ChatLibraryFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const collected: ChatLibraryFile[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const result = await chatFileLibraryService.listFiles(PAGE_SIZE, cursor);
        collected.push(...result.items);
        if (!result.nextCursor) break;
        cursor = result.nextCursor;
      }
      setFiles(collected);
    } catch (cause) {
      console.error('Failed to load chat file library', cause);
      setError(t('fileLibraryView.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  const handleOpenFile = useCallback(async (file: ChatLibraryFile) => {
    // Open the tab synchronously inside the user gesture so popup blockers
    // don't discard it, then navigate once the short-lived download URL is
    // resolved.
    const popup = window.open('', '_blank');
    setOpeningId(file.id);
    try {
      const url = await chatFileLibraryService.resolvePreviewUrl(file.id);
      if (!popup) {
        // Popup blocked: fall back to a synthetic anchor click.
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        return;
      }
      popup.opener = null;
      popup.location.href = url;
    } catch (cause) {
      popup?.close();
      console.error('Failed to resolve file preview url', cause);
    } finally {
      setOpeningId(null);
    }
  }, []);

  const getFileIcon = (kind: FileKind) => {
    switch (kind) {
      case 'image':
        return (
          <div className="w-7 h-7 rounded bg-blue-500/20 flex items-center justify-center shrink-0">
            <ImageIcon size={14} className="text-[var(--ag-color-primary,#165DFF)]" />
          </div>
        );
      case 'ppt':
        return (
          <div className="w-7 h-7 rounded bg-red-500/20 flex items-center justify-center shrink-0">
            <Presentation size={14} className="text-red-400" />
          </div>
        );
      case 'md':
        return (
          <div className="w-7 h-7 rounded bg-blue-500/20 flex items-center justify-center shrink-0">
            <FileText size={14} className="text-[var(--ag-color-primary,#165DFF)]" />
          </div>
        );
      default:
        return (
          <div className="w-7 h-7 rounded bg-[var(--ag-color-surface-muted,#EAF1FB)] flex items-center justify-center shrink-0">
            <FileText size={14} className="text-[var(--ag-color-text-secondary,#5B6B88)]" />
          </div>
        );
    }
  };

  const filteredFiles = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return files.filter((file) => {
      if (query && !file.name.toLowerCase().includes(query)) return false;
      const kind = getFileKind(file);
      if (activeTab === 'image') return kind === 'image';
      if (activeTab === 'file') return kind !== 'image';
      return true;
    });
  }, [files, searchQuery, activeTab]);

  return (
    <div className="flex flex-col h-full w-full bg-[var(--ag-color-background,#F4F7FC)] text-[var(--ag-color-text-primary,#0A1B3D)] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-10 pt-10 pb-6 shrink-0">
        <h1 className="text-3xl font-bold text-[var(--ag-color-text-primary,#0A1B3D)]">{t('fileLibraryView.title')}</h1>
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search size={16} className="text-[var(--ag-color-text-secondary,#5B6B88)]" />
            </div>
            <input
              type="text"
              placeholder={t('fileLibraryView.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-[var(--ag-color-surface,#FFFFFF)] rounded-full pl-9 pr-4 py-1.5 text-[14px] text-[var(--ag-color-text-primary,#0A1B3D)] placeholder:text-[var(--ag-color-text-tertiary,#8A97AD)] focus:outline-none transition-colors w-[240px]"
            />
          </div>
          <button
            onClick={() => void loadFiles()}
            disabled={loading}
            className="flex items-center gap-2 bg-[var(--ag-color-surface-muted,#EAF1FB)] text-[var(--ag-color-text-primary,#0A1B3D)] hover:bg-[var(--ag-color-surface-muted,#EAF1FB)] rounded-full px-3 py-1.5 text-[14px] font-medium transition-colors disabled:opacity-50"
            title={t('fileLibraryView.refresh')}
          >
            <RefreshCw size={14} className={cn(loading && 'animate-spin')} />
            {t('fileLibraryView.refresh')}
          </button>
        </div>
        </div>

      {/* Tabs & Controls */}
      <div className="flex items-center justify-between px-10 pb-4 shrink-0">
        <div className="flex items-center gap-2">
          {([
            { key: 'all', label: t('fileLibraryView.tabAll') },
            { key: 'image', label: t('fileLibraryView.tabImages') },
            { key: 'file', label: t('fileLibraryView.tabFiles') },
          ] as const).map(({ key: tabKey, label }) => {
            return (
              <button
                key={tabKey}
                onClick={() => setActiveTab(tabKey)}
                className={cn(
                  "px-4 py-1.5 rounded-full text-[14px] font-medium transition-colors",
                  activeTab === tabKey
                  ? "bg-[var(--ag-color-surface-strong,#DCE8F9)] text-[var(--ag-color-text-primary,#0A1B3D)]"
                  : "text-[var(--ag-color-text-secondary,#5B6B88)] hover:text-[var(--ag-color-text-primary,#0A1B3D)]"
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4">
          <button
            aria-label={t('fileLibraryView.viewDense')}
            className="text-[var(--ag-color-text-secondary,#5B6B88)] hover:text-[var(--ag-color-text-primary,#0A1B3D)] transition-colors"
            title={t('fileLibraryView.viewDense')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18M6 12h12M10 18h4" />
            </svg>
          </button>
            <div className="w-[1px] h-4 bg-[var(--ag-color-surface-strong,#DCE8F9)]" />
            <button
              aria-label={t('fileLibraryView.viewGrid')}
              className="text-[var(--ag-color-text-secondary,#5B6B88)] hover:text-[var(--ag-color-text-primary,#0A1B3D)] transition-colors"
              title={t('fileLibraryView.viewGrid')}
            >
            <LayoutGrid size={18} />
          </button>
            <button
              aria-label={t('fileLibraryView.viewList')}
              className="w-8 h-8 rounded-full bg-[var(--ag-color-surface-strong,#DCE8F9)] flex items-center justify-center text-[var(--ag-color-text-primary,#0A1B3D)] transition-colors"
              title={t('fileLibraryView.viewList')}
            >
            <ListIcon size={18} />
          </button>
        </div>
        </div>

      {/* Table Header */}
      <div className="flex items-center px-10 py-3 text-[13px] text-[var(--ag-color-text-secondary,#5B6B88)] font-medium shrink-0">
        <div className="flex-1 pr-4">{t('fileLibraryView.columnName')}</div>
        <div className="w-[180px] shrink-0">{t('fileLibraryView.columnModified')} &darr;</div>
        <div className="w-[120px] shrink-0">{t('fileLibraryView.columnSize')}</div>
      </div>

      {/* File List */}
      <div className="flex-1 overflow-y-auto px-10 py-2 custom-scrollbar">
        {loading ? (
          <div className="py-20 text-center text-[var(--ag-color-text-tertiary,#8A97AD)] text-[14px]">{t('fileLibraryView.loading')}</div>
        ) : error ? (
          <div className="py-20 text-center">
            <div className="text-[var(--ag-color-text-tertiary,#8A97AD)] text-[14px] mb-4">{error}</div>
            <button
              onClick={() => void loadFiles()}
              className="bg-[var(--ag-color-surface-strong,#DCE8F9)] hover:bg-[var(--ag-color-surface-strong,#DCE8F9)] text-[var(--ag-color-text-primary,#0A1B3D)] rounded-full px-5 py-1.5 text-[14px] font-medium transition-colors"
            >
              {t('fileLibraryView.retry')}
            </button>
          </div>
        ) : (
          <div className="flex flex-col space-y-1 pb-10">
            {filteredFiles.map((file) => (
              <div
                key={file.id}
                onClick={() => void handleOpenFile(file)}
                className="flex items-center py-4 hover:bg-[var(--ag-color-surface-muted,#EAF1FB)] transition-colors cursor-pointer group"
              >
                <div className="flex-1 flex items-center gap-3 min-w-0 pr-4">
                  {getFileIcon(getFileKind(file))}
                  <span className="text-[14px] text-[var(--ag-color-text-primary,#0A1B3D)] truncate font-medium group-hover:text-[var(--ag-color-primary,#165DFF)] transition-colors">
                    {file.name}
                  </span>
                </div>
                  <div className="w-[180px] shrink-0 text-[14px] text-[var(--ag-color-text-secondary,#5B6B88)]">
                  {formatDate(file.updatedAt)}
                </div>
                  <div className="w-[120px] shrink-0 text-[14px] text-[var(--ag-color-text-secondary,#5B6B88)]">
                  {openingId === file.id ? t('fileLibraryView.opening') : formatSize(file.sizeBytes)}
                </div>
                </div>
            ))}
            {filteredFiles.length === 0 && (
              <div className="py-20 text-center text-[var(--ag-color-text-tertiary,#8A97AD)] text-[14px]">
                {t('fileLibraryView.empty')}
              </div>
            )}
          </div>
        )}
      </div>
      </div>
  );
};
