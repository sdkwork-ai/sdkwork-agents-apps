/**
 * Modal shell for the workbench settings surface
 * (`APP_IDENTITY_SETTINGS_COMPOSITION_SPEC.md` section 3).
 *
 * The platform settings center is page-shaped: it renders the catalog,
 * navigation, rows, and save bar, but it declares no dialog of its own. The
 * workbench opens settings from the account entry in the rail, so the surface
 * must not replace the workbench for the whole viewport. This shell supplies
 * the modal contract around the platform renderer: the scrim, the single
 * dialog header, focus containment, Escape and scrim dismissal, and the page
 * scroll lock.
 *
 * Presentation lives in `settings-dialog.css`, which the composition adapter
 * imports so this component stays renderable in a Node unit test without a
 * bundler.
 */

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { Settings2, X } from 'lucide-react';

/** Focusable descendants a Tab cycle may visit, in DOM order. */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Hidden controls (`display:none` sections, collapsed slots) keep their place in
 * the DOM but must not receive the Tab cycle.
 */
function isVisible(element: HTMLElement): boolean {
  return element.getClientRects().length > 0;
}

export interface SettingsDialogProps {
  /** Dialog body: the platform settings center. */
  children: ReactNode;
  /** Accessible name of the dismiss control. */
  closeLabel: string;
  description?: ReactNode;
  onClose: () => void;
  /** Cross-client page identity reported on the dialog element. */
  pageId?: string;
  title: ReactNode;
}

export function SettingsDialog({
  children,
  closeLabel,
  description,
  onClose,
  pageId,
  title,
}: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const scrimPressRef = useRef(false);
  const titleId = useId();
  const descriptionId = useId();

  // Focus moves into the dialog on open and returns to the opener on close: the
  // rail avatar button is the only trigger, and dropping focus to <body> would
  // strand keyboard and screen-reader users on the surface behind the scrim.
  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = window.requestAnimationFrame(() => {
      dialogRef.current?.focus();
    });
    return () => {
      window.cancelAnimationFrame(frame);
      previouslyFocused?.focus({ preventScroll: true });
    };
  }, []);

  // A modal dialog owns the page scroll: without the lock the wheel still
  // reaches the workbench behind the scrim.
  useEffect(() => {
    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';
    return () => {
      body.style.overflow = previousOverflow;
    };
  }, []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') {
        return;
      }
      const container = dialogRef.current;
      if (!container) {
        return;
      }
      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter(isVisible);
      if (focusables.length === 0) {
        event.preventDefault();
        container.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      const inside = active instanceof HTMLElement && container.contains(active);
      if (!inside) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [onClose],
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const handleScrimPointerDown = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    scrimPressRef.current = event.target === event.currentTarget;
  }, []);

  // Dismissal completes on `click`, not on `pointerdown`: closing on the press
  // would let the matching release land on whatever the scrim was covering.
  // A press and a click that both stay on the scrim is a deliberate dismissal;
  // a selection drag from inside the dialog out over the scrim is not.
  const handleScrimClick = useCallback(
    (event: ReactMouseEvent<HTMLDivElement>) => {
      if (scrimPressRef.current && event.target === event.currentTarget) {
        onClose();
      }
      scrimPressRef.current = false;
    },
    [onClose],
  );

  return (
    <div
      className="agents-settings-dialog-scrim fixed inset-0 z-[9999] flex items-center justify-center bg-[var(--ag-color-scrim)] p-4 sm:p-6"
      data-sdk-pattern="settings-dialog"
      onClick={handleScrimClick}
      onPointerDown={handleScrimPointerDown}
    >
      <div
        aria-describedby={description ? descriptionId : undefined}
        aria-labelledby={titleId}
        aria-modal="true"
        className="agents-settings-dialog relative flex h-full max-h-[680px] w-full max-w-[1040px] flex-col overflow-hidden rounded-[var(--ag-radius-lg,16px)] bg-[var(--ag-color-surface,#FFFFFF)] text-[var(--ag-color-text-primary,#0A1B3D)] outline-none"
        data-page-id={pageId}
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <header className="agents-settings-dialog__header flex shrink-0 items-start gap-3 px-6 pb-4 pt-5">
          <span
            aria-hidden="true"
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--ag-radius-sm,8px)] bg-[var(--ag-color-primary-subtle,#E8F0FF)] text-[var(--ag-color-primary,#165DFF)]"
          >
            <Settings2 size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] leading-6 font-semibold" id={titleId}>
              {title}
            </h2>
            {description ? (
              <p
                className="mt-0.5 text-xs leading-5 text-[var(--ag-color-text-secondary,#5B6B88)]"
                id={descriptionId}
              >
                {description}
              </p>
            ) : null}
          </div>
          <button
            aria-label={closeLabel}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ag-color-icon-default,#5B6B88)] transition-colors duration-[var(--ag-motion-duration-fast,120ms)] hover:bg-[var(--ag-color-surface-muted,#EAF1FB)] hover:text-[var(--ag-color-icon-strong,#0A1B3D)]"
            onClick={onClose}
            type="button"
          >
            <X aria-hidden="true" size={16} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
      </div>
    </div>
  );
}
