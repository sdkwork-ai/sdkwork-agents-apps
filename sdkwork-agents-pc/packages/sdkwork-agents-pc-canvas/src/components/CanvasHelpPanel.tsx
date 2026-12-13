import React, { useState } from 'react';
import { Layers, Keyboard, BookOpen } from 'lucide-react';
import { t } from '../i18n';

interface CanvasHelpPanelProps {
  showHelp: boolean;
  setShowHelp: (show: boolean) => void;
}

export const CanvasHelpPanel: React.FC<CanvasHelpPanelProps> = ({ showHelp, setShowHelp }) => {
  const [activeTab, setActiveTab] = useState<'guide' | 'shortcuts'>('guide');

  if (!showHelp) return null;

  return (
    <div className="absolute top-6 left-6 w-80 bg-[#141416]/95 backdrop-blur-md p-5 rounded-2xl z-40 select-none animate-in slide-in-from-left duration-200">
      <div className="flex items-center justify-between pb-3 mb-4">
        <div className="flex items-center gap-2">
          <span className="p-1 rounded bg-[#165DFF]/10 text-[#4080FF]">
            <Layers size={14} />
          </span>
          <span className="text-[13px] font-extrabold text-zinc-100 tracking-wide">{t('agents.canvas.help.title')}</span>
        </div>
        <button
          onClick={() => setShowHelp(false)}
          className="text-xs text-zinc-500 hover:text-zinc-300 bg-white/5 hover:bg-white/10 px-2 py-1 rounded cursor-pointer transition-colors"
        >
          {t('agents.canvas.help.collapse')}
        </button>
      </div>

      {/* Tabs */}
      <div className="flex bg-black/30 p-1 rounded-xl mb-4">
        <button
          onClick={() => setActiveTab('guide')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
            activeTab === 'guide'
            ? 'bg-zinc-800 text-[#4080FF]'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <BookOpen size={13} />
          <span>{t('agents.canvas.help.tab.guide')}</span>
        </button>
        <button
          onClick={() => setActiveTab('shortcuts')}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
            activeTab === 'shortcuts'
            ? 'bg-zinc-800 text-[#4080FF]'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Keyboard size={13} />
          <span>{t('agents.canvas.help.tab.shortcuts')}</span>
        </button>
      </div>

      {activeTab === 'guide' ? (
        <div className="space-y-4 text-[12px] leading-relaxed text-zinc-400 animate-in fade-in duration-150">
          <p className="text-zinc-500 text-[11px]">
            {t('agents.canvas.help.intro')}
          </p>

          <div className="space-y-3 pt-1">
            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 rounded bg-[#165DFF]/10 flex items-center justify-center shrink-0 text-[#4080FF] font-bold text-[11px]">1</div>
              <div>
                <h4 className="font-bold text-zinc-200">{t('agents.canvas.help.guide1.title')}</h4>
                <p className="text-zinc-500 text-[11px] mt-0.5">{t('agents.canvas.help.guide1.description')}</p>
              </div>
              </div>

            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 rounded bg-yellow-500/10 flex items-center justify-center shrink-0 text-yellow-400 font-bold text-[11px]">2</div>
              <div>
                <h4 className="font-bold text-zinc-200">{t('agents.canvas.help.guide2.title')}</h4>
                <p className="text-zinc-500 text-[11px] mt-0.5">{t('agents.canvas.help.guide2.description')}</p>
              </div>
              </div>

            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 rounded bg-emerald-500/10 flex items-center justify-center shrink-0 text-emerald-400 font-bold text-[11px]">3</div>
              <div>
                <h4 className="font-bold text-zinc-200">{t('agents.canvas.help.guide3.title')}</h4>
                <p className="text-zinc-500 text-[11px] mt-0.5">{t('agents.canvas.help.guide3.description')}</p>
              </div>
              </div>
              </div>
              </div>
      ) : (
        <div className="space-y-4 text-[11px] text-zinc-400 max-h-[360px] overflow-y-auto pr-1 scrollbar-thin animate-in fade-in duration-150">
          <div className="space-y-2.5">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold pb-1">{t('agents.canvas.help.section.basic')}</div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.undo')}</span>
                <kbd className="px-1.5 py-0.5 font-mono font-bold bg-zinc-800 rounded text-zinc-300">Ctrl + Z</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.redo')}</span>
                <kbd className="px-1.5 py-0.5 font-mono font-bold bg-zinc-800 rounded text-zinc-300">Ctrl + Y</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.deleteSelected')}</span>
                <kbd className="px-1.5 py-0.5 font-mono font-bold bg-zinc-800 rounded text-zinc-300">Delete</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.resetSelection')}</span>
                <kbd className="px-1.5 py-0.5 font-mono font-bold bg-zinc-800 rounded text-zinc-300">Esc</kbd>
            </div>
            </div>

          <div className="space-y-2.5 pt-1">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold pb-1">{t('agents.canvas.help.section.cardEdit')}</div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.multiSelect')}</span>
              <span className="text-zinc-500 text-[10px]">{t('agents.canvas.help.shiftClick')}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.copyCard')}</span>
                <kbd className="px-1.5 py-0.5 font-mono font-bold bg-zinc-800 rounded text-zinc-300">Ctrl + C</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.pasteCard')}</span>
                <kbd className="px-1.5 py-0.5 font-mono font-bold bg-zinc-800 rounded text-zinc-300">Ctrl + V</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.cloneCard')}</span>
                <kbd className="px-1.5 py-0.5 font-mono font-bold bg-zinc-800 rounded text-zinc-300">Ctrl + D</kbd>
            </div>
            </div>

          <div className="space-y-2.5 pt-1">
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold pb-1">{t('agents.canvas.help.section.view')}</div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.panCanvas')}</span>
              <div className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 font-mono font-bold bg-zinc-800 rounded text-zinc-300">Space</kbd>
                <span className="text-zinc-500">+ {t('agents.canvas.help.drag')}</span>
              </div>
              </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.zoomCanvas')}</span>
              <span className="text-zinc-500 text-[10px]">{t('agents.canvas.help.wheel')}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.deleteConnection')}</span>
              <span className="text-zinc-500 text-[10px]">{t('agents.canvas.help.doubleClickConnection')}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.selectMode')}</span>
                <kbd className="px-1.5 py-0.5 font-mono font-bold bg-zinc-800 rounded text-zinc-300">V</kbd>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-300">{t('agents.canvas.help.handMode')}</span>
                <kbd className="px-1.5 py-0.5 font-mono font-bold bg-zinc-800 rounded text-zinc-300">H</kbd>
            </div>
            </div>
            </div>
      )}
    </div>
  );
};
