"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type AppThemePreference = "light" | "dark" | "system";
export type AppResolvedTheme = "light" | "dark";

const STORAGE_KEY = "cc-app-theme";
const ATTR = "data-app-theme";

type AppThemeContextValue = {
  preference: AppThemePreference;
  resolved: AppResolvedTheme;
  setPreference: (next: AppThemePreference) => void;
  toggle: () => void;
};

const AppThemeContext = createContext<AppThemeContextValue | null>(null);

function readStoredPreference(): AppThemePreference {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    /* ignore */
  }
  return "system";
}

function systemTheme(): AppResolvedTheme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function resolveTheme(preference: AppThemePreference): AppResolvedTheme {
  return preference === "system" ? systemTheme() : preference;
}

function applyResolvedTheme(resolved: AppResolvedTheme) {
  document.documentElement.setAttribute(ATTR, resolved);
}

/** Inline boot script — runs before paint in the member app layout. */
export const APP_THEME_BOOT_SCRIPT = `(() => {
  try {
    var key = ${JSON.stringify(STORAGE_KEY)};
    var attr = ${JSON.stringify(ATTR)};
    var raw = localStorage.getItem(key);
    var pref = raw === "light" || raw === "dark" || raw === "system" ? raw : "system";
    var dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    var resolved = pref === "system" ? (dark ? "dark" : "light") : pref;
    document.documentElement.setAttribute(attr, resolved);
  } catch (e) {}
})();`;

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<AppThemePreference>("system");
  const [resolved, setResolved] = useState<AppResolvedTheme>("light");

  useEffect(() => {
    const nextPreference = readStoredPreference();
    const nextResolved = resolveTheme(nextPreference);
    setPreferenceState(nextPreference);
    setResolved(nextResolved);
    applyResolvedTheme(nextResolved);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemChange = () => {
      setPreferenceState((current) => {
        if (current !== "system") return current;
        const systemResolved = systemTheme();
        setResolved(systemResolved);
        applyResolvedTheme(systemResolved);
        return current;
      });
    };
    media.addEventListener("change", onSystemChange);

    return () => {
      media.removeEventListener("change", onSystemChange);
      document.documentElement.removeAttribute(ATTR);
    };
  }, []);

  const setPreference = useCallback((next: AppThemePreference) => {
    setPreferenceState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
    const nextResolved = resolveTheme(next);
    setResolved(nextResolved);
    applyResolvedTheme(nextResolved);
  }, []);

  const toggle = useCallback(() => {
    setPreference(resolved === "dark" ? "light" : "dark");
  }, [resolved, setPreference]);

  const value = useMemo(
    () => ({ preference, resolved, setPreference, toggle }),
    [preference, resolved, setPreference, toggle],
  );

  return (
    <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>
  );
}

export function useAppTheme() {
  const ctx = useContext(AppThemeContext);
  if (!ctx) {
    throw new Error("useAppTheme must be used within AppThemeProvider");
  }
  return ctx;
}

function IconSun({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 4v1.5M12 18.5V20M4 12H5.5M18.5 12H20M6.2 6.2l1.1 1.1M16.7 16.7l1.1 1.1M6.2 17.8l1.1-1.1M16.7 7.3l1.1-1.1"
      />
      <circle
        cx="12"
        cy="12"
        r="3.75"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      />
    </svg>
  );
}

function IconMoon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M19.5 13.2A7.5 7.5 0 0 1 10.8 4.5 7.6 7.6 0 1 0 19.5 13.2Z"
      />
    </svg>
  );
}

export function AppThemeToggle() {
  const { resolved, toggle } = useAppTheme();
  const nextLabel = resolved === "dark" ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      className="btn-quiet app-theme-toggle"
      onClick={toggle}
      aria-label={nextLabel}
      title={nextLabel}
    >
      {resolved === "dark" ? (
        <IconSun className="app-theme-toggle__icon" />
      ) : (
        <IconMoon className="app-theme-toggle__icon" />
      )}
      <span className="app-theme-toggle__label">
        {resolved === "dark" ? "Light" : "Dark"}
      </span>
    </button>
  );
}
