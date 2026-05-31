const DETAILS_PANEL_STORAGE_KEY = "kusach_details_panel_open";

export function readDetailsPanelOpen(fallback) {
  const stored = localStorage.getItem(DETAILS_PANEL_STORAGE_KEY);
  if (stored === null) return fallback;
  return stored === "true";
}

export function saveDetailsPanelOpen(open) {
  localStorage.setItem(DETAILS_PANEL_STORAGE_KEY, open ? "true" : "false");
}
