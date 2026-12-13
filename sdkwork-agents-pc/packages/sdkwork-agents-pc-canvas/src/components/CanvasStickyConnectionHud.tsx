import React from 'react';
import { t } from '../i18n';

interface CanvasStickyConnectionHudProps {
  isVisible: boolean;
}

export const CanvasStickyConnectionHud: React.FC<CanvasStickyConnectionHudProps> = ({ isVisible }) => {
  if (!isVisible) return null;

  return (
    <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-[#101920]/95 text-[#4080FF] backdrop-blur-md px-4 py-2.5 rounded-full z-50 select-none animate-bounce flex items-center gap-2.5 text-xs font-bold font-sans">
      <span className="w-2 h-2 rounded-full bg-[#4080FF] animate-ping shrink-0" />
      <span>{t('agents.canvas.stickyHud.enabled')}</span>
        <div className="w-[1px] h-3.5 bg-[#4080FF]/25 mx-0.5" />
        <span className="text-[#4080FF]/70 text-[10px]">{t('agents.canvas.stickyHud.press')} <kbd className="px-1.5 py-0.5 rounded bg-[#0A1B3D] text-[9px] text-[#4080FF] font-mono">Esc</kbd> {t('agents.canvas.stickyHud.cancel')}</span>
    </div>
  );
};
