# LingoLearn

A PWA with flashcards for learning words, used mostly as an installed app on phones. Vue 3 (`<script setup>`, plain JavaScript), Vite, Quasar, Pinia, Firebase Auth and Firestore. There is no backend of our own: the app talks to Firestore directly, and `firestore.rules` protect the data.

## Commands

Node 26 is required (`nvm use` reads `.nvmrc`).

| Command | What it does |
| --- | --- |
| `npm run serve` | dev server, **works with the production Firestore** |
| `npm run test:unit` | all tests, about 10 s |
| `npx vitest run tests/app/study.spec.js` | one file; add `-t "part of the name"` for one test |
| `npm run test:rules` | tests of `firestore.rules` in the Firebase emulator, needs Java 25 |
| `npm run lint` | ESLint, must give no warnings |
| `npm run build` | production build into `dist` |

Before you call a change done, run the tests, lint and build. Look at visual changes in a browser too: phone width, light and dark theme.

## Where things are

- `src/helpers` — logic without UI: `cardSchedule.js` (when a card is due), `learnQueue.js` and `studySession.js` (a session), `profiles.js`, `bulkImport.js` and `cardExport.js`, `offline.js`, `liveData.js` (live updates that survive errors), `topics.js`, `activity.js` (days and the streak), `typedAnswer.js` (checks a typed word), `keyboard.js` (opens it on iOS), `savedSession.js` (an unfinished session on the device).
- `src/stores` — Pinia stores. Only they write to Firestore. `cards.js` keeps all cards of the account and filters them by the active profile. `settings.js` holds the settings of the open profile, `speak.js` reads aloud.
- `src/views` — screens. `Layout.vue` switches them by `?page=`, the router has a single route. A study session is `Cards/useStudySession.js` (the queue, answers, undo) and `Cards/sessionSources.js` (what differs between the usual session and a practice); `Cards.vue` only shows it.
- `src/composables/useCardDialogs.js` — adding, editing, deleting and resetting a card with its windows and messages. `src/services/confirm.js` — a yes or no question.
- `src/common/languages.js` — languages to learn. Articles of a new one go to `typedAnswer.js`.
- `src/components` — dialogs and shared parts. `src/common/icons.js` — every icon under its own name.
- `src/styles/theme.scss` — colors of both themes as CSS variables.
- `tests/unit` — helpers and services, `tests/app` — the whole app, `tests/rules` — access to Firestore, `tests/support` — replacements for Firebase and the browser.

Data in Firestore: cards in `users/{uid}/cards/{id}`, profiles and settings in `settings/{uid}`, learned cards per day in `users/{uid}/stats/{year}`.

## Rules that are easy to break

- **Cards are the user's work.** Do not lose or change them silently. Old cards may have no `profileId`, `topics`, `stability`, `difficulty`, `isLapsed` or `example`, or have spaces around the word: the code must accept them.
- **Topics live only on cards** (`topics: ['food']`), there is no list of them. Compare names with `getTopicKey`, "Food" and "food" are one topic. A topic narrows a session, but never makes a card due earlier.
- **Learning rules** (levels, intervals, FSRS settings, what a mistake costs) change only with the owner's consent. It is FSRS-6 on purpose, see the comment in `cardSchedule.js`.
- **Statistics are only added to**, with `increment`: several devices count the same day. A day starts at 4 am, use `getDayKey`.
- **Practice of hard cards saves nothing**: no levels, dates or statistics, and an unfinished usual session waits untouched.
- **A new profile setting** is added to `defaultProfileSettings`, the settings store saves and restores it from there.
- **No words in `localStorage`**: a saved session holds only ids and marks, see `toQueuedCard`. Its field names are old, saved sessions depend on them.
- **The app only suggests** whether a typed word is right, the answer is the user's: "Again" or "Got it".
- **The app works offline.** The promise of a Firestore write waits for the server, offline it never resolves. Wrap writes in `applyWrite` and reads in `loadDoc`. An empty cache is not an empty account.
- **The demo sends nothing** (`src/services/demo.js`, opened by the button on the login screen or by `?demo`): it has its own Firestore in memory with a made-up project and no network. Whatever talks to the server past `db` must check `isDemo()`.
- **Deleting an account removes everything about the user** (`deleteAccount` in `stores/auth.js`): new data in Firestore must be added to `deleteUserData`, a key in `localStorage` must look like `name_{uid}…`. If the app starts to store or send something new, update `PrivacyDialog.vue`.
- **A user passed to Firebase Auth goes through `toRaw`**: Firebase compares it with its own object, and vuefire keeps a proxy.
- **Listen to Firestore with `subscribe`**, not `onSnapshot`: after an error Firestore drops a listener for good.
- **The account may be open on several devices.** Cards and profiles come live, but which profile is open is up to each device.
- **Report handled errors with `reportError(error, 'place')`**, it goes to Google Analytics. Never send the text of an error: it may quote a card.
- **A batch holds 500 writes** at most, split longer lists by `BATCH_LIMIT`.
- **Installed apps must be able to update.** Do not rename `service-worker.js`, `manifest.json` or the `cacheId`. A new version starts only after the user presses "Update".
- **`q-select` needs `behavior="menu"`**: by default it opens a dialog on phones, and on iOS the screen behind it jumps.
- **Safari translates names of voices**, take them from `helpers/voices.js`.
- **`sass-embedded` stays on 1.x** until Vite supports 2.x.
- Environment variables start with `VUE_APP_`. Never commit `.env` or service account keys: the repository is public.

## Code style

- Tabs, single quotes, no semicolons, no trailing commas. ESLint checks most of it.
- Comments in English, only for what the code cannot say: a reason or a trap.
- UI texts in English, short and plain.
- Use CSS variables instead of fixed colors, and `aria-label` on buttons without text.
- Prefer the platform and the libraries already here to a new dependency.

## Tests

Important behavior gets a test together with the change, and a fixed bug gets a test that fails without the fix.

- **Test what the user or the data would notice**, not how the code is written. No snapshots, no tests of Quasar or of constants, no tests just for coverage.
- Rules and edge cases of a pure function go to `tests/unit`.
- Scenarios go to `tests/app`. They open the real app with `openApp()`, press buttons by their visible names and check the screen and the saved documents:

```js
seedAccount({ cards: { dog: { level: 4 } } })
const { user } = await openApp({ page: 'Library' })
await click(user, 'Add card')
// …
expect(readCard('dog').level).toBe(4)
```

- Firebase is replaced by a database in memory for every test in `tests/support/setup.js`. If the app starts using another Firestore function, add it to `fakeFirestore.js` with the behavior of the real one, errors included.
- Wait with `findBy…` or `waitFor`. A fixed pause is only for checking that nothing happens.
- Make sure a new test can fail: break the code for a moment and run it.

Changed `firestore.rules`? Run `npm run test:rules`. Without Java 25 say so: GitHub runs them before every deploy.

Not covered by tests: real voices, installing and updating the PWA. Check them by hand when you touch them.

## Git and releases

- Commit to `master`, no feature branches needed. Messages follow Conventional Commits (`feat:`, `fix:`, `build:` …) and explain why.
- Do not add AI attribution lines such as `Co-Authored-By`.
- **A push to `master` deploys to production**: GitHub Actions run lint and all tests, build the app and deploy Hosting and Firestore rules. Commit or push only when the owner asks.
