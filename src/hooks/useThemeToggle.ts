import { useCallback } from 'react';
import { Appearance } from 'react-native';
import { getDatabase } from '../database/opSqlite';
import { loadThemeChoice, saveThemeChoice, type ThemeChoice } from '../database/settingsRepository';
import { useTheme } from '../theme';

/**
 * Applies the saved theme, if the user ever chose one. Until they do, the app
 * follows the system setting. Called once at start-up.
 */
export async function applySavedTheme(): Promise<void> {
  try {
    const choice = await loadThemeChoice(await getDatabase());
    if (choice) Appearance.setColorScheme(choice);
  } catch {
    // Without the saved choice the app simply keeps following the system.
  }
}

/**
 * The header's light/dark button. The choice is set through Appearance, so
 * native parts (sheets, keyboard, navigation bar) switch with the app, and it
 * is saved in SQLite so it is still in force at the next launch.
 */
export function useThemeToggle(): { dark: boolean; toggle: () => void } {
  const { dark } = useTheme();
  const toggle = useCallback(() => {
    const next: ThemeChoice = dark ? 'light' : 'dark';
    Appearance.setColorScheme(next);
    getDatabase()
      .then(db => saveThemeChoice(db, next))
      .catch(() => undefined);
  }, [dark]);
  return { dark, toggle };
}
