import type { SqlDatabase } from './types';

/**
 * Normalised around the breed id.
 *
 *   breed_groups 1 ── n breeds 1 ── n breed_images
 *
 * `breeds` keeps every scalar of the API in its own column, so the list can
 * be read without touching descriptions or images, and filters could run in
 * SQL. The four small string lists are JSON text: they are only ever read
 * whole. `size_class`, `thumb_url` and `search_text` are derived at save time
 * so start-up does no per-row work. `group_id` is deliberately not a foreign
 * key: a sync that got the breeds but not the groups must still be saved.
 */
const MIGRATIONS: string[][] = [
  [
    `CREATE TABLE IF NOT EXISTS breed_groups (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS breeds (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      group_id TEXT,
      description TEXT,
      hypoallergenic INTEGER,
      life_min REAL, life_max REAL,
      male_weight_min REAL, male_weight_max REAL,
      female_weight_min REAL, female_weight_max REAL,
      male_height_min REAL, male_height_max REAL,
      female_height_min REAL, female_height_max REAL,
      origin_era TEXT, origin_region TEXT, origin_country TEXT,
      coat_type TEXT, coat_length TEXT, coat_colors TEXT NOT NULL DEFAULT '[]',
      energy INTEGER, trainability INTEGER, good_with_children INTEGER,
      good_with_dogs INTEGER, good_with_strangers INTEGER, apartment_friendly INTEGER,
      barking INTEGER, shedding INTEGER, grooming INTEGER, drooling INTEGER,
      exercise_minutes INTEGER,
      temperament TEXT NOT NULL DEFAULT '[]',
      other_names TEXT NOT NULL DEFAULT '[]',
      recognized_by TEXT NOT NULL DEFAULT '[]',
      sources TEXT NOT NULL DEFAULT '[]',
      size_class TEXT,
      thumb_url TEXT,
      search_text TEXT NOT NULL DEFAULT '',
      updated_at INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_breeds_name ON breeds (name COLLATE NOCASE)`,
    `CREATE INDEX IF NOT EXISTS idx_breeds_group ON breeds (group_id)`,
    `CREATE TABLE IF NOT EXISTS breed_images (
      id TEXT PRIMARY KEY NOT NULL,
      breed_id TEXT NOT NULL REFERENCES breeds (id) ON DELETE CASCADE,
      position INTEGER NOT NULL,
      url TEXT, thumb TEXT, medium TEXT, large TEXT,
      author TEXT, license TEXT, license_url TEXT, source TEXT, source_url TEXT
    )`,
    `CREATE INDEX IF NOT EXISTS idx_images_breed ON breed_images (breed_id, position)`,
    `CREATE TABLE IF NOT EXISTS sync_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT
    )`,
    `CREATE TABLE IF NOT EXISTS image_cache (
      url TEXT PRIMARY KEY NOT NULL,
      file_name TEXT NOT NULL,
      bytes INTEGER NOT NULL,
      last_access INTEGER NOT NULL
    )`,
  ],
  [
    // Choices the user made on this device, e.g. the light or dark theme.
    `CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    )`,
  ],
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** Brings a new or older database up to the current schema. Safe to call on every start. */
export async function migrate(db: SqlDatabase): Promise<void> {
  await db.run('PRAGMA foreign_keys = ON');
  const rows = await db.query('PRAGMA user_version');
  const current = Number(rows[0]?.user_version ?? 0);
  for (let version = current; version < MIGRATIONS.length; version += 1) {
    await db.batch(MIGRATIONS[version].map(sql => [sql]));
    // PRAGMA cannot take a bound parameter; the value is a loop counter, not input.
    await db.run(`PRAGMA user_version = ${version + 1}`);
  }
}
