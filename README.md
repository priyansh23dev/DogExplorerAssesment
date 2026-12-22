# Dog Breed Explorer

An offline-first React Native app for browsing the 283 dog breeds of the public
[Dog API](https://dogapi.dog/docs/api-v2). Breeds are fetched once, stored in SQLite on the
device, and shown from there, so the app opens with data and keeps working without a connection.

Built with React Native CLI (0.89, new architecture), TypeScript in strict mode, Redux Toolkit,
SQLite (`op-sqlite`) and React Navigation.

<p align="center">
  <img src="docs/demo/android-walkthrough.gif" alt="Walkthrough: list, search, filters, breed details, gallery, dark theme, offline" width="270" />
</p>

<p align="center">
  <em>Recorded on an Android emulator, played at about twice real speed.
  Full-quality video: <a href="docs/demo/android-walkthrough.mp4">docs/demo/android-walkthrough.mp4</a> (89 s, 11 MB).</em>
</p>

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Quick start](#quick-start)
- [Architecture](#architecture)
- [API](#api)
- [Offline strategy](#offline-strategy)
- [Database design](#database-design)
- [State management](#state-management)
- [Testing](#testing)
- [Performance](#performance)
- [Troubleshooting](#troubleshooting)
- [Known limits](#known-limits)
- [Data and photo credits](#data-and-photo-credits)

## Features

- **Explorer**: all breeds in a virtualised list grouped by breed group, with thumbnail, group,
  size and a hypoallergenic marker. Pull to refresh. The header shows the sync status and
  last-synced time with a **Sync now** button, and counts the pages while a sync runs.
- **Search**: debounced, over the breed name and its other names. Ignores case, accents and punctuation.
- **Filters**, combinable with each other and with search: breed group, size, coat length,
  hypoallergenic, and three temperament thresholds. Active filters appear as chips under the
  search field, each removable with one tap; one tap resets all of them.
- **Breed details** in three tabs:
  - *Overview*: description, life expectancy, male and female weight and height, origin, coat,
    other names, kennel clubs, sources.
  - *Traits*: all eleven numeric traits as visual scales, plus temperament tags.
  - *Gallery*: swipeable photos in three sizes, with author, license and original source for each.
- **Offline first**: the list and every detail screen read from SQLite. A failed or partial
  sync never removes stored breeds. Banners say in plain words when the device is offline, when a sync
  failed and why, and when a sync was incomplete (which pages, and how many breeds were updated).
- **Image cache** on disk with a size limit; photos are downloaded only when they are displayed.
- Light and dark theme. The app follows the system setting until the header button is used;
  after that the chosen theme is kept, also across launches.

## Screenshots

All screenshots are captures of the running app with live API data; none are mock-ups.

### Android

Pixel 9 Pro emulator, Android 16, release build.

<table>
<tr>
<td align="center"><img src="docs/screenshots/android/01-explorer.png" width="200" alt="Breed list grouped by breed group" /><br /><sub>Explorer</sub></td>
<td align="center"><img src="docs/screenshots/android/02-search-other-name.png" width="200" alt="Search for monkey finds Affenpinscher" /><br /><sub>Search by other name</sub></td>
<td align="center"><img src="docs/screenshots/android/03-filters.png" width="200" alt="Filter sheet with five filters selected" /><br /><sub>Filters</sub></td>
<td align="center"><img src="docs/screenshots/android/04-filtered-list.png" width="200" alt="Two results with removable filter chips" /><br /><sub>Filtered list</sub></td>
</tr>
</table>

<table>
<tr>
<td align="center"><img src="docs/screenshots/android/05-detail-overview.png" width="200" alt="Miniature Schnauzer overview" /><br /><sub>Overview</sub></td>
<td align="center"><img src="docs/screenshots/android/06-detail-traits.png" width="200" alt="Trait scales" /><br /><sub>Traits</sub></td>
<td align="center"><img src="docs/screenshots/android/07-detail-gallery.png" width="200" alt="Gallery with photo credit" /><br /><sub>Gallery and credit</sub></td>
<td align="center"><img src="docs/screenshots/android/08-dark-theme.png" width="200" alt="List in dark theme with Sync now button" /><br /><sub>Dark theme, Sync now</sub></td>
</tr>
</table>

<table>
<tr>
<td align="center"><img src="docs/screenshots/android/09-offline.png" width="200" alt="Offline banner above the cached list" /><br /><sub>Offline, from cache</sub></td>
</tr>
</table>

### iOS

iPhone 17 Pro simulator, iOS 26.4, debug build.

<table>
<tr>
<td align="center"><img src="docs/screenshots/ios/01-explorer.png" width="200" alt="Breed list on iPhone" /><br /><sub>Explorer</sub></td>
<td align="center"><img src="docs/screenshots/ios/02-active-filters.png" width="200" alt="Three active filters" /><br /><sub>Active filters</sub></td>
<td align="center"><img src="docs/screenshots/ios/03-detail-overview.png" width="200" alt="Affenpinscher overview" /><br /><sub>Overview</sub></td>
<td align="center"><img src="docs/screenshots/ios/04-detail-traits.png" width="200" alt="Temperament and traits" /><br /><sub>Traits</sub></td>
</tr>
</table>

<table>
<tr>
<td align="center"><img src="docs/screenshots/ios/05-detail-gallery.png" width="200" alt="Gallery with photo credit" /><br /><sub>Gallery and credit</sub></td>
<td align="center"><img src="docs/screenshots/ios/06-gallery-dark.png" width="200" alt="Gallery in dark theme" /><br /><sub>Gallery, dark</sub></td>
<td align="center"><img src="docs/screenshots/ios/07-explorer-dark.png" width="200" alt="List in dark theme" /><br /><sub>Explorer, dark</sub></td>
</tr>
</table>

## Quick start

Requirements: Node 22.11 or newer, and the usual React Native toolchain
([environment setup](https://reactnative.dev/docs/set-up-your-environment)): Xcode and CocoaPods
for iOS, Android Studio and JDK 17 for Android.

```sh
npm install
cp .env.example .env
```

iOS:

```sh
cd ios && pod install && cd ..
npm run ios
```

Android (with an emulator running or a device connected):

```sh
npm run android
```

`npm run ios` and `npm run android` start Metro themselves on port 8081. If that port is already
used by another React Native project, the app will load that project's code and fail at start.
Run this project's bundler on another port and point the app at it:

```sh
npm start -- --port 8082

# Android
npm run android -- --port 8082 --no-packager

# iOS simulator: build, then tell the installed app where its bundler is and relaunch it
npm run ios -- --no-packager
xcrun simctl spawn booted defaults write org.reactjs.native.example.DogExplorer RCT_jsLocation "localhost:8082"
xcrun simctl terminate booted org.reactjs.native.example.DogExplorer
xcrun simctl launch booted org.reactjs.native.example.DogExplorer
```

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the Jest suite (95 tests) |
| `npm run typecheck` | TypeScript, strict, no emit |
| `npm run lint` | ESLint |
| `cd android && ./gradlew app:assembleRelease` | Release APK with the JS bundle embedded |

### Configuration

`.env` holds configuration only. The Dog API is public and needs no key, so there are no secrets
in this repository, and `.env` is git-ignored so that it stays that way if one is ever added.

| Variable | Default | Meaning |
| --- | --- | --- |
| `API_BASE_URL` | `https://dogapi.dog/api/v2` | API root |
| `API_PAGE_SIZE` | `48` | Records per page requested from `/breeds` |
| `IMAGE_CACHE_LIMIT_MB` | `120` | Upper limit of the image cache on disk |
| `SYNC_STALE_MINUTES` | `30` | Age after which returning to the app triggers a sync |

Every variable has the default above built in, so the app also runs without a `.env`.
Values are read at build time; restart Metro with `--reset-cache` after changing them.

## Architecture

```mermaid
flowchart LR
  API[(Dog API)] -->|pages of 48, retry + backoff| Client[api/ client, parsers, pagination]
  Client -->|typed, validated Breed records| Sync[database/sync.ts]
  Sync -->|one transaction| DB[(SQLite)]
  DB -->|283 summaries| Store[Redux store]
  Store -->|memoised selectors| Explorer[Explorer screen]
  DB -->|one full record| Detail[Breed detail screen]
  Net[Connectivity + app state] -->|trigger| Sync
  Explorer & Detail -->|ask for a URL| Images[Image cache on disk]
  Images -.->|index| DB
```

The one rule the whole app follows: **the UI only shows what was read from SQLite.** The network
writes to the database, never to the screen. That is what makes offline behaviour the normal
case instead of a special one.

```
src/
  api/          HTTP client with retry, response parsers, pagination
  database/     schema, repositories, the sync engine, the op-sqlite adapter
  store/        Redux slices, selectors, thunks
  hooks/        start-up wiring, breed detail loader, debounce
  components/   list row, cached image, filter sheet, banners, skeletons, error boundary
  screens/      Explorer, BreedDetail (Overview, Traits, Gallery)
  navigation/   typed native stack
  theme/        light and dark palettes
  types/        API types, domain types, navigation types
  utils/        size and coat classification, filtering, formatting, image cache
  tests/        Jest tests, real API fixtures, in-memory SQLite helper
```

## API

Base URL `https://dogapi.dog/api/v2` (JSON:API format, no authentication).

| Endpoint | Used for |
| --- | --- |
| `GET /breeds?page[number]=N&page[size]=48` | The full sync: six pages for 283 breeds |
| `GET /groups` | The nine breed groups |
| `GET /breeds/{id}` | Fallback when a breed is opened that is not stored yet |

Facts checked against the live API on 22 December 2026, not assumed:

- The default page size is 30. The app asks for 48, which gives six pages (5 × 48 + 43).
- `meta.pagination` carries `current`, `records` and, where they exist, `first`, `prev`, `next`
  and `last`. `last` is missing on the last page. The app takes the page count from this
  metadata and never hard-codes six.
- Many values can be null or missing: `origin.era` for 104 breeds, `origin.region` for 50, a
  `max` height for 4, all traits for 1, the whole coat for 1.
- Each breed carries 1 to 10 images (2,354 in total), each with `thumb`, `medium`, `large` and
  the original `url`, plus an `attribution` object.
- Weights are in kilograms and heights in centimetres. The API does not label the units; this
  is inferred from the values (Affenpinscher: 4–6 and 23–29).

Every response is parsed into explicit TypeScript types by hand-written guards
(`src/api/parsers.ts`). A record without an id or a name is dropped and counted; any other
missing or wrongly typed field becomes `null` or an empty list.

## Offline strategy

1. **Start**: read the breed summaries, groups and sync metadata from SQLite and show them.
   No network is involved in this step.
2. **Then**, unless the device is known to be offline, sync in the background.
3. **Sync** fetches the groups and every page of breeds, then writes everything in a single
   transaction. Failed requests are retried three times with exponential backoff.
4. **Afterwards** the list is re-read from SQLite.

What protects the stored data:

| Situation | Result |
| --- | --- |
| No connection, or page 1 fails | Nothing is written. The error is recorded and shown; the list stays. |
| Some later pages fail | The pages that arrived are saved. Nothing is deleted. Banner: "Some breeds may be out of date". |
| The database write fails half-way | The transaction rolls back; the database is exactly as before. |
| Complete sync | Only now are breeds the API no longer lists removed, and the last-synced time updated. |

A sync also runs when the device comes back online, when the app returns to the foreground with
data older than `SYNC_STALE_MINUTES`, and on pull to refresh.

## Database design

```
breed_groups (id PK, name)
breeds       (id PK, name, group_id, description, hypoallergenic, life/weight/height ranges,
              origin_*, coat_*, 11 trait columns, temperament, other_names, recognized_by,
              sources, size_class, thumb_url, search_text, updated_at)
breed_images (id PK, breed_id → breeds ON DELETE CASCADE, position, url, thumb, medium, large,
              author, license, license_url, source, source_url)
app_settings (key PK, value)      theme
sync_meta    (key PK, value)      last_success_at, last_attempt_at, last_status, last_error, remote_records
image_cache  (url PK, file_name, bytes, last_access)
```

Breeds are keyed by the API's id, so saving a breed again updates it and can never duplicate it.
`size_class`, `thumb_url` and `search_text` are computed when a breed is saved, so the list
query is one indexed read of twelve small columns with no per-row work at start-up.

## State management

Redux Toolkit with three slices:

| Slice | Holds |
| --- | --- |
| `breeds` | The 283 list summaries and the groups, as read from SQLite |
| `filters` | The debounced search text and the selected filters |
| `sync` | Status, progress, last-synced time, message, connectivity |

The visible list is derived by memoised selectors (`selectVisibleBreeds`, `selectSections`), so
it is recomputed only when the data, the search text or a filter changes. Full breed records
are not in the store: a detail screen reads its one record from SQLite when it opens.

The original brief suggested Zustand and TanStack Query; this build uses Redux as requested.
No query cache is needed on top of it: the source of truth is SQLite, not the server, and there
is a single fetch flow (the sync), which handles its own retry, de-duplication and staleness.

## Testing

```sh
npm test
```

95 tests in 8 files, all on the real code paths:

| File | Covers |
| --- | --- |
| `parsers.test.ts` | Parsing a real captured API page; null, missing and wrongly typed fields; attribution kept |
| `pagination.test.ts` | Six pages for 283 records, metadata-driven page count, missing `last`, duplicates, retry and backoff, partial failures |
| `searchAndFilters.test.ts` | Size and coat classification, search on name and other names, combined filters, sections |
| `database.test.ts` | SQLite round trip of real records, nulls, upsert by id, sync metadata, saved theme, schema upgrade, image cache index |
| `sync.test.ts` | Complete sync, failed sync keeping every record, rollback on a failed write, partial sync deleting nothing |
| `offline.test.ts` | Cached data shown before the network answers and when the API fails, recovery, single-flight sync |
| `imageCache.test.ts` | One download per URL, size limit with least-recently-used eviction, broken URLs |
| `sectionLayout.test.ts` | Row position arithmetic for the sectioned list |

The database tests run the app's real SQL against a real SQLite engine (`better-sqlite3`, in
memory) through the same small interface the app uses on device. The fixtures in
`src/tests/fixtures` are captured responses of the live API, trimmed in length only.

Not covered by automated tests: the React components and screens. They were checked by hand on
an Android emulator and an iOS simulator.

## Performance

Measured on an Android emulator (Pixel 9 Pro image, Android 16) with a release build: cold start
from a screen recording, frames with `dumpsys gfxinfo` over 20 flings of the list. The frame
figures are from a single run.

| Target | Result on the emulator |
| --- | --- |
| Usable in under 3 s with cached data | Met: 0.55 to 0.80 s over three cold starts |
| 60 FPS while scrolling | Met: median frame 16 ms, 99th percentile 19 ms, 0.7 % janky frames |

No measurement was taken on a physical device.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| Red screen: `'PlatformConstants' could not be found` | The app loaded another project's bundle from port 8081. Use the port 8082 steps in [Quick start](#quick-start). |
| Android: "Unable to load script" | Metro is not reachable. Start it, then run `adb reverse tcp:8081 tcp:8081` (or your port). |
| A changed `.env` value has no effect | Values are compiled in. Restart Metro with `npm start -- --reset-cache`. |
| iOS build fails after pulling changes | Run `cd ios && pod install`. |
| Need to test offline on Android | Use the release build; a debug build cannot load its code with the network off. |
| Start with an empty database | Uninstall the app, or clear its storage in the system settings. |

## Known limits

- Images a user has not yet seen are not available offline; a placeholder with a retry is shown.
  Downloading all 2,354 photos up front was ruled out on purpose (see DECISIONS).
- Search and filters run in memory over the 283 summaries. That is the right size for this
  data set; a much larger one would move them into SQL.
- No end-to-end or component tests yet.

## Data and photo credits

Breed data and photo links come from the [Dog API](https://dogapi.dog). The photos
belong to their authors and are published under the license named with each photo, mostly on
Wikimedia Commons. The app stores and shows the author, license and source of every photo; the
photos visible in the screenshots above are credited the same way inside the app.

This repository does not yet state a license for its own code.
