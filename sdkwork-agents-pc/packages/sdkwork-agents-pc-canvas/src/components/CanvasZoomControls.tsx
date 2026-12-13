import React from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RefreshCw,
  Maximize,
  Map
} from 'lucide-react';
import { cn } from '@sdkwork/agents-pc-commons';
import { t } from '../i18n';

interface CanvasZoomControlsProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onZoomToFit: () => void;
  showMinimap?: boolean;
  onToggleMinimap?: () => void;
}

export const CanvasZoomControls: React.FC<CanvasZoomControlsProps> = ({
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onZoomToFit,
  showMinimap = true,
  onToggleMinimap
}) => {
  const percentage = Math.round(zoom * 100);

  return (
    <div
      className={cn(
        "flex items-center gap-1.5 bg-[#141416]/95 backdrop-blur-md p-1.5 rounded-xl z-40 select-none transition-all duration-300 ease-out"
      )}
      id="canvas-zoom-controls-panel"
    >
      {/* Zoom Out Button */}
      <button
        onClick={onZoomOut}
        className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer relative group"
        id="zoom-out-btn"
        title={t('agents.canvas.zoom.zoomOut')}
      >
        <ZoomOut size={15} />
        <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-[#121214] text-[10px] text-zinc-300 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          {t('agents.canvas.zoom.zoomOutTooltip')}
        </span>
      </button>

      {/* Percentage Indicator & Reset to 100% */}
      <button
        onClick={onResetZoom}
        className={cn(
          "px-2 h-8 rounded-lg text-[11px] font-mono font-semibold transition-all cursor-pointer relative group flex items-center justify-center gap-1 min-w-[56px]",
          percentage === 100
          ? "text-[#4080FF] bg-[#165DFF]/10"
          : "text-zinc-300 hover:text-white hover:bg-white/5"
        )}
        id="reset-zoom-100-btn"
        title={t('agents.canvas.zoom.resetTitle')}
      >
        <span>{percentage}%</span>
          <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-[#121214] text-[10px] text-zinc-300 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          {t('agents.canvas.zoom.resetTooltip')}
        </span>
      </button>

      {/* Zoom In Button */}
      <button
        onClick={onZoomIn}
        className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer relative group"
        id="zoom-in-btn"
        title={t('agents.canvas.zoom.zoomIn')}
      >
        <ZoomIn size={15} />
        <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-[#121214] text-[10px] text-zinc-300 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          {t('agents.canvas.zoom.zoomInTooltip')}
        </span>
      </button>

      {/* Separator */}
      <div className="w-[1px] h-4 bg-white/10 mx-0.5"></div>

      {/* Zoom to Fit / Reset View */}
      <button
        onClick={onZoomToFit}
        className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer relative group"
        id="zoom-to-fit-btn"
        title={t('agents.canvas.zoom.fit')}
      >
        <Maximize size={14} />
        <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-[#121214] text-[10px] text-zinc-300 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          {t('agents.canvas.zoom.fitTooltip')}
        </span>
      </button>

      {/* Separator */}
      <div className="w-[1px] h-4 bg-white/10 mx-0.5"></div>

      {/* Toggle Minimap Button */}
      <button
        onClick={onToggleMinimap}
        className={cn(
          "w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer relative group",
          showMinimap
          ? "text-[#4080FF] bg-[#165DFF]/10 hover:bg-[#165DFF]/15"
            : "text-zinc-400 hover:text-white hover:bg-white/5"
        )}
        id="toggle-minimap-btn"
        title={showMinimap ? t('agents.canvas.zoom.hideMinimap') : t('agents.canvas.zoom.showMinimap')}
      >
        <Map size={14} />
        <span className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-[#121214] text-[10px] text-zinc-300 px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          {showMinimap ? t('agents.canvas.zoom.hideMinimap') : t('agents.canvas.zoom.showMinimap')}
        </span>
      </button>

    </div>
  );
};
