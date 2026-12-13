import { lazy, Suspense, useState, type ComponentType } from 'react';
import { ArrowLeft, Blocks, BookOpen, ChevronRight, Compass, Plug, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@sdkwork/agents-pc-commons';

/**
 * 发现 hub (`app.agents.discover.index`).
 *
 * The hub follows WeChat's 发现 layout: white cell blocks separated by tonal
 * gaps, no section headings. A group is expressed by which block a row belongs
 * to; the four capability packages render their own surfaces when opened
 * (`APP_CLIENT_ARCHITECTURE_ALIGNMENT_SPEC.md` section 7).
 *
 * Blocks, in order: 灵感 / 知识库 / 能力(专家、技能、连接器)
 * (`specs/discovery-capabilities.spec.json` `groups`).
 */

const KnowledgeView = lazy(() =>
  import('@sdkwork/agents-pc-knowledge').then((module) => ({ default: module.KnowledgeView })),
);
const ExpertView = lazy(() =>
  import('@sdkwork/agents-pc-expert').then((module) => ({ default: module.ExpertView })),
);
const SkillView = lazy(() =>
  import('@sdkwork/agents-pc-skill').then((module) => ({ default: module.SkillView })),
);
const ConnectorView = lazy(() =>
  import('@sdkwork/agents-pc-connector').then((module) => ({ default: module.ConnectorView })),
);

type CapabilityKey = 'knowledge' | 'expert' | 'skill' | 'connector';
type DiscoverEntryKey = 'inspiration' | CapabilityKey;

const CAPABILITY_VIEWS: Record<CapabilityKey, ComponentType> = {
  knowledge: KnowledgeView,
  expert: ExpertView,
  skill: SkillView,
  connector: ConnectorView,
};

interface DiscoverEntry {
  readonly key: DiscoverEntryKey;
  readonly labelKey: string;
  readonly glyph: LucideIcon;
}

interface DiscoverBlock {
  readonly key: string;
  readonly entries: readonly DiscoverEntry[];
}

const DISCOVER_BLOCKS: readonly DiscoverBlock[] = [
  {
    key: 'inspiration',
    entries: [
      {
        key: 'inspiration',
        labelKey: 'discoverInspiration',
        glyph: Compass,
      },
    ],
  },
  {
    key: 'knowledge',
    entries: [
      {
        key: 'knowledge',
        labelKey: 'discoverKnowledge',
        glyph: BookOpen,
      },
    ],
  },
  {
    key: 'capabilities',
    entries: [
      {
        key: 'expert',
        labelKey: 'discoverExpert',
        glyph: Users,
      },
      {
        key: 'skill',
        labelKey: 'discoverSkill',
        glyph: Blocks,
      },
      {
        key: 'connector',
        labelKey: 'discoverConnector',
        glyph: Plug,
      },
    ],
  },
];

export interface DiscoverViewProps {
  /** Opens the inspiration feed, which lives on its own workbench tab. */
  onOpenInspiration?: () => void;
  /** Binds the conversation tab to an expert agent chosen from the catalog. */
  onStartChat?: (agentId: string, expertName: string) => void;
  className?: string;
}

function ViewFallback() {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center" role="status" aria-live="polite">
      <span aria-hidden="true" className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--ag-color-primary,#165DFF)] border-t-transparent" />
    </div>
  );
}

export function DiscoverView({ onOpenInspiration, onStartChat, className }: DiscoverViewProps) {
  const { t } = useTranslation('common');
  const [activeKey, setActiveKey] = useState<CapabilityKey | null>(null);
  const active = activeKey ? CAPABILITY_VIEWS[activeKey] : null;

  if (activeKey && active) {
    const ActiveView = active;
    return (
    <div className={cn('flex h-full min-h-0 flex-col bg-[var(--ag-color-background,#F4F7FC)]', className)}>
        <div className="shrink-0 px-6 pt-5">
          <button
            type="button"
            onClick={() => setActiveKey(null)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-medium text-[var(--ag-color-text-secondary,#5B6B88)] transition-colors hover:bg-[var(--ag-color-surface-muted,#EAF1FB)] hover:text-[var(--ag-color-text-primary,#0A1B3D)]"
          >
            <ArrowLeft size={15} aria-hidden />
            {t('discoverBack')}
          </button>
        </div>
        <div className="min-h-0 flex-1">
          <Suspense fallback={<ViewFallback />}>
            {activeKey === 'expert' ? (
              <ExpertView
                {...(onStartChat
                  ? {
                      onStartChat: (agentId: string, expertName: string) => {
                        onStartChat(agentId, expertName);
                        setActiveKey(null);
                      },
                    }
                  : {})}
              />
            ) : (
              <ActiveView />
            )}
          </Suspense>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex h-full min-h-0 flex-col overflow-y-auto bg-[var(--ag-color-background,#F4F7FC)]',
        className,
      )}
    >
      <div className="mx-auto w-full max-w-3xl px-8 py-8">
        <header className="mb-5">
          <h1 className="text-[22px] font-semibold text-[var(--ag-color-text-primary,#0A1B3D)]">
            {t('discoverTitle')}
          </h1>
        </header>

        <div className="flex flex-col gap-3">
          {DISCOVER_BLOCKS.map((block) => (
            <div
              key={block.key}
              className="overflow-hidden rounded-2xl bg-[var(--ag-color-surface,#FFFFFF)]"
            >
              {block.entries.map((entry) => {
                const Glyph = entry.glyph;
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => {
                      if (entry.key === 'inspiration') {
                        onOpenInspiration?.();
                        return;
                      }
                      setActiveKey(entry.key);
                    }}
                    className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-[var(--ag-color-surface-muted,#EAF1FB)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--ag-color-primary,#165DFF)]"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--ag-color-primary-subtle,#E8F0FF)] text-[var(--ag-color-primary,#165DFF)]"
                    >
                      <Glyph size={20} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-[var(--ag-color-text-primary,#0A1B3D)]">
                      {t(entry.labelKey)}
                    </span>
                    <ChevronRight
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 text-[var(--ag-color-text-tertiary,#8A97AD)]"
                    />
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
