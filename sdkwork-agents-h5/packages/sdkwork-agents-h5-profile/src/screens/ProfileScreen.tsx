import { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  ChevronRight,
  Crown,
  FolderKanban,
  History,
  Images,
  Settings2,
  UserRound,
  Zap,
  type LucideIcon,
} from "lucide-react";

import {
  Avatar,
  MobileScreenHeader,
  cn,
} from "@sdkwork/agents-h5-commons";

import { translateAgentsProfileText } from "../i18n";
import { ProfileService } from "../services/ProfileService";
import type {
  ProfileAccount,
  ProfileLink,
  ProfileMembership,
  ProfileUsage,
} from "../types";

type MembershipStatus = "loading" | "ready" | "unavailable";

/**
 * Leading glyph per profile-hub link.
 *
 * WeChat-style hub rows carry a single recognizable glyph, not a generic
 * chevron; the trailing chevron stays the only navigation affordance.
 */
const LINK_GLYPHS: Readonly<Record<string, LucideIcon>> = {
  assets: Images,
  membership: Crown,
  projects: FolderKanban,
  library: BookOpen,
  automation: Zap,
  "conversation-history": History,
  settings: Settings2,
};

function formatUsageCount(value: string | undefined): string {
  if (!value) return "0";
  try {
    return BigInt(value).toLocaleString();
  } catch {
    return value;
  }
}

function totalTokens(usage: ProfileUsage): string {
  try {
    return (BigInt(usage.inputTokens) + BigInt(usage.outputTokens)).toLocaleString();
  } catch {
    return formatUsageCount(usage.inputTokens);
  }
}

export interface ProfileScreenProps {
  links: readonly ProfileLink[];
  onNavigate: (path: string) => void;
  onBack?: () => void;
  backLabel?: string;
  className?: string;
}

/**
 * Profile hub behind `app.agents.profile.index`.
 *
 * The fifth bottom destination (`navigation.mobileAccountPlacement: "tab"`);
 * it is the mobile route to assets, membership, projects, library, automation,
 * history, and settings. Account facts come from the injected profile port (IAM
 * session), never from fabricated local state.
 */
