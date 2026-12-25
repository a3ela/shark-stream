export const THEMES: Record<string, { id: string; name: string; color: string }> = {
  blueish: { id: "blueish", name: "Azure", color: "#3b82f6" },
  redish: { id: "redish", name: "Crimson", color: "#ef4444" },
  purplish: { id: "purplish", name: "Violet", color: "#a855f7" },
  greenish: { id: "greenish", name: "Emerald", color: "#10b981" },
};

export const DEFAULT_THEME = "blueish";

export function resolveTheme(value: string | null): string {
  return value && Object.hasOwn(THEMES, value) ? value : DEFAULT_THEME;
}

// This runs in the document head before the first paint.
export const themeBootstrapScript = `(function () {
  var theme = null;
  try { theme = localStorage.getItem("theme"); } catch (_) {}
  var themes = ${JSON.stringify(Object.keys(THEMES))};
  document.documentElement.dataset.theme = themes.includes(theme) ? theme : "${DEFAULT_THEME}";
})();`;
