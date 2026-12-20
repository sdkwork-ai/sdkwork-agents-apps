import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import './AgentSelectionDialog.css';

export interface AgentSelectionItem {
  readonly key: string;
  readonly name: string;
  /** Additional search terms, e.g. aliases in another locale or a business identifier. */
  readonly searchText?: string;
  readonly description?: string;
  readonly disabled?: boolean;
  readonly disabledLabel?: string;
}

export interface AgentSelectionDialogLabels {
  readonly search: string;
  readonly clearSearch: string;
  readonly loading: string;
  readonly loadFailed: string;
  readonly empty: string;
  readonly noResults: string;
  readonly retry: string;
  readonly required: string;
  readonly selectedCount: string;
  readonly removeSelected: string;
  readonly cancel: string;
  readonly confirm: string;
  readonly busy: string;
  readonly close: string;
}

export interface AgentSelectionDialogProps {
  readonly title: string;
  readonly items: readonly AgentSelectionItem[];
  readonly labels: AgentSelectionDialogLabels;
  /** Defaults to multiple; single selection keeps at most one selected item. */
  readonly multiple?: boolean;
  readonly maxSelected?: number;
  /** Committed keys; seeded again each time a new dialog session opens. */
  readonly selectedKeys?: readonly string[];
  readonly onConfirm: (selectedKeys: readonly string[]) => void;
  readonly onChange?: (selectedKeys: readonly string[]) => void;
  readonly loading?: boolean;
  readonly loadError?: string;
  readonly onRetry?: () => void;
  readonly error?: string;
  readonly busy?: boolean;
  readonly summary?: (count: number) => string;
  readonly renderLeading?: (item: AgentSelectionItem) => ReactNode;
  readonly children?: ReactNode;
  readonly onClose: () => void;
}

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])';

function normalizeKeys(keys: readonly string[], multiple: boolean, cap: number | undefined): readonly string[] {
  const limit = cap === undefined ? Number.POSITIVE_INFINITY : Math.max(0, Math.floor(cap));
  const result: string[] = [];
  for (const key of keys) {
    if (!result.includes(key)) result.push(key);
    if (result.length === limit) break;
  }
  return multiple ? result : result.slice(0, Math.min(1, limit));
}

/**
 * A portal-mounted selection dialog with a private draft. Consumers own data,
 * validation and persistence; the fixed copy is supplied by the host locale.
 */
