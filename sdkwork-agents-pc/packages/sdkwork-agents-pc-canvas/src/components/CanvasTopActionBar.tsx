import React, { useState, useRef, useEffect } from 'react';
import {
  Grid,
  Camera,
  Library,
  HelpCircle as InfoIcon,
  Lock,
  Unlock,
  Settings2
} from 'lucide-react';
import { cn } from '@sdkwork/agents-pc-commons';
import { t } from '../i18n';

interface CanvasTopActionBarProps {
  snapToGrid: boolean;
  onToggleSnapToGrid: () => void;
  showSnapshots: boolean;
  onToggleSnapshots: (val: boolean) => void;
  showTemplates: boolean;
  onToggleTemplates: (val: boolean) => void;
  showHelp: boolean;
  onShowHelp: () => void;
  isReadOnly?: boolean;
  onToggleReadOnly?: () => void;
}

export const CanvasTopActionBar: React.FC<CanvasTopActionBarProps> = ({
  snapToGrid,
  onToggleSnapToGrid,
  showSnapshots,
  onToggleSnapshots,
  showTemplates,
  onToggleTemplates,
  showHelp,
  onShowHelp,
  isReadOnly = false,
  onToggleReadOnly
}) => {
  return (
    <div className="absolute top-6 right-6 z-30 no-export flex flex-col items-end group">
      {/* Trigger Icon */}
      <div className="w-10 h-10 bg-[#1e1e20]/90 backdrop-blur-md rounded-xl flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer transition-all">
        <Settings2 size={18} />
      </div>

      {/* Popover Panel (visible on group hover) */}
      <div className="flex flex-col items-end gap-2 mt-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 origin-top-right transform scale-95 group-hover:scale-100 absolute top-10 right-0 pt-2">
        {onToggleReadOnly && (
          <button
            onClick={onToggleReadOnly}
            className={cn(
              "h-9 px-3 bg-[#1e1e20]/90 backdrop-blur-md rounded-xl flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-all select-none animate-pulse-subtle whitespace-nowrap",
              isReadOnly
              ? "text-amber-400 bg-amber-500/5 hover:bg-amber-500/10"
              : "text-zinc-400 hover:text-white hover:bg-[#252528]"
            )}
            title={isReadOnly ? t('agents.canvas.topBar.unlockTitle') : t('agents.canvas.topBar.lockTitle')}
          >
            {isReadOnly ? (
              <Lock size={14} className="text-amber-400 animate-bounce-subtle" />
            ) : (
              <Unlock size={14} className="text-zinc-400" />
            )}
            <span>{isReadOnly ? t('agents.canvas.topBar.demoLocked') : t('agents.canvas.topBar.demoFree')}</span>
          </button>
        )}

        <button
          onClick={onToggleSnapToGrid}
          className={cn(
            "h-9 px-3 bg-[#1e1e20]/90 backdrop-blur-md rounded-xl flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-all select-none whitespace-nowrap",
            snapToGrid
            ? "text-[#4080FF] hover:bg-[#20282d]"
            : "text-zinc-400 hover:text-white hover:bg-[#252528]"
          )}
          title={snapToGrid ? t('agents.canvas.topBar.snapOnTitle') : t('agents.canvas.topBar.snapOffTitle')}
        >
          <Grid size={14} className={snapToGrid ? "text-[#4080FF]" : "text-zinc-400"} />
          <span>{snapToGrid ? t('agents.canvas.topBar.snapOn') : t('agents.canvas.topBar.snapOff')}</span>
        </button>

        <button
          onClick={() => {
            const nextVal = !showSnapshots;
            onToggleSnapshots(nextVal);
            if (nextVal) onToggleTemplates(false);
          }}
          className={cn(
            "h-9 px-3 bg-[#1e1e20]/90 backdrop-blur-md rounded-xl flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-all select-none whitespace-nowrap",
            showSnapshots
            ? "text-amber-400 hover:bg-[#2e2620]"
            : "text-zinc-400 hover:text-white hover:bg-[#252528]"
          )}
          title={showSnapshots ? t('agents.canvas.topBar.snapshotsHideTitle') : t('agents.canvas.topBar.snapshotsShowTitle')}
        >
          <Camera size={14} className={showSnapshots ? "text-amber-400" : "text-zinc-400"} />
          <span>{showSnapshots ? t('agents.canvas.topBar.snapshotsOn') : t('agents.canvas.topBar.snapshotsOff')}</span>
        </button>

        <button
          onClick={() => {
            const nextVal = !showTemplates;
            onToggleTemplates(nextVal);
            if (nextVal) onToggleSnapshots(false);
          }}
          className={cn(
            "h-9 px-3 bg-[#1e1e20]/90 backdrop-blur-md rounded-xl flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-all select-none whitespace-nowrap",
            showTemplates
            ? "text-[#4080FF] hover:bg-[#20282d]"
            : "text-zinc-400 hover:text-white hover:bg-[#252528]"
          )}
          title={showTemplates ? t('agents.canvas.topBar.templatesHideTitle') : t('agents.canvas.topBar.templatesShowTitle')}
        >
          <Library size={14} className={showTemplates ? "text-[#4080FF]" : "text-zinc-400"} />
          <span>{showTemplates ? t('agents.canvas.topBar.templatesOn') : t('agents.canvas.topBar.templatesOff')}</span>
        </button>

        {!showHelp && (
          <button
            onClick={onShowHelp}
            className="h-9 px-3 bg-[#1e1e20]/90 hover:text-white text-zinc-400 backdrop-blur-md rounded-xl flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
          >
            <InfoIcon size={14} className="text-[#4080FF]" />
            <span>{t('agents.canvas.toolbar.help')}</span>
          </button>
        )}
      </div>
      </div>
  );
};
