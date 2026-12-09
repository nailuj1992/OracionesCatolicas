# AGENTS.md

Spec for agents/LLMs working on this repo. Read before proposing changes.

## Project identity

Oraciones Católicas (Catholic Prayers): a free app to pray the Holy Rosary, the Christmas Novena (Novena de Aguinaldos) and simple prayers (Our Father, Hail Mary, Glory Be, Hail Holy Queen, St. Michael, Magnificat…), in English and Spanish. One monorepo, three deliverables:

| Deliverable | Where | Live |
|---|---|---|
| Android app (Java) | `android/` | Google Play, `com.prayers.app` |
| Web app (PWA) | `pwa/` | https://nailuj1992.github.io/OracionesCatolicas/ (`master`), `/staging/` (`staging`) |
| iOS app (Capacitor wrapper of the PWA) | `pwa/ios/` | Not published yet (needs a Mac + Apple Developer account) |

**The app is and stays 100% free**: no ads, payments, accounts, analytics or tracking. This is a principle of the project (see the root README), not a missing feature — never add any of these. The privacy policy (`pwa/public/privacy.html`) promises it.

Human-facing docs are in **Spanish** (`README.md`, `pwa/README.md`); code, comments, commit messages and this file are in **English**.

## Git workflow — mandatory

- **Never commit or push unless the user explicitly asks.** Leave changes in the working tree for them to review.
- When asked: **never push directly to `master` or `staging`**. Cut a branch from `staging` (`git switch staging && git pull && git switch -c <type>/<short-description>`, `<type>` one of `feature/`, `fix/`, `chore/`, `docs/`, `refactor/`), push it, and integrate through a pull request.
- `staging` → `master` (and syncing `master` back into `staging`) also goes through a PR. Use a **merge commit, not squash**, so the two branches keep the same history.
- Never force-push a shared branch, never rewrite pushed history, never bypass hooks (`--no-verify`).
- Check `git status` before committing; keep `node_modules/`, `dist/`, `.claude/`, `android/local.properties` and build output out. Commit messages: short imperative subject, body explaining the *why*.
- **Merging to `master` or `staging` publishes to the public website** (see *Deployment*). Treat it as a release.

## Repository layout

```
android/            — original Android app (Gradle project; open this folder in Android Studio)
pwa/                — web app + iOS wrapper (Vite, TypeScript, React, Capacitor)
  scripts/          — one-off Node scripts that import content/assets FROM android/
  public/           — static files served as-is (img/*.webp, icons/*.svg, PWA icons, privacy.html)
  src/core/         — pure logic, no React/DOM: flows, counters, schedule, i18n
  src/content/      — generated JSON (rosary, ninth, prayers)
  src/i18n/         — en.json / es.json (generated) + web.json (hand-written, web-only strings)
  src/app/          — app services: routes, navigation, settings, install hint, native bridge, reminder
  src/ui/           — shared components (Screen, NavBar, dialogs, prayer text…)
  src/screens/      — one component per route
  ios/              — Capacitor-generated Xcode project (committed; App/App/public is git-ignored)
icons/              — design sources (logo.psd = app icon source)
Varios/             — shared documents (translations)
.github/workflows/  — pwa.yml (test + Pages deploy), ios.yml (simulator build)
```

## Android app (`android/`)

- Java 17, Gradle 9.5 / AGP 9.2, `compileSdk`/`targetSdk` 37, `minSdk` 29. `versionCode`/`versionName` in `android/app/build.gradle`; changes are logged in the root `CHANGELOG.md` (Keep a Changelog, with the `versionCode`).
- Activities per screen group (`activity/rosary`, `activity/ninth`, `activity/simple`) on abstract bases; navigation is centralized in the `PrayerScreen` enum; `Counter` model for bead counts; `RosaryMapper`/`NinthMapper` map content to resources.
- Strings: `res/values/strings.xml` (English, default) and `res/values-b+es/strings.xml` (Spanish). Images in `mipmap-*`, icons as vector drawables in `drawable/`.
- The manifest declares **no permissions** (not even internet). Keep it that way unless there is a real need, and update the privacy policy if so.
- **The Android app is the content source of truth** for texts and images (see next section).

