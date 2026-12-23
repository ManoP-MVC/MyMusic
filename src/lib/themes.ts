export type AppThemeId =
  | 'studio_amber'
  | 'crimson_velvet'
  | 'midnight_ocean'
  | 'emerald_pine'
  | 'parchment_light';

export interface AppThemeOption {
  id: AppThemeId;
  label: string;
  subtitle: string;
  canvas: string;
  accent: string;
  isLight: boolean;
}

export const APP_THEMES: AppThemeOption[] = [
  {
    id: 'studio_amber',
    label: 'Studio Amber',
    subtitle: 'Obsidian & warm gold',
    canvas: '#0D0D0F',
    accent: '#E5A93C',
    isLight: false,
  },
  {
    id: 'crimson_velvet',
    label: 'Crimson Velvet',
    subtitle: 'Deep wine & rose',
    canvas: '#12090B',
    accent: '#E85D75',
    isLight: false,
  },
  {
    id: 'midnight_ocean',
    label: 'Midnight Ocean',
    subtitle: 'Slate navy & azure',
    canvas: '#090F17',
    accent: '#54A8FF',
    isLight: false,
  },
  {
    id: 'emerald_pine',
    label: 'Emerald Pine',
    subtitle: 'Forest night & mint',
    canvas: '#09120E',
    accent: '#3CCB8C',
    isLight: false,
  },
  {
    id: 'parchment_light',
    label: 'Parchment Light',
    subtitle: 'Warm ivory & bronze',
    canvas: '#F6F3EC',
    accent: '#B87814',
    isLight: true,
  },
];

const THEME_STORAGE_KEY = 'mymusic_theme';

export function loadSavedTheme(): AppThemeId {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (APP_THEMES.some((t) => t.id === raw)) {
      return raw as AppThemeId;
    }
  } catch {
    // Ignore storage errors
  }
  return 'studio_amber';
}

export function saveTheme(theme: AppThemeId): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
