import React, { useState, useRef, useEffect } from 'react';
import {
  MousePointer2,
  Hand,
  Type,
  Image,
  Video,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Trash2,
  HelpCircle,
  LayoutGrid,
  Undo2,
  Redo2,
  Share2,
  FileJson,
  FileImage,
  FileText,
  Upload,
  StickyNote,
  Grid,
  GitFork,
  ArrowLeftRight
} from 'lucide-react';
import { CanvasTool } from '../types';
import { cn } from '@sdkwork/agents-pc-commons';
import { t } from '../i18n';

interface ToolbarProps {
  activeTool: CanvasTool;
  setActiveTool: (tool: CanvasTool) => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onAutoLayout: (mode: 'hierarchy' | 'grid') => void;
  onClearCanvas: () => void;
  onAddNode: (type: 'text' | 'image-gen' | 'video-gen' | 'sticky') => void;
  setShowHelp: (show: boolean) => void;
  showHelp: boolean;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onExportJSON: () => void;
  onExportPNG: () => void;
  onExportPDF: () => void;
  onImportJSON: (file: File) => void;
  showGrid?: boolean;
  onToggleGrid?: () => void;
  isReadOnly?: boolean;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  activeTool,
  setActiveTool,
  zoom,
  onZoomIn,
  onZoomOut,
  onResetView,
  onAutoLayout,
  onClearCanvas,
  onAddNode,
  setShowHelp,
  showHelp,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onExportJSON,
  onExportPNG,
  onExportPDF,
  onImportJSON,
  showGrid = true,
  onToggleGrid,
  isReadOnly = false
}) => {
  const [position, setPosition] = useState<'left' | 'right'>(() => {
    const saved = localStorage.getItem('canvas-toolbar-position');
    return (saved === 'left' || saved === 'right') ? saved : 'right';
  });

  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isLayoutOpen, setIsLayoutOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const layoutDropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsExportOpen(false);
      }
      if (layoutDropdownRef.current && !layoutDropdownRef.current.contains(e.target as Node)) {
        setIsLayoutOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onImportJSON(e.target.files[0]);
      setIsExportOpen(false);
    }
  };

  const togglePosition = () => {
    const nextPos = position === 'left' ? 'right' : 'left';
    setPosition(nextPos);
    localStorage.setItem('canvas-toolbar-position', nextPos);
  };

  // Helper for dynamic tooltip classes based on position
  const getTooltipClass = () => {
    return cn(
      "absolute top-1/2 -translate-y-1/2 bg-[#121214] text-[10px] text-zinc-300 px-2 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none z-55",
      position === 'left' ? "left-full ml-3" : "right-full mr-3"
    );
  };

  // Helper for dynamic dropdown layouts
  const getDropdownClass = () => {
    return cn(
      "absolute w-52 bg-[#161618]/95 backdrop-blur-xl rounded-2xl p-1.5 flex flex-col gap-1 z-55 animate-in fade-in duration-150",
      position === 'left'
        ? "left-full ml-3 top-[-10px] origin-left slide-in-from-left-2"
        : "right-full mr-3 top-[-10px] origin-right slide-in-from-right-2"
    );
  };

  return (
    <div
      className={cn(
        "absolute top-1/2 -translate-y-1/2 flex flex-col items-center gap-3 bg-[#1e1e20]/90 backdrop-blur-md p-2 rounded-2xl z-50 select-none transition-all duration-300",
        position === 'left' ? "left-6" : "right-6"
      )}
    >
      {/* 1. Position Control */}
      <button
        onClick={togglePosition}
        type="button"
        className="w-9 h-9 rounded-xl bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer transition-all relative group"
      >
        <ArrowLeftRight size={15} />
        <div className={getTooltipClass()}>
          {position === 'left'
            ? t('agents.canvas.toolbar.switchToRight')
            : t('agents.canvas.toolbar.switchToLeft')}
        </div>
      </button>

      <div className="h-[1px] w-6 bg-white/10"></div>

      {/* 2. Interaction Mode */}
      <div className="flex flex-col items-center gap-1 bg-[#151516] p-1 rounded-xl w-full">
        <button
          onClick={() => setActiveTool('select')}
          type="button"
          className={cn(
            "w-9 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer relative group",
            activeTool === 'select' ? "bg-[#165DFF] text-white" : "text-zinc-400 hover:text-white hover:bg-white/5"
          )}
        >
          <MousePointer2 size={16} fill={activeTool === 'select' ? "currentColor" : "none"} />
          <div className={getTooltipClass()}>
            {t('agents.canvas.toolbar.selectTool')}
          </div>
        </button>
        <button
          onClick={() => setActiveTool('hand')}
          type="button"
          className={cn(
            "w-9 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer relative group",
            activeTool === 'hand' ? "bg-[#165DFF] text-white" : "text-zinc-400 hover:text-white hover:bg-white/5"
          )}
        >
          <Hand size={16} fill={activeTool === 'hand' ? "currentColor" : "none"} />
          <div className={getTooltipClass()}>
            {t('agents.canvas.toolbar.handTool')}
          </div>
        </button>
      </div>

      <div className="h-[1px] w-6 bg-white/10"></div>

      {/* 3. Creation Tools */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          onClick={() => onAddNode('text')}
          type="button"
          className="w-9 h-9 rounded-xl text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 flex items-center justify-center cursor-pointer transition-all relative group"
        >
          <Type size={16} className="text-[#4080FF]" />
          <div className={getTooltipClass()}>
            {t('agents.canvas.toolbar.addText')}
          </div>
        </button>

        <button
          onClick={() => onAddNode('image-gen')}
          type="button"
          className="w-9 h-9 rounded-xl text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 flex items-center justify-center cursor-pointer transition-all relative group"
        >
          <Image size={16} className="text-yellow-400" />
          <div className={getTooltipClass()}>
            {t('agents.canvas.toolbar.addImage')}
          </div>
        </button>

        <button
          onClick={() => onAddNode('video-gen')}
          type="button"
          className="w-9 h-9 rounded-xl text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 flex items-center justify-center cursor-pointer transition-all relative group"
        >
          <Video size={16} className="text-indigo-400" />
          <div className={getTooltipClass()}>
            {t('agents.canvas.toolbar.addVideo')}
          </div>
        </button>

        <button
          onClick={() => onAddNode('sticky')}
          type="button"
          className="w-9 h-9 rounded-xl text-zinc-400 hover:text-white bg-white/5 hover:bg-white/10 flex items-center justify-center cursor-pointer transition-all relative group"
        >
          <StickyNote size={16} className="text-amber-400" />
          <div className={getTooltipClass()}>
            {t('agents.canvas.toolbar.addSticky')}
          </div>
        </button>
      </div>

      <div className="h-[1px] w-6 bg-white/10"></div>

      {/* 4. History Tools */}
      <div className="flex flex-col items-center gap-1 bg-[#151516] p-1 rounded-xl w-full">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          type="button"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer relative group"
        >
          <Undo2 size={14} />
          <div className={getTooltipClass()}>
            {t('agents.canvas.toolbar.undo')}
          </div>
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          type="button"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer relative group"
        >
          <Redo2 size={14} />
          <div className={getTooltipClass()}>
            {t('agents.canvas.toolbar.redo')}
          </div>
        </button>
      </div>

      <div className="h-[1px] w-6 bg-white/10"></div>

      {/* 5. Utility Actions */}
      <div className="flex flex-col items-center gap-1.5">
        {/* Auto Layout Dropdown */}
        <div className="relative" ref={layoutDropdownRef}>
          <button
            onClick={() => setIsLayoutOpen(!isLayoutOpen)}
            type="button"
            className={cn(
              "w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-all relative group",
              isLayoutOpen
              ? "bg-[#165DFF]/10 text-[#4080FF]"
              : "bg-white/5 text-zinc-400 hover:text-white"
            )}
          >
            <LayoutGrid size={15} />
            {!isLayoutOpen && (
              <div className={getTooltipClass()}>
                {t('agents.canvas.toolbar.autoLayout')}
              </div>
            )}
          </button>

          {isLayoutOpen && (
            <div className={getDropdownClass()}>
              <div className="px-3 py-2 text-[10px] font-bold text-zinc-500 uppercase tracking-wider select-none mb-1">
                {t('agents.canvas.toolbar.layoutMenuTitle')}
              </div>

              {/* Hierarchical Layout */}
              <button
                onClick={() => {
                  onAutoLayout('hierarchy');
                  setIsLayoutOpen(false);
                }}
                type="button"
                className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-all cursor-pointer text-left font-medium"
              >
                <GitFork size={14} className="text-[#4080FF] font-normal shrink-0 rotate-90" />
                <div className="flex flex-col min-w-0">
                  <span className="truncate">{t('agents.canvas.toolbar.treeLayout')}</span>
                  <span className="text-[9px] text-zinc-500 font-normal truncate">{t('agents.canvas.toolbar.treeLayoutDesc')}</span>
                </div>
              </button>

              {/* Grid Layout */}
              <button
                onClick={() => {
                  onAutoLayout('grid');
                  setIsLayoutOpen(false);
                }}
                type="button"
                className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-all cursor-pointer text-left font-medium"
              >
                <LayoutGrid size={14} className="text-amber-400 font-normal shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="truncate">{t('agents.canvas.toolbar.gridLayout')}</span>
                  <span className="text-[9px] text-zinc-500 font-normal truncate">{t('agents.canvas.toolbar.gridLayoutDesc')}</span>
                </div>
              </button>
            </div>
          )}
        </div>

        <button
          onClick={onToggleGrid}
          type="button"
          className={cn(
            "w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-all relative group",
            showGrid
            ? "bg-[#165DFF]/5 text-[#4080FF] hover:text-[#4080FF]"
            : "bg-white/5 text-zinc-400 hover:text-white"
          )}
        >
          <Grid size={15} />
          <div className={getTooltipClass()}>
            {showGrid ? t('agents.canvas.toolbar.hideGrid') : t('agents.canvas.toolbar.showGrid')}
          </div>
        </button>

        {/* Export / Import Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setIsExportOpen(!isExportOpen)}
            type="button"
            className={cn(
              "w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-all relative group",
              isExportOpen
              ? "bg-[#165DFF]/10 text-[#4080FF]"
              : "bg-white/5 text-zinc-400 hover:text-white"
            )}
          >
            <Share2 size={15} />
            {!isExportOpen && (
              <div className={getTooltipClass()}>
                {t('agents.canvas.toolbar.importExport')}
              </div>
            )}
          </button>

          {isExportOpen && (
            <div className={getDropdownClass()}>
              <div className="px-3 py-2 text-[10px] font-bold text-zinc-500 uppercase tracking-wider select-none mb-1">
                {t('agents.canvas.toolbar.shareMenuTitle')}
              </div>

              {/* Export as JSON */}
              <button
                onClick={() => {
                  onExportJSON();
                  setIsExportOpen(false);
                }}
                type="button"
                className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-all cursor-pointer text-left font-medium"
              >
                <FileJson size={14} className="text-[#4080FF] font-normal shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="truncate">{t('agents.canvas.toolbar.exportJson')}</span>
                  <span className="text-[9px] text-zinc-500 font-normal truncate">{t('agents.canvas.toolbar.exportJsonDesc')}</span>
                </div>
              </button>

              {/* Import JSON */}
              <button
                onClick={() => {
                  fileInputRef.current?.click();
                }}
                type="button"
                className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-all cursor-pointer text-left font-medium"
              >
                <Upload size={14} className="text-emerald-400 font-normal shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="truncate">{t('agents.canvas.toolbar.importJson')}</span>
                  <span className="text-[9px] text-zinc-500 font-normal truncate">{t('agents.canvas.toolbar.importJsonDesc')}</span>
                </div>
              </button>

              {/* Export as PNG */}
              <button
                onClick={() => {
                  onExportPNG();
                  setIsExportOpen(false);
                }}
                type="button"
                className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-all cursor-pointer text-left font-medium"
              >
                <FileImage size={14} className="text-fuchsia-400 font-normal shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="truncate">{t('agents.canvas.toolbar.exportPng')}</span>
                  <span className="text-[9px] text-zinc-500 font-normal truncate">{t('agents.canvas.toolbar.exportPngDesc')}</span>
                </div>
              </button>

              {/* Export as PDF */}
              <button
                onClick={() => {
                  onExportPDF();
                  setIsExportOpen(false);
                }}
                type="button"
                className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs text-zinc-300 hover:text-white hover:bg-white/5 transition-all cursor-pointer text-left font-medium"
              >
                <FileText size={14} className="text-rose-400 font-normal shrink-0" />
                <div className="flex flex-col min-w-0">
                  <span className="truncate">{t('agents.canvas.toolbar.exportPdf')}</span>
                  <span className="text-[9px] text-zinc-500 font-normal truncate">{t('agents.canvas.toolbar.exportPdfDesc')}</span>
                </div>
              </button>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".json"
                className="hidden"
              />
            </div>
          )}
        </div>

        <button
          onClick={() => setShowHelp(!showHelp)}
          type="button"
          className={cn(
            "w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-all relative group",
            showHelp
            ? "bg-[#165DFF]/10 text-[#4080FF]"
            : "bg-white/5 text-zinc-400 hover:text-white"
          )}
        >
          <HelpCircle size={15} fill={showHelp ? "currentColor" : "none"} fillOpacity={showHelp ? 0.25 : 0} />
          <div className={getTooltipClass()}>
            {t('agents.canvas.toolbar.help')}
          </div>
        </button>

        <button
          onClick={onClearCanvas}
          type="button"
          className="w-9 h-9 rounded-xl bg-rose-500/5 text-rose-400 hover:text-white hover:bg-rose-500/20 flex items-center justify-center cursor-pointer transition-all relative group"
        >
          <Trash2 size={15} />
          <div className={getTooltipClass()}>
            {t('agents.canvas.toolbar.clearCanvas')}
          </div>
        </button>
      </div>
      </div>
  );
};
