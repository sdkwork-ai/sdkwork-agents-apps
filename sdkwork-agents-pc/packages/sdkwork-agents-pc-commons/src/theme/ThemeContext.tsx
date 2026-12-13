import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

type Theme = 'dark' | 'light' | 'system';
type ResolvedTheme = 'dark' | 'light';

interface ThemeContextType {
  theme: Theme;
  /** Resolved color mode: the single value consumers render against. */
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/** Persisted user preference. Mirrors the H5 storage contract. */
const THEME_STORAGE_KEY = 'sdkwork-agents-theme';
const SYSTEM_COLOR_SCHEME_QUERY = '(prefers-color-scheme: dark)';

/**
 * Resolves the OS appearance for the `system` preference.
 *
 * This is the only place in the application that reads the platform appearance
 * setting, as required by `THEME_DARKMODE_SPEC.md` sections 3.2 and 8 (F1/F10):
 * components consume `resolvedTheme` or the mode root, never `matchMedia`.
 */
function resolveSystemThemeMode(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }
  return window.matchMedia(SYSTEM_COLOR_SCHEME_QUERY).matches ? 'dark' : 'light';
}

/**
 * Maps a preference onto the mode to render.
 *
 * `system` follows the OS appearance, exactly like the H5 root
 * (`apps/sdkwork-agents-h5/src/index.css` resolves `data-theme="system"`
 * through `prefers-color-scheme`). Forcing `system` to light made a dark-mode
 * desktop render the light canvas while a dark-mode phone rendered the dark one.
 */
export function resolveThemeMode(theme: Theme): ResolvedTheme {
  return theme === 'system' ? resolveSystemThemeMode() : theme;
}

function readStoredTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'dark' || saved === 'light' || saved === 'system' ? saved : 'system';
  } catch {
    return 'system';
  }
}

/**
 * A host-managed mode root owns the color mode when it is not the document
 * element (`THEME_DARKMODE_SPEC.md` section 7.2): the embedded surface must not
 * add or remove classes on a root the host already drives.
 */
function hasHostOwnedModeRoot(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const candidates = document.querySelectorAll<HTMLElement>('[data-sdk-color-mode]');
  for (const candidate of candidates) {
    if (candidate !== document.documentElement) {
      return true;
    }
  }
  return false;
}

export interface ThemeProviderProps {
  children: React.ReactNode;
  /**
   * Preference to start from when the host already resolved one (the PC root
   * reads the platform `appearance.theme` setting before rendering). Falls back
   * to the persisted preference, then to `system`.
   */
  initialTheme?: Theme;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children, initialTheme }) => {
  const [theme, setThemeState] = useState<Theme>(() => initialTheme ?? readStoredTheme());
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveThemeMode(initialTheme ?? readStoredTheme()),
  );

  // A `system` preference tracks the OS appearance for as long as it stays selected.
  useEffect(() => {
    setResolvedTheme(resolveThemeMode(theme));
    if (theme !== 'system' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mediaQuery = window.matchMedia(SYSTEM_COLOR_SCHEME_QUERY);
    const sync = () => setResolvedTheme(mediaQuery.matches ? 'dark' : 'light');
    mediaQuery.addEventListener('change', sync);
    return () => mediaQuery.removeEventListener('change', sync);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // A blocked storage surface keeps the in-memory preference.
    }

    if (hasHostOwnedModeRoot()) {
      return;
    }

    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(resolvedTheme);
    // `data-sdk-color-mode` is the normative marker (`THEME_DARKMODE_SPEC.md`
    // section 3.1); `data-ag-color-mode` stays as the application-local alias.
    root.dataset.sdkColorMode = resolvedTheme;
    root.dataset.agColorMode = resolvedTheme;
    root.style.colorScheme = resolvedTheme;
  }, [theme, resolvedTheme]);

  const value = useMemo<ThemeContextType>(
    () => ({ theme, resolvedTheme, setTheme: setThemeState }),
    [theme, resolvedTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
