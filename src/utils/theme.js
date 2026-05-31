export const THEME_STORAGE_KEY = "kusach_theme";

export function resolveTheme(stored) {
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function getStoredTheme() {
  return resolveTheme(localStorage.getItem(THEME_STORAGE_KEY));
}

export function saveTheme(theme) {
  localStorage.setItem(THEME_STORAGE_KEY, theme);
}

export function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
}
