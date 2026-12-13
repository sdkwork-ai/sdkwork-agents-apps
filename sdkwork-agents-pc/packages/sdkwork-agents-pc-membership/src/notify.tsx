import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { translateMembershipText as t } from './i18n';

type NoticeTone = 'error' | 'info' | 'success';

interface Notice {
  id: number;
  message: string;
  tone: NoticeTone;
}

/**
 * Tone palette shared with the Cloud Router token-plan notification outlet.
 *
 * Every tone is a paired light/dark fill so the toast reads correctly on the
 * Agents canvas in both color modes; the previous dark-only palette disappeared
 * on the light membership page.
 */
const NOTICE_STYLE: Record<NoticeTone, string> = {
  success:
    'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20 text-emerald-800 dark:text-emerald-200',
  error:
    'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/20 text-rose-800 dark:text-rose-200',
  info: 'bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/20 text-blue-800 dark:text-blue-200',
};

const NOTICE_ICON = {
  error: AlertCircle,
  info: Info,
  success: CheckCircle2,
} satisfies Record<NoticeTone, typeof AlertCircle>;

/**
 * Toast outlet for the token-plan surface.
 *
 * The membership catalog reports purchases, redemptions, and failed loads through
 * this outlet; it renders above the page and its modals, auto-dismisses, and
 * announces tone both by color and by icon.
 */
export function useAgentsTokenPlanNotify() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const dismiss = useCallback((id: number) => {
    setNotices((current) => current.filter((notice) => notice.id !== id));
  }, []);
  const onNotify = useCallback((message: string, tone: NoticeTone) => {
    setNotices((current) => [...current, { id: Date.now() + current.length, message, tone }]);
  }, []);
  const NotifyOutlet = useCallback(() => (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[80] flex flex-col items-center gap-2 px-4">
      <AnimatePresence>
        {notices.map((notice) => (
          <TokenPlanNotice
            closeLabel={t('agents.membership.close')}
            key={notice.id}
            notice={notice}
            onDismiss={() => dismiss(notice.id)}
          />
        ))}
      </AnimatePresence>
    </div>
  ), [dismiss, notices]);

  return { NotifyOutlet, onNotify };
}

function TokenPlanNotice({
  closeLabel,
  notice,
  onDismiss,
}: {
  closeLabel: string;
  notice: Notice;
  onDismiss: () => void;
}) {
  const Icon = NOTICE_ICON[notice.tone];
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, 3200);
    return () => window.clearTimeout(timer);
  }, [onDismiss]);

  return (
    <motion.div
      animate={{ opacity: 1, scale: 1, y: 0 }}
      className={`pointer-events-auto flex max-w-lg items-center gap-3 rounded-2xl border px-5 py-3.5 ${NOTICE_STYLE[notice.tone]}`}
      exit={{ opacity: 0, scale: 0.95, y: -8 }}
      initial={{ opacity: 0, scale: 0.95, y: 12 }}
      layout
      role="status"
    >
      <Icon aria-hidden="true" className="h-5 w-5 shrink-0" />
      <span className="min-w-0 flex-1 text-sm font-semibold tracking-wide">{notice.message}</span>
      <button
        aria-label={closeLabel}
        className="rounded-full p-1 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
        onClick={onDismiss}
        type="button"
      >
        <X aria-hidden="true" className="h-4 w-4 opacity-70" />
      </button>
    </motion.div>
  );
}
