# LingoLearn

[![Deploy](https://github.com/shestmintsev-kirill/LingoLearn/actions/workflows/firebase-hosting-merge.yml/badge.svg)](https://github.com/shestmintsev-kirill/LingoLearn/actions/workflows/firebase-hosting-merge.yml)

Flashcards for learning foreign words. You add the words, the app decides when to show each one again, just before you forget it. It is a PWA: it installs on a phone and works offline.

**[Try the demo](https://english-app-pwa.web.app/?demo)** without an account, or **[open the app](https://english-app-pwa.web.app)** and sign in with Google or an email.

| Start | Study | Type the word |
| :---: | :---: | :---: |
| <img src="docs/screenshots/home.png" width="250" alt="Start screen: 16 cards to learn, topic, session size and a way to study"> | <img src="docs/screenshots/study.png" width="250" alt="A card with the Italian word “pane”, an example and buttons to listen"> | <img src="docs/screenshots/typing.png" width="250" alt="Dark theme: a word typed with a mistake is marked “Almost”"> |
| **Cards** | **Hard words** | **Activity** |
| <img src="docs/screenshots/library.png" width="250" alt="List of cards with levels, topics and the time until the next review"> | <img src="docs/screenshots/hard.png" width="250" alt="Dark theme: hard cards with a button to practice them"> | <img src="docs/screenshots/activity.png" width="250" alt="A 9-day streak and a chart of cards learned in the last 7 days"> |

## Features

- **Spaced repetition** with the FSRS-6 algorithm: the interval of every card depends on how well you remember it.
- **Three ways to study**: word first, both sides at random, or typing the word with a check that tells a typo from a mistake.
- **Hard words** you keep forgetting are gathered in one place and can be practiced at any time.
- **Reading aloud** of words and examples, with a choice of voice, speed and pitch.
- **Profiles** for English, French, German, Italian and Spanish, each with its own cards and settings.
- **Topics** to group cards and learn only one of them at a time.
- **Undo** of the last answer, swipes, keyboard control, light and dark themes.
- **Import and export** of cards as JSON.
- **Your data is yours**: a plain page about what is stored, and an account that can be deleted with everything in it.
- **A streak** and a chart of the last seven days.

## How it is built

Vue 3, Vite, Quasar, Pinia, Firebase Auth and Firestore. There is no backend of its own: the app talks to Firestore directly, and [security rules](firestore.rules) let everyone read and write only their own data.

Some of the more interesting parts:

- **Offline first.** The promise of a Firestore write does not resolve until the server answers, so offline it would hang forever. [`offline.js`](src/helpers/offline.js) waits only briefly, lets the user go on and shows an error if it comes later.
- **Several devices at once.** Cards and settings arrive live. [`liveData.js`](src/helpers/liveData.js) subscribes again after an error, because Firestore drops a failed listener for good. Statistics are only incremented, so devices do not overwrite each other.
- **Scheduling.** [`cardSchedule.js`](src/helpers/cardSchedule.js) keeps the memory state of a card on the card itself. Cards answered before FSRS was added move to it without losing progress.
- **A session as a separate module.** [`useStudySession.js`](src/views/Cards/useStudySession.js) holds the queue, answers and undo. A usual session and a practice differ only in their [source of cards](src/views/Cards/sessionSources.js).
- **The iOS keyboard** opens only for a focus made during a tap. [`keyboard.js`](src/helpers/keyboard.js) holds it open until the next card is on the screen.
- **A demo without a server.** [It](src/services/demo.js) is the same app on a Firestore that lives in memory with the network turned off, so a visitor can change anything and nothing is sent.
- **Private error reports.** They never include the text of an error, because it may quote a card.

## Tests

- **Scenarios** open the whole app, press buttons by their visible names and check both the screen and the saved documents. Firestore is replaced by an [in-memory version](tests/support/fakeFirestore.js) that can go offline or refuse access.
- **Unit tests** cover the pure logic: scheduling, queues, import, typo checks.
- **Security rules** are tested in the Firebase emulator.

GitHub Actions runs lint and all the tests before every deploy.

## Running it locally

Node.js 26 is required (`nvm use` reads `.nvmrc`).

```sh
npm install
npm run test:unit
```

The tests need no keys. To start the app, copy `.env.example` to `.env` and add a Firebase web API key. The rest of the Firebase settings are in [`src/plugins/firebase.js`](src/plugins/firebase.js): point them to your own project, otherwise the app works with the production database.

| Command | What it does |
| --- | --- |
| `npm run serve` | dev server |
| `npm run build` | production build |
| `npm run test:unit` | unit tests and scenarios |
| `npm run test:rules` | tests of the security rules, needs Java 25 |
| `npm run lint` | ESLint |

The structure of the project and its rules are described in [AGENTS.md](AGENTS.md).
