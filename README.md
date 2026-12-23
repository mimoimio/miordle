# Miordle

A daily and unlimited Wordle-style game built with React, TypeScript, Vite, and Tailwind CSS. Deployed as a static site on GitHub Pages.

## Features

- **Main menu** to pick between **Daily** (one puzzle per day, flips at midnight Malaysia time, UTC+8) and **Unlimited** (random words).
- **Local persistence** in `localStorage`: per-mode stats, the in-progress unlimited round, and the current daily.
- **Daily timer**: starts the first time you open the daily each day, never resets, pauses nothing — it's wall-clock from first open to finish. The daily leaderboard sorts by fewest guesses, then fastest time.
- **Leaderboards** (with Firebase): today's daily board (solvers only) and lifetime boards for most solved and most points (daily only: 1 guess = 6 pts … 6 guesses = 1 pt, loss = 0).
- **Post-game daily modal**: after any finished daily (win or loss), shows the result, a Share button, today's top-5 leaderboard, and a sign-in prompt when signed out (returns to the modal after signing in so the board refreshes).
- **Accounts**: Google or email/password, with play-first support — sign in only when you want your scores on the boards. Existing local daily stats upload on first sign-in.
- Works offline/locally with no backend configured; accounts and leaderboards simply stay hidden.

## Development

```bash
npm install
npm run dev
```

Other scripts: `npm run build`, `npm run lint`, `npm run preview`.

## Firebase setup (accounts + leaderboards)

The app runs fully without Firebase. To enable sign-in and leaderboards:

1. Create a free Firebase project at <https://console.firebase.google.com> (Spark plan, no card needed).
2. **Authentication → Get started**: enable **Google** and **Email/Password** providers.
3. **Firestore Database → Create database**: production mode, choose a region.
4. Deploy the security rules and indexes from this repo, either with the Firebase CLI:
   ```bash
   npx firebase-tools deploy --only firestore:rules,firestore:indexes --project <your-project-id>
   ```
   or by pasting `firestore.rules` into the console Rules tab and creating the composite index from `firestore.indexes.json` when prompted.
5. **Project settings → Your apps → Web app**: copy the web config into `.env.local` (see `.env.example`):
   ```
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
6. **Authentication → Settings → Authorized domains**: add your GitHub Pages domain (e.g. `yourname.github.io`) so Google sign-in works there. `localhost` is already authorized.
7. For the GitHub Pages build, add the same six names as **repository variables** (Settings → Secrets and variables → Actions → Variables). The deploy workflow passes them to `npm run build`.

### Data model

- `users/{uid}`: `displayName`, `totalSolved`, `totalPoints`, `createdAt`, `migrated`. Publicly readable (no email stored); only the owner can write.
- `dailyResults/{dayIndex}/entries/{uid}`: one document per player per day: `solved`, `attempts`, `timeMs`, `name`, `createdAt`. Create-only, so the first finished daily counts. Losses are stored with `solved: false` and kept off the board.

The daily board query (`solved == true`, ordered by `attempts`, then `timeMs`), "my position" counts, and fastest-time queries all use the composite index in `firestore.indexes.json`.