export function ProfileScreen({
  links,
  onNavigate,
  onBack,
  backLabel,
  className,
}: ProfileScreenProps) {
  const [account] = useState<ProfileAccount>(() => ProfileService.loadAccount());
  const [membership, setMembership] = useState<ProfileMembership | null>(null);
  const [membershipStatus, setMembershipStatus] = useState<MembershipStatus>("loading");
  const [usage, setUsage] = useState<ProfileUsage | null>(null);

  const loadMembership = useCallback(async () => {
    setMembershipStatus("loading");
    try {
      const next = await ProfileService.loadMembership();
      setMembership(next);
      setMembershipStatus(next ? "ready" : "unavailable");
    } catch {
      setMembership(null);
      setMembershipStatus("unavailable");
    }
  }, []);

  useEffect(() => {
    void loadMembership();
  }, [loadMembership]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const next = await ProfileService.loadUsage();
        if (active) setUsage(next);
      } catch {
        if (active) setUsage(null);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const membershipText =
    membershipStatus === "loading"
      ? translateAgentsProfileText("agents.profile.membership.loading")
      : membershipStatus === "unavailable"
        ? translateAgentsProfileText("agents.profile.membership.unavailable")
        : membership?.active
          ? membership.label || translateAgentsProfileText("agents.profile.membership.title")
          : translateAgentsProfileText("agents.profile.membership.none");

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-hidden",
        "bg-[var(--color-bg-color,#F4F7FC)]",
        className,
      )}
    >
      <MobileScreenHeader
        title={translateAgentsProfileText("agents.profile.title")}
        {...(onBack ? { onBack } : {})}
        backLabel={backLabel ?? translateAgentsProfileText("agents.profile.back")}
      />

      {/*
       * Full-bleed page body (APP_MOBILE_REACT_UI_SPEC.md section 5): the scroll
       * container has no horizontal padding or margin, and every block spans the
       * viewport edge-to-edge with square corners. The 0.9rem inset lives inside
       * each surface, never on the page. Groups are separated by page-background
       * gaps (tonal separation), never by decorative 1px lines.
       */}
      <div className="min-h-0 flex-1 overflow-y-auto pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <section className="flex items-center gap-3 bg-[var(--color-surface-color,#FFFFFF)] px-[0.9rem] py-4">
          <Avatar
            src={account.avatarUrl}
            alt={translateAgentsProfileText("agents.profile.avatarLabel")}
            fallback={account.displayName?.slice(0, 1) ?? "?"}
            shape="circle"
            size="lg"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] font-semibold text-[var(--color-text-main,#0A1B3D)]">
              {account.displayName ||
                translateAgentsProfileText(
                  account.signedIn
                    ? "agents.profile.account.signedIn"
                    : "agents.profile.account.signedOut",
                )}
            </p>
            <p className="truncate text-[12px] text-[var(--color-text-sub,#5B6B88)]">
              {account.signedIn
                ? translateAgentsProfileText("agents.profile.account.signedIn")
                : translateAgentsProfileText("agents.profile.account.signedOut")}
              {account.environment
                ? ` · ${translateAgentsProfileText("agents.profile.account.environment")}: ${account.environment}`
                : ""}
            </p>
          </div>
        </section>

        <div className="mt-2 bg-[var(--color-bg-color,#F4F7FC)]">
          <button
            type="button"
            onClick={() => onNavigate("/membership")}
            className="flex w-full items-center gap-3 bg-[var(--color-surface-color,#FFFFFF)] px-[0.9rem] py-3.5 text-left transition-colors active:bg-[var(--color-surface-muted,#EAF1FB)]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-warning-bg,#FFF5E6)]">
              <Crown size={18} className="text-[var(--color-warning,#FF7D00)]" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-medium text-[var(--color-text-main,#0A1B3D)]">
                {translateAgentsProfileText("agents.profile.membership.title")}
              </span>
              <span className="block truncate text-[12px] text-[var(--color-text-sub,#5B6B88)]">
                {membershipText}
              </span>
            </span>
            <ChevronRight
              size={18}
              className="shrink-0 text-[var(--color-text-tertiary,#8A97AD)]"
              aria-hidden
            />
          </button>
        </div>

        <div className="mt-2 bg-[var(--color-surface-color,#FFFFFF)] px-[0.9rem] py-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[14px] font-medium text-[var(--color-text-main,#0A1B3D)]">
              {translateAgentsProfileText("agents.profile.usage.title")}
            </h2>
            {usage ? (
              <span className="text-[14px] font-semibold text-[var(--color-text-main,#0A1B3D)]">
                {translateAgentsProfileText("agents.profile.usage.tokens", {
                  count: totalTokens(usage),
                })}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-[12px] text-[var(--color-text-sub,#5B6B88)]">
            {usage
              ? translateAgentsProfileText("agents.profile.usage.turns", {
                  count: formatUsageCount(usage.turnCount),
                })
              : translateAgentsProfileText("agents.profile.usage.unavailable")}
          </p>
        </div>

        <h2 className="px-[0.9rem] pb-1.5 pt-3 text-[12px] font-medium text-[var(--color-text-sub,#5B6B88)]">
          {translateAgentsProfileText("agents.profile.links.title")}
        </h2>
        {/* Rows share one surface; 1px page-background gaps separate them tonally. */}
        <ul className="space-y-px bg-[var(--color-bg-color,#F4F7FC)]">
          {/* Membership already renders above with its live status; drop the duplicate row. */}
          {links.filter((link) => link.id !== "membership").map((link) => {
            const Glyph = LINK_GLYPHS[link.id] ?? UserRound;
            return (
              <li key={link.id}>
                <button
                  type="button"
                  onClick={() => onNavigate(link.path)}
                  className="flex w-full items-center gap-3 bg-[var(--color-surface-color,#FFFFFF)] px-[0.9rem] py-3.5 text-left transition-colors active:bg-[var(--color-surface-muted,#EAF1FB)]"
                >
                  <Glyph
                    size={20}
                    aria-hidden
                    className="shrink-0 text-[var(--color-icon-strong,#0A1B3D)]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-[var(--color-text-main,#0A1B3D)]">
                      {link.label}
                    </span>
                    {link.description ? (
                      <span className="block truncate text-[11px] text-[var(--color-text-sub,#5B6B88)]">
                        {link.description}
                      </span>
                    ) : null}
                  </span>
                  {link.badge ? (
                    <span className="shrink-0 rounded-full bg-[var(--color-primary-blue,#165DFF)]/15 px-2 py-0.5 text-[10px] text-[var(--color-primary-blue,#165DFF)]">
                      {link.badge}
                    </span>
                  ) : null}
                  <ChevronRight
                    size={18}
                    className="shrink-0 text-[var(--color-text-tertiary,#8A97AD)]"
                    aria-hidden
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
