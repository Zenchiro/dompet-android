// Pure theme definitions & DOM helpers for Dompet's 2-axis modular pastel theme system.

export type ThemeMode = "light" | "dark" | "amoled";
export type ThemeAccent = "lilac" | "sage" | "peach" | "sky" | "rose";

export const DEFAULT_THEME_MODE: ThemeMode = "light";
export const DEFAULT_THEME_ACCENT: ThemeAccent = "lilac";

export const THEME_MODE_STORAGE_KEY = "dompet-theme-mode";
export const THEME_ACCENT_STORAGE_KEY = "dompet-theme-accent";

export const THEME_MODES: Array<{ id: ThemeMode; label: string; previewBg: string; previewCard: string }> = [
  { id: "light", label: "Light", previewBg: "#F3F4F3", previewCard: "#FFFFFF" },
  { id: "dark", label: "Dark", previewBg: "#181A22", previewCard: "#222531" },
  { id: "amoled", label: "AMOLED", previewBg: "#000000", previewCard: "#0E1016" },
];

export const THEME_ACCENTS: Array<{ id: ThemeAccent; label: string; swatch: string; soft: string }> = [
  { id: "lilac", label: "Lilac", swatch: "#B48EAE", soft: "#BAACBD" },
  { id: "sage", label: "Sage", swatch: "#7FA99B", soft: "#A7C4B8" },
  { id: "peach", label: "Peach", swatch: "#E09F7D", soft: "#EBC0A8" },
  { id: "sky", label: "Sky", swatch: "#7EA8BE", soft: "#A8C6D6" },
  { id: "rose", label: "Rose", swatch: "#D88C9A", soft: "#E5B2BC" },
];

export const STATUS_BAR_COLORS: Record<ThemeMode, string> = {
  light: "#F3F4F3",
  dark: "#181A22",
  amoled: "#000000",
};

export function isThemeMode(v: unknown): v is ThemeMode {
  return v === "light" || v === "dark" || v === "amoled";
}

export function isThemeAccent(v: unknown): v is ThemeAccent {
  return v === "lilac" || v === "sage" || v === "peach" || v === "sky" || v === "rose";
}

export function applyThemeToDocument(mode: ThemeMode, accent: ThemeAccent): void {
  if (typeof document === "undefined") return;
  const el = document.documentElement;
  el.setAttribute("data-mode", mode);
  el.setAttribute("data-accent", accent);
  el.style.colorScheme = mode === "light" ? "light" : "dark";
  try {
    window.localStorage.setItem(THEME_MODE_STORAGE_KEY, mode);
    window.localStorage.setItem(THEME_ACCENT_STORAGE_KEY, accent);
  } catch {
    // Ignore storage quota / private mode errors
  }
}
