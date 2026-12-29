# Vistara

A fast camera-roll cleaner for iPhone. Swipe right to keep, left to bin, then delete the whole bin with one iOS prompt.
Runs in Expo Go (SDK 58). Photos never leave the phone.

## Run it

    npm install
    npx expo start

Scan the QR code with the iPhone camera, with Expo Go installed. In the app, Settings > Phone check tests library access on that phone.

## Checks

    npm run typecheck
    npm test

## Where things are

- `src/app` screens, one file per route
- `src/features` the deck, similar shots, streaks
- `src/library` reading the photo library, filters, size estimates
- `src/store` and `src/db` decisions, undo and the bin, saved in SQLite
- `src/theme/tokens.ts` colours, type and spacing from `design.md`

## Good to know

- Nothing is deleted until you confirm the iOS prompt in the bin. Deleted items stay in Recently Deleted for up to 30 days.
- iOS does not share file sizes, so space figures are estimates.
- Review history is stored inside Expo Go. Deleting Expo Go deletes it.
- Similar shots loads each photo it compares, which can download originals from iCloud. It only prepares the next few sets.
