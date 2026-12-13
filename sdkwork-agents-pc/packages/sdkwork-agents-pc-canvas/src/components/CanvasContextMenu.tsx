import React from 'react';
import { Type, Image, Video, Trash2, Copy, ClipboardPaste, BoxSelect, Download, CopyPlus, StickyNote, FolderMinus } from 'lucide-react';
import { cn } from '@sdkwork/agents-pc-commons';
import { t } from '../i18n';

export interface CanvasContextMenuProps {
  x: number;
  y: number;
  target: 'canvas' | 'node' | 'group' | 'connection';
  onClose: () => void;
  onAction: (action: string) => void;
  hasClipboardContent?: boolean;
  hasMultipleSelection?: boolean;
  isInGroup?: boolean;
}

export const CanvasContextMenu: React.FC<CanvasContextMenuProps> = ({
  x, y, target, onClose, onAction, hasClipboardContent = false, hasMultipleSelection = false, isInGroup = false
}) => {
  // Prevent click from propagating to canvas
  const handleAction = (e: React.MouseEvent, action: string) => {
    e.stopPropagation();
    onAction(action);
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-40" onContextMenu={(e) => { e.preventDefault(); onClose(); }} onClick={onClose} />
      <div
        className="fixed z-50 bg-[#1e1e20] rounded-xl py-1.5 min-w-[170px] animate-in fade-in duration-100"
        style={{ left: x, top: y }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {target === 'canvas' && (
          <>
            <button onClick={(e) => handleAction(e, 'add-text')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <Type size={14} className="text-[#4080FF]" />
              {t('agents.canvas.contextMenu.addText')}
            </button>
            <button onClick={(e) => handleAction(e, 'add-image')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <Image size={14} className="text-yellow-400" />
              {t('agents.canvas.contextMenu.addImage')}
            </button>
            <button onClick={(e) => handleAction(e, 'add-video')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <Video size={14} className="text-indigo-400" />
              {t('agents.canvas.contextMenu.addVideo')}
            </button>
            <button onClick={(e) => handleAction(e, 'add-sticky')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <StickyNote size={14} className="text-amber-400" />
              {t('agents.canvas.contextMenu.addSticky')}
            </button>
            <div className="h-[1px] bg-white/5 my-1" />
            <button onClick={(e) => handleAction(e, 'paste')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <ClipboardPaste size={14} className="text-zinc-500" />
              {t('agents.canvas.contextMenu.paste')}
            </button>
            <div className="h-[1px] bg-white/5 my-1" />
            <button onClick={(e) => handleAction(e, 'select-all')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <BoxSelect size={14} className="text-zinc-500" />
              {t('agents.canvas.contextMenu.selectAll')}
            </button>
            <div className="h-[1px] bg-white/5 my-1" />
            <button onClick={(e) => handleAction(e, 'zoom-to-fit')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <BoxSelect size={14} className="text-zinc-500" />
              {t('agents.canvas.contextMenu.zoomToFit')}
            </button>
            <button onClick={(e) => handleAction(e, 'export')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <Download size={14} className="text-emerald-400" />
              {t('agents.canvas.contextMenu.export')}
            </button>
            <button onClick={(e) => handleAction(e, 'clear-workspace')} className="w-full text-left px-3 py-1.5 hover:bg-zinc-900 text-rose-400 hover:text-rose-300 text-xs flex items-center gap-2 transition-colors">
              <Trash2 size={14} className="text-rose-400" />
              {t('agents.canvas.contextMenu.clearCanvas')}
            </button>
          </>
        )}

        {target === 'node' && (
          <>
            {hasMultipleSelection && (
              <>
                <button onClick={(e) => handleAction(e, 'create-group')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
                  <BoxSelect size={14} className="text-[#4080FF]" />
                  {t('agents.canvas.contextMenu.group')}
                </button>
                <div className="h-[1px] bg-white/5 my-1" />
              </>
            )}
            {isInGroup && !hasMultipleSelection && (
              <>
                <button onClick={(e) => handleAction(e, 'remove-from-group')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
                  <FolderMinus size={14} className="text-orange-400" />
                  {t('agents.canvas.contextMenu.removeFromGroup')}
                </button>
                <div className="h-[1px] bg-white/5 my-1" />
              </>
            )}
            <button onClick={(e) => handleAction(e, 'copy')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <Copy size={14} className="text-zinc-400" />
              {t('agents.canvas.contextMenu.copy')}
            </button>
            <button onClick={(e) => handleAction(e, 'duplicate')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <CopyPlus size={14} className="text-[#4080FF]" />
              {t('agents.canvas.contextMenu.duplicate')}
            </button>
            <button
              disabled={!hasClipboardContent}
              onClick={(e) => hasClipboardContent && handleAction(e, 'paste')}
              className={cn(
                "w-full text-left px-3 py-1.5 text-xs flex items-center gap-2 transition-colors",
                hasClipboardContent
                  ? "hover:bg-white/5 text-zinc-300 hover:text-white cursor-pointer"
                  : "text-zinc-600 cursor-not-allowed opacity-50"
              )}
            >
              <ClipboardPaste size={14} className={hasClipboardContent ? "text-yellow-400" : "text-zinc-600"} />
              {t('agents.canvas.contextMenu.paste')}
            </button>
            <div className="h-[1px] bg-white/5 my-1" />
            <button onClick={(e) => handleAction(e, 'delete')} className="w-full text-left px-3 py-1.5 hover:bg-zinc-900 text-rose-400 hover:text-rose-300 text-xs flex items-center gap-2 transition-colors">
              <Trash2 size={14} className="text-rose-400" />
              {t('agents.canvas.contextMenu.delete')}
            </button>
          </>
        )}

        {target === 'group' && (
          <>
            <button onClick={(e) => handleAction(e, 'disband-group')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <BoxSelect size={14} className="text-zinc-500" />
              {t('agents.canvas.contextMenu.disbandGroup')}
            </button>
            <div className="h-[1px] bg-white/5 my-1" />
            <button onClick={(e) => handleAction(e, 'copy')} className="w-full text-left px-3 py-1.5 hover:bg-white/5 text-zinc-300 hover:text-white text-xs flex items-center gap-2 transition-colors">
              <Copy size={14} className="text-zinc-500" />
              {t('agents.canvas.contextMenu.copy')}
            </button>
            <div className="h-[1px] bg-white/5 my-1" />
            <button onClick={(e) => handleAction(e, 'delete')} className="w-full text-left px-3 py-1.5 hover:bg-zinc-900 text-rose-400 hover:text-rose-300 text-xs flex items-center gap-2 transition-colors">
              <Trash2 size={14} />
              {t('agents.canvas.contextMenu.delete')}
            </button>
          </>
        )}

        {target === 'connection' && (
          <>
            <button onClick={(e) => handleAction(e, 'delete-conn')} className="w-full text-left px-3 py-1.5 hover:bg-zinc-900 text-rose-400 hover:text-rose-300 text-xs flex items-center gap-2 transition-colors">
              <Trash2 size={14} />
              {t('agents.canvas.contextMenu.disconnect')}
            </button>
          </>
        )}
      </div>
    </>
  );
};