## Content pipeline (Android → PWA)

The PWA does not hand-copy prayer texts. Two dependency-free Node scripts read `android/` and write into `pwa/`:

- `npm run extract` (`scripts/extract-android-content.mjs`): parses `strings.xml` (both languages) with Android escaping rules (`\'`, `\n`, `%s`/`%1$s` → `{0}`), plus the mappers and layouts, and writes `src/i18n/en.json`, `src/i18n/es.json` (same key set), `src/content/rosary.json`, `ninth.json`, `prayers.json`.
- `npm run assets` (`scripts/copy-android-assets.mjs`): mipmap PNG → `public/img/*.webp` (sharp), vector drawables → `public/icons/*.svg`, `icons/logo.psd` → PWA/Apple icons and favicon (ag-psd), and, if `pwa/ios` exists, the opaque 1024 px iOS icon and 2732 px splash images.

Rules:
- **Don't edit generated files by hand** (`src/i18n/en.json`, `es.json`, `src/content/*.json`, `public/img`, `public/icons`, PWA icons): change the Android resource or the script, re-run, and commit the result. Generated output **is committed** so CI never needs the Android project.
- **Web-only strings** (install hint, update banner, reminder, privacy link…) go in `src/i18n/web.json`, under both `en` and `es`. It is merged over the generated catalogs.
- A new prayer/text must exist in **both** languages. Spanish text uses correct orthography (accents, ñ).

## PWA stack (`pwa/`)

- **Vite 8**, **TypeScript 7** strict (`noUncheckedIndexedAccess`, `verbatimModuleSyntax`), **React 19** (function components + hooks, no router library, no state library), **Vitest 5** + Testing Library + jsdom.
- **vite-plugin-pwa 2** (Workbox `generateSW`).
- **Capacitor 8** for iOS — pinned to 8 because Capacitor 9's CLI requires **Node 24** and the dev machine/CI use **Node 22**. Upgrading Node is the precondition for moving to 9; keep all `@capacitor/*` packages on the same major.
- **npm** (lockfile `pwa/package-lock.json`). Don't add yarn/pnpm lockfiles.
- No CSS framework: one `src/styles.css` using the Android palette (`#3f51b5` primary, `#eceef7` background).

## Architecture

### Core (`src/core`) — pure and tested

