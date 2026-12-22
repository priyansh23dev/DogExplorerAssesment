import type { SqlDatabase } from './types';

export type ThemeChoice = 'light' | 'dark';

const THEME_KEY = 'theme';

/** The theme the user picked with the header button, or null when they never picked one. */
export async function loadThemeChoice(db: SqlDatabase): Promise<ThemeChoice | null> {
  const rows = await db.query('SELECT value FROM app_settings WHERE key = ?', [THEME_KEY]);
  const value = rows[0]?.value;
  return value === 'light' || value === 'dark' ? value : null;
}

export async function saveThemeChoice(db: SqlDatabase, choice: ThemeChoice): Promise<void> {
  await db.run(
    'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
    [THEME_KEY, choice],
  );
}
