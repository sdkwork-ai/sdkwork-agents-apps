import {
  Blocks,
  BookOpen,
  ChevronRight,
  Compass,
  Plug,
  Users,
  type LucideIcon,
} from "lucide-react";

import { MobileScreenHeader, cn } from "@sdkwork/agents-h5-commons";
import {
  CONNECTORS_PATH,
  DISCOVER_EXPERTS_PATH,
  INSPIRATION_PATH,
  KNOWLEDGE_PATH,
  SKILLS_PATH,
  translateAgentsShellText,
} from "@sdkwork/agents-h5-shell";

/**
 * One row of the 发现 hub.
 *
 * The hub follows WeChat's 发现 layout: white cell blocks separated by tonal
 * gaps, no section headings. A group is expressed by which block a row belongs
 * to (`specs/discovery-capabilities.spec.json` `groups`).
 */
interface DiscoverEntry {
  readonly id: string;
  readonly labelKey: string;
  readonly path: string;
  readonly glyph: LucideIcon;
}

interface DiscoverBlock {
  readonly id: string;
  readonly entries: readonly DiscoverEntry[];
}

/**
 * Declared 发现 blocks, in display order:
 * 灵感 / 知识库 / 能力(专家、技能、连接器).
 *
 * `app.agents.inspiration.discover` moved from the tab bar into this hub; assets
 * moved into 我的 instead, so the hub stays discovery-only.
 */
const DISCOVER_BLOCKS: readonly DiscoverBlock[] = [
  {
    id: "inspiration",
    entries: [
      {
        id: "inspiration",
        labelKey: "agents.mobile.tab.inspiration",
        path: INSPIRATION_PATH,
        glyph: Compass,
      },
    ],
  },
  {
    id: "knowledge",
    entries: [
      {
        id: "knowledge",
        labelKey: "agents.discover.knowledge.title",
        path: KNOWLEDGE_PATH,
        glyph: BookOpen,
      },
    ],
  },
  {
    id: "capabilities",
    entries: [
      {
        id: "expert",
        labelKey: "agents.discover.expert.title",
        path: DISCOVER_EXPERTS_PATH,
        glyph: Users,
      },
      {
        id: "skill",
        labelKey: "agents.discover.skill.title",
        path: SKILLS_PATH,
        glyph: Blocks,
      },
      {
        id: "connector",
        labelKey: "agents.discover.connector.title",
        path: CONNECTORS_PATH,
        glyph: Plug,
      },
    ],
  },
];

export interface DiscoverHubProps {
  onNavigate: (path: string) => void;
  className?: string;
}

/**
 * 发现 tab root (`app.agents.discover.index`).
 *
 * Shell/navigation composition, not a capability surface: it only lists routes
 * owned by capability packages. Blocks and rows are full-bleed
 * (`APP_MOBILE_REACT_UI_SPEC.md` section 5): square corners, tonal separation,
 * one 0.9rem content inset.
 */
export function DiscoverHub({ onNavigate, className }: DiscoverHubProps) {
  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-hidden",
        "bg-[var(--color-bg-color,#F4F7FC)]",
        className,
      )}
    >
      <MobileScreenHeader
        title={translateAgentsShellText("agents.mobile.tab.discover")}
      />

      <div className="min-h-0 flex-1 overflow-y-auto pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="pt-2">
          {DISCOVER_BLOCKS.map((block) => (
            <ul
              key={block.id}
              className="mb-2 bg-[var(--color-surface-color,#FFFFFF)] last:mb-0"
            >
              {block.entries.map((entry) => {
                const Glyph = entry.glyph;
                const label = translateAgentsShellText(entry.labelKey);
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(entry.path)}
                      aria-label={label}
                      className="flex w-full items-center gap-3 bg-[var(--color-surface-color,#FFFFFF)] px-[0.9rem] py-3.5 text-left transition-colors active:bg-[var(--color-surface-muted,#EAF1FB)]"
                    >
                      <span
                        aria-hidden
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-subtle,#E8F0FF)] text-[var(--color-icon-active,#165DFF)]"
                      >
                        <Glyph size={18} />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[15px] text-[var(--color-text-main,#0A1B3D)]">
                        {label}
                      </span>
                      <ChevronRight
                        size={18}
                        aria-hidden
                        className="shrink-0 text-[var(--color-icon-default,#5B6B88)]"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}
