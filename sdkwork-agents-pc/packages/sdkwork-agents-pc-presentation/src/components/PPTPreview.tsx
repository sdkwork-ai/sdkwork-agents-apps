import React from 'react';
import { cn } from '@sdkwork/agents-pc-commons';

interface PPTPreviewProps {
  srcDoc: string;
  layout: 'split' | 'edit' | 'preview';
}

export const PPTPreview: React.FC<PPTPreviewProps> = ({ srcDoc, layout }) => {
  if (layout !== 'split' && layout !== 'preview') return null;

  return (
    <div className={cn("h-full bg-white dark:bg-[#151517] relative", layout === 'split' ? "w-1/2" : "w-full")}>
      <iframe
        srcDoc={srcDoc}
        className="w-full h-full"
        sandbox="allow-scripts allow-forms allow-same-origin"
        title="PPT Preview"
      />
    </div>
  );
};