- Flows are **immutable state machines**: `next(state)` / `back(state)` return a `Transition` — `{ type: 'step', state }` or `{ type: 'exit', to: ExitTarget }` (`'home' | 'rosaryHome' | 'ninthHome'`). No React, DOM or storage in `core/`.
- `rosary.ts`: mysteries → begin → Apostles' Creed → for each of 5 mysteries: current mystery, Our Father, 10 Hail Marys (counter), Glory Be, Fatima prayer → closing (3 Hail Marys, Hail Holy Queen) → end. `beadImage()` maps the position to a bead image. `rosary.test.ts` / `ninth.test.ts` check that `back` undoes every `next` back to the flow home, that the rosary totals 53 Hail Marys, and that every bead image exists — keep those invariants.
- `ninth.ts`: begin, initial prayer, Glory Be ×3, consideration, paragraph, prayer to the Virgin, Hail Mary ×9, St. Joseph, Our Father, joys ×13, Child Jesus, end.
- `schedule.ts`: mystery group by weekday (joyful Mon/Sat, sorrowful Tue/Fri, glorious Wed/Sun, luminous Thu) and novena day by date (Dec 16–24), same rules as Android.
- `counter.ts`: `increment`/`decrement` return `null` when out of bounds instead of throwing.
- `i18n.ts`: `createI18n`, `resolveLocale` (falls back to **English**, like Android's default `values/`), `format` with `{0}` placeholders.

### App shell (`src/app`, `src/screens`, `src/ui`)

- **Routing is a typed `Route` union** in `routes.ts`; there is no router library. Flow routes carry the **whole flow state** (including counters), so a history entry alone restores the exact screen.
- **History API navigation** (`navigation.tsx`): each entry stores `{ route, prev }`; URLs are `#/<route-name>` (hash, so any static host and any sub-path work). `goBack(target)` *pops* when the previous entry is exactly `target` (keeps the browser/iOS swipe-back and the in-app "Previous" button in sync) and *replaces* otherwise. `reset(route)` is for leaving a finished flow.
- Settings persist in `localStorage`: `pref_key_language` (`system`|`en`|`es`, same key name as Android), `pref_reminder`, `pwa_install_dismissed`. **If you store anything new, update `privacy.html`** (both languages) — `src/privacy.test.ts` checks the page lists every stored value.
- `Screen` (in `ui/components.tsx`) is the page frame: header, progress, home button (with a confirm dialog inside flows), `NavBar`. Use it for new screens.
- `base: './'` in `vite.config.ts`: all asset URLs must be **relative** (`img/x.webp`, `import.meta.env.BASE_URL`), never `/img/...`. The same build runs at `/OracionesCatolicas/`, `/OracionesCatolicas/staging/`, and inside the iOS app.

### PWA / service worker

- Workbox **precaches everything** (`js, css, html, svg, png, webp, woff2`) so every prayer works offline from the first visit. New asset types must be added to `globPatterns`.
- `registerType: 'prompt'`: a new version shows an "Update" banner (`ui/PwaPrompts.tsx`) and **never reloads by itself** — reloading mid-rosary would lose the user's place.
- `navigateFallback: 'index.html'` with `navigateFallbackDenylist`: standalone pages (`privacy.html`) and, in the production build, `/staging/` are excluded. **A new standalone HTML page must be added to the denylist**, or the service worker will serve the app instead of it.
- The install hint (`app/install.ts`: Chromium `beforeinstallprompt` button, or iOS Safari "Add to Home Screen" instructions) shows on Home only, can be dismissed, and is never shown inside the native app.

### iOS app (Capacitor)

- `pwa/capacitor.config.ts`: `appId` `com.prayers.app` (same as Android), `webDir: 'dist'`. Home-screen name "Oraciones" (`CFBundleDisplayName` in `ios/App/App/Info.plist`), localizations en + es.
- Xcode project uses **Swift Package Manager** (no CocoaPods). It was generated on Windows; `ios.yml` is the only place it compiles automatically.
- **All Capacitor imports live in `src/app/native.ts` and `src/app/reminder.ts`.** Elsewhere use `isNativeApp()` / `tick()`; this keeps the web build free of native assumptions and makes mocking easy in tests.
- Native-only features: haptic tick on each Hail Mary / Glory Be / joy (web falls back to `navigator.vibrate`), and the **daily local-notification reminder** (Settings, only rendered when `isNativeApp()`; notification id `1`, rescheduled when the language changes). They exist partly to satisfy App Store guideline 4.2 ("more than a website") — don't remove them without a replacement.
- Inside the app: no service worker registration, no install banner.
- Workflow: `npm run ios:sync` (build + `cap sync ios`) after any web change, `npm run ios:open` on a Mac. Signing/TestFlight is manual in Xcode (steps in `pwa/README.md`).
- **Before App Store submission the logo must be replaced**: `icons/logo.psd` reproduces Apple's folded-hands emoji art (rejection risk). Replace it, then `npm run assets`.

## Deployment (GitHub Pages)

- Pages hosts **one site per repo, and each deploy replaces it entirely**. So `pwa.yml` builds **both** branches on every push to `master` or `staging` (touching `pwa/**` or the workflow) and joins them: `master` → site root, `staging` → `/staging/` (built with `VITE_CHANNEL=staging`). A branch without `pwa/` is skipped with a warning.
- The staging build shows a "STAGING" badge, installs as "Oraciones β", and has its own service worker scope; the production worker ignores `/staging/`. Both share the origin, so `localStorage` settings are shared.
- Pull requests only run typecheck, tests and build — no preview deploys.
- Deploys run in the `pages` concurrency group, never cancelled midway.
- One-time repo settings (already done, don't undo): Pages source = GitHub Actions; `github-pages` environment allows `master` and `staging`; Actions policy allows **GitHub-owned actions only** (third-party actions are blocked — a workflow using one fails with "Startup failure" and no logs). Runs that fail at startup can't be re-run; start a new one with `gh workflow run <file> --ref <branch>`.
- `ios.yml`: unsigned simulator build on `macos-latest` for PRs and pushes to `master`.

## Testing

```bash
cd pwa
npm ci
npm run typecheck
npm test            # vitest run
npm run build       # tsc --noEmit + vite build (also generates the service worker)
```

- **Keep typecheck, tests and build green**; CI runs all three. Don't silence types with `any`/`@ts-ignore`.
- Core logic gets unit tests (`src/core/*.test.ts`); UI behaviour gets Testing Library tests in `src/App.test.tsx` (render `<App initial={…} />` to start on a route). Native code is tested by mocking `@capacitor/*` with `vi.mock` (see `src/app/native.test.ts`); under jsdom `isNativeApp()` is `false`.
- `src/test/setup.ts` runs Testing Library cleanup and `localStorage.clear()` after each test; `vite.config.ts` aliases `virtual:pwa-register/react` to `src/test/pwa-register-stub.ts`. Component tests opt into jsdom per file (default environment is `node`). A test that replaces `localStorage` must provide `clear()` and call `vi.unstubAllGlobals()` afterwards.
- **Verify in a browser, not only tests**: `npm run dev` (http://localhost:5173) for UI; service-worker behaviour only exists in `npm run build && npm run preview` (http://localhost:4173). To reproduce GitHub Pages, serve the build under a sub-path (`/OracionesCatolicas/`, and a staging build under `/staging/`).
- Haptics and notifications can only be verified on a real iPhone.

## Gotchas already hit

- **Windows paths in Node**: use `fileURLToPath(new URL(…, import.meta.url))`, never `URL.pathname` (gives `/C:/…` and `%20` for spaces — this repo's path has spaces).
- **ag-psd** needs `initializeCanvas` with a stub `ImageData` factory in Node, or it throws "Canvas not initialized".
- **Testing Library** can't match text split across lines/elements with `getByText`; compare `textContent` of the container instead.
- **Stale service worker on localhost**: a worker from an earlier build on the same port keeps serving old files. Unregister it and clear caches (DevTools → Application) before testing PWA changes.
- **Line endings**: files are committed with Git's autocrlf; keep a file's existing line endings when editing (the root README is CRLF).
- `npm audit` reports moderate glob/minimatch issues through `workbox-build` — build-time only, accepted.

## Rules for new code

1. **Logic in `core/`, pure and tested**; components only render and dispatch. New flows follow the `next`/`back` → `Transition` shape and must stay reversible.
2. **Every user-facing string goes through i18n**, in **both** English and Spanish: Android `strings.xml` (then `npm run extract`) for prayer content shared with Android, `src/i18n/web.json` for web-only UI.
3. **New screen** = new `Route` variant in `routes.ts` (+ `parentOf`), a component in `src/screens/` using `Screen`, and a case in `App.tsx`'s `CurrentScreen`.
4. **Keep parity with Android** for prayer content and flow order; if behaviour intentionally differs, say so in `pwa/README.md`.
5. **Relative URLs only**; anything new under `public/` must be covered by the Workbox `globPatterns`.
6. **Native APIs only through `src/app/native.ts` / `reminder.ts`**, always with a web fallback or hidden on the web.
7. **No network calls, analytics, ads, accounts or third-party scripts.** If data handling ever changes, update `privacy.html` (both languages) and its test first.
8. **Accessibility**: real `<button>`/`<a>` elements, labels on inputs, `aria-hidden` on decorative icons; screens must work at phone width (375 px) and in landscape.
9. **Update this file** (and `pwa/README.md`) when you change a convention, add a route or feature, or hit a gotcha the hard way.
