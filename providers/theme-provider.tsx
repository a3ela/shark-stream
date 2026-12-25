"use client";

import { createContext, useContext, useEffect, useCallback } from "react";
import { DEFAULT_THEME, resolveTheme, THEMES } from "@/lib/theme";
import { readPreference, usePreference, writePreference } from "./preferences-store";

const ThemeContext = createContext<{
  currentTheme: string;
  themes: typeof THEMES;
  changeTheme: (id: string) => void;
} | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const savedTheme = usePreference("theme", DEFAULT_THEME);
  const currentTheme = resolveTheme(savedTheme);

  useEffect(() => {
    // Read the current preference so hydration preserves the pre-paint theme.
    document.documentElement.dataset.theme = resolveTheme(readPreference("theme", DEFAULT_THEME));
  }, [currentTheme]);

  const changeTheme = useCallback((id: string) => {
    if (Object.hasOwn(THEMES, id)) writePreference("theme", id);
  }, []);

  return (
    <ThemeContext.Provider value={{ currentTheme, themes: THEMES, changeTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within a ThemeProvider");
  return context;
}
