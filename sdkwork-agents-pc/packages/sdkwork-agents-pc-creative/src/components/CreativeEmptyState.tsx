import React from 'react';
import { Sparkles } from 'lucide-react';
import { CreativeInputBox } from '@sdkwork/agents-pc-commons';
import { translateCreativeText } from '../i18n';

interface CreativeEmptyStateProps {
  activeSessionId: string;
  handleSend: (val: string, mode: string, settings?: Record<string, unknown>) => void;
  initialMode?: string;
}

export const CreativeEmptyState: React.FC<CreativeEmptyStateProps> = ({
  activeSessionId,
  handleSend,
  initialMode = 'agent',
}) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center relative px-6 max-w-[840px] mx-auto w-full">
      <div className="text-2xl font-medium mb-10 flex items-center gap-2 text-[var(--ag-color-text-primary,#0A1B3D)]">
        <Sparkles className="text-[#4080FF] fill-[#4080FF]/20" size={24} />
        {translateCreativeText('agents.creative.empty.greeting')}
      </div>
      <CreativeInputBox
        key={activeSessionId}
        initialMode={initialMode}
        onSubmit={(val, mode, settings) => handleSend(val, mode, settings)}
        className="w-full"
      />
    </div>
  );
};
