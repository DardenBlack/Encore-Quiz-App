# Encore

A responsive music recognition quiz built with React, Vite, and a small Express server. No account or API key required.

## Run locally

Requires Node.js 20.19+ or 22.12+ (Node 24 LTS recommended).

```sh
npm install
npm run dev
```

Open http://localhost:5173. Set `PORT` to change the port.

## Quiz modes

- **Artist:** search the live iTunes artist catalog, select an artist, and identify their songs. Solo quizzes look up the selected artist's catalog by their unique iTunes ID.
- **Playlist:** select a genre collection, then identify tracks from its curated artists.
- **Random:** identify songs from a mixed selection of artists.
- **Wishlist mix:** save artists with the heart buttons, open Wishlist, and choose **Play wishlist mix**. Songs are balanced across saved artists so a larger catalog doesn't dominate. Each quiz includes up to 10 saved artists, picked afresh when the wishlist has more than 10. Artists with fewer songs contribute what is available; a quiz still needs 10 unique playable songs overall.

The Wishlist menu lets you search, add and remove artists, or launch a solo quiz for any saved artist. Your wishlist is stored on this device using local storage. Artist search includes loading, no-results, and retry states; requests are debounced and canceled when the search changes.

Every quiz contains 10 unique songs, four title choices per song, and streamed clips limited to 10 seconds. Replay clips as needed; answers have no time limit. Answers lock immediately and advance after one second of feedback. Skip records an incorrect answer. Results include the score, correct titles, your answers, and links to the full tracks. The latest 50 quiz scores are saved in this browser's local storage.

## Music source

The server queries the [iTunes Search API](https://performance-partners.apple.com/search-api). Audio streams directly from the provider and requires internet access. Song metadata is cached in memory for one hour; audio is never downloaded or cached by the app. Catalog availability varies by artist and region. API failures, insufficient tracks, blocked autoplay, and unavailable previews have user-facing recovery controls. Genre collections are curated artist groups rather than imported personal playlists.

Previews are provided courtesy of iTunes. Before a public or commercial launch, review the provider's [promotional content terms](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/) and obtain a music source licensed for your intended use.

## Build and verify

```sh
npm run build
npm start
npm test
npx playwright install chromium
npm run test:e2e
```

`npm start` serves the production build and API together. Unit and API tests verify artist identity, API validation and errors, quiz generation, wishlist validation, and balanced mixes. Browser tests use deterministic song fixtures and a mock audio player to verify timing controls, all ten rounds, score persistence, catalog search, saved wishlist management, solo and mixed quizzes, failures, and mobile layout. Live preview availability depends on the external provider. To use an installed Chrome browser instead of Playwright Chromium, run `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e`.