export function AgentSelectionDialog({
  title,
  items,
  labels,
  multiple = true,
  maxSelected,
  selectedKeys = [],
  onConfirm,
  onChange,
  loading = false,
  loadError = '',
  onRetry,
  error = '',
  busy = false,
  summary,
  renderLeading,
  children,
  onClose,
}: AgentSelectionDialogProps) {
  const titleId = useId();
  const groupName = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closeHandler = useRef(onClose);
  const changeHandler = useRef(onChange);
  closeHandler.current = onClose;
  changeHandler.current = onChange;
  const [draft, setDraft] = useState<readonly string[]>(() => normalizeKeys(selectedKeys, multiple, maxSelected));
  const [keyword, setKeyword] = useState('');
  const [validationError, setValidationError] = useState<{ readonly message: string; readonly kind: 'required' | 'limit' } | null>(null);
  const lastRemoved = useRef<string | null>(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const itemsByKey = useMemo(() => new Map(items.map((item) => [item.key, item] as const)), [items]);
  const selectable = draft.filter((key) => itemsByKey.get(key)?.disabled !== true);
  const selectedItems = selectable.map((key) => itemsByKey.get(key)).filter((item): item is AgentSelectionItem => item !== undefined);
  const needle = keyword.trim().toLowerCase();
  const visibleItems = useMemo(() => items.filter((item) => needle.length === 0
    || item.name.toLowerCase().includes(needle)
    || (item.searchText ?? '').toLowerCase().includes(needle)
    || item.key.toLowerCase().includes(needle)
    || (item.description ?? '').toLowerCase().includes(needle)), [items, needle]);
  const loadFailed = loadError.length > 0;
  const pending = loading || (items.length === 0 && !loadFailed);
  const atCap = maxSelected !== undefined && selectable.length >= maxSelected;

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const activeDialog = dialogRef.current;
    const nestedDialogOpen = (): boolean => {
      const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      return dialogs[dialogs.length - 1] !== activeDialog;
    };
    const focusables = (): HTMLElement[] => activeDialog === null
      ? []
      : Array.from(activeDialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => element.getClientRects().length > 0);
    const onKeyDown = (event: KeyboardEvent): void => {
      if (nestedDialogOpen()) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (!busyRef.current) closeHandler.current();
      } else if (event.key === 'Tab') {
        if (activeDialog === null) return;
        const focusable = focusables();
        if (focusable.length === 0) {
          event.preventDefault();
          activeDialog.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const current = document.activeElement;
        if (event.shiftKey && (current === first || current === activeDialog || !activeDialog.contains(current))) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && (current === last || !activeDialog.contains(current))) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    if (dialogRef.current !== null) {
      const first = dialogRef.current.querySelector<HTMLElement>(FOCUSABLE);
      (first ?? dialogRef.current).focus();
    }
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  useEffect(() => {
    if (busy || lastRemoved.current === null) return;
    const current = document.activeElement;
    if (dialogRef.current?.contains(current) === true && current instanceof HTMLElement) return;
    const removalButtons = dialogRef.current?.querySelectorAll<HTMLButtonElement>('[data-selection-remove]');
    const next = Array.from(removalButtons ?? []).find((button) => button.value === lastRemoved.current) ?? removalButtons?.[removalButtons.length - 1];
    (next ?? dialogRef.current)?.focus();
    lastRemoved.current = null;
  }, [draft, busy]);

  const applyDraft = (next: readonly string[]): void => {
    setDraft(next);
    changeHandler.current?.(next);
  };
  const toggle = (item: AgentSelectionItem): void => {
    if (item.disabled === true) return;
    lastRemoved.current = null;
    setValidationError(null);
    if (!multiple) {
      applyDraft([item.key]);
      return;
    }
    if (draft.includes(item.key)) {
      applyDraft(draft.filter((key) => key !== item.key));
    } else if (atCap) {
      setValidationError({ message: labels.required, kind: 'required' });
    } else {
      applyDraft([...draft, item.key]);
    }
  };
  const remove = (key: string): void => {
    lastRemoved.current = key;
    setValidationError(null);
    applyDraft(draft.filter((entry) => entry !== key));
  };
  const submit = (event: FormEvent): void => {
    event.preventDefault();
    if (pending || loadFailed || busy || draft.length === 0) return;
    if (selectable.length === 0) {
      setValidationError({ message: labels.required, kind: 'required' });
      return;
    }
    onConfirm(selectable);
  };
  const errorText = validationError !== null && validationError.kind === 'required' && selectable.length > 0
    ? error
    : validationError?.message ?? error;
  const dialog = (
    <div role="presentation" data-agent-selection-backdrop className="sdkwork-selection-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && event.button === 0 && !busy) onClose();
      }}
    >
      <section ref={dialogRef} tabIndex={-1} className="sdkwork-selection-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="sdkwork-selection-header">
          <h2 id={titleId}>{title}</h2>
          <button ref={closeRef} className="sdkwork-selection-icon" type="button" aria-label={labels.close} disabled={busy} onClick={onClose}>×</button>
        </header>
        <form className="sdkwork-selection-form" onSubmit={submit} aria-busy={busy}>
          <div className="sdkwork-selection-body">
            {children !== undefined ? <div className="sdkwork-selection-extra">{children}</div> : null}
            <label className="sdkwork-selection-search">
              <input value={keyword} type="search" disabled={busy || pending} placeholder={labels.search} aria-label={labels.search} onChange={(event) => setKeyword(event.target.value)} />
              {keyword ? <button type="button" disabled={busy} aria-label={labels.clearSearch} onClick={() => setKeyword('')}>×</button> : null}
            </label>
            {multiple && selectedItems.length > 0 ? (
              <div role="region" aria-label={labels.selectedCount} className="sdkwork-selection-summary">
                <span>{summary === undefined ? labels.selectedCount : summary(selectedItems.length)}</span>
                {selectedItems.map((item) => (
                  <span key={item.key} className="sdkwork-selection-chip">
                    <span>{item.name}</span>
              <button
                data-selection-remove
                type="button"
                value={item.key}
                disabled={busy}
                aria-label={labels.removeSelected.includes('{name}')
                  ? labels.removeSelected.replaceAll('{name}', item.name)
                  : `${labels.removeSelected} ${item.name}`}
                onClick={() => remove(item.key)}
              >×</button>
                  </span>
                ))}
              </div>
            ) : null}
            {errorText.length > 0 ? <div className="sdkwork-selection-error" role="alert"><p>{errorText}</p></div> : null}
            {pending ? <p role="status" className="sdkwork-selection-state">{labels.loading}</p> : loadFailed ? (
              <div role="alert" className="sdkwork-selection-failure">
                <p>{labels.loadFailed} {loadError}</p>
                {onRetry !== undefined ? <button type="button" className="sdkwork-selection-text-button" disabled={busy} onClick={onRetry}>{labels.retry}</button> : null}
              </div>
            ) : items.length === 0 ? <p role="status" className="sdkwork-selection-state">{labels.empty}</p> : visibleItems.length === 0 ? <p role="status" className="sdkwork-selection-state">{labels.noResults}</p> : (
              <div className="sdkwork-selection-list" role={multiple ? 'group' : 'radiogroup'} aria-label={title}>
                {visibleItems.map((item) => {
                  const checked = draft.includes(item.key);
                  const disabled = busy || item.disabled === true || (multiple && !checked && atCap);
                  return (
                    <label key={item.key} className={`sdkwork-selection-row${checked ? ' is-selected' : ''}${item.disabled === true ? ' is-disabled' : ''}`}>
                      <input type={multiple ? 'checkbox' : 'radio'} name={groupName} checked={checked} disabled={disabled} onChange={() => toggle(item)} />
                      {renderLeading !== undefined ? renderLeading(item) : null}
                      <span className="sdkwork-selection-copy">
                        <strong>{item.name}</strong>
                        {item.description !== undefined ? <small>{item.description}</small> : null}
                      </span>
                      {item.disabled === true && item.disabledLabel !== undefined ? <span className="sdkwork-selection-state-label">{item.disabledLabel}</span> : null}
                    </label>
                  );
                })}
              </div>
            )}
          </div>
          <footer className="sdkwork-selection-footer">
            <span aria-live="polite">{summary === undefined ? formatCount(labels.selectedCount, selectable.length) : summary(selectable.length)}</span>
            <div className="sdkwork-selection-actions">
              <button className="sdkwork-selection-button" type="button" disabled={busy} onClick={onClose}>{labels.cancel}</button>
              <button className="sdkwork-selection-button is-primary" type="submit" disabled={busy || pending || loadFailed || selectable.length === 0}>{busy ? labels.busy : labels.confirm}</button>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
  return createPortal(dialog, document.body);
}

function formatCount(template: string, count: number): string {
  return template.replaceAll('{count}', String(count));
}
