# Encore

A responsive music recognition quiz built with React and Vite. Runs locally and as a static GitHub Pages site. No account, API key, or hosted backend required.

The header includes an EN / UA language selector. English is the default; Ukrainian translates the interface, controls, instructions, results, and errors. Your choice is saved on this device. Artist and song names keep their catalog spelling, and switching languages during a quiz preserves progress.

## Run locally

Requires Node.js 20.19+ or 22.12+ (Node 24 LTS recommended).

```sh
npm install
npm run dev
```

Open http://localhost:5173. Set `PORT` to change the port.

To test the exact static version that is published to GitHub Pages:

```sh
npm run build
npm run preview
```

Open http://localhost:4173. Music search and all quiz modes work directly in the browser in this build. Internet access is required for the music catalog and previews.

## Deploy to GitHub Pages

1. Push this project, including `.github/workflows/deploy-pages.yml` and `package-lock.json`, to a GitHub repository on `main` or `master`.
2. In the repository's **Settings → Pages → Build and deployment**, set **Source** to **GitHub Actions**.
3. Open **Actions → Deploy Encore to GitHub Pages** and wait for the workflow to finish. You can also start it with **Run workflow**.
4. Open the URL shown by the deployment, usually `https://USERNAME.github.io/REPOSITORY/`.

The workflow installs dependencies, runs tests, builds the app, tests it on a static-only host under `/music-quiz/`, and publishes `dist/`. Builds use relative asset paths, so the same output works at a repository subpath, a user site, or a custom domain. You do not need to edit a repository name in the Vite configuration.

Publish the **contents of `dist/`**, not the source `index.html`. The source HTML references JSX that must first be compiled by Vite. GitHub Pages cannot run the Express development server or its `/api` endpoints; the production build calls iTunes directly and includes a callback fallback for browsers that block cross-origin fetch. The `.nojekyll` file is included in the output for static hosting.

## Quiz modes

- **Artist:** search the live iTunes artist catalog, select an artist, and identify their songs. Solo quizzes look up the selected artist's catalog by their unique iTunes ID.
- **Playlist:** select a genre collection, then identify tracks from its curated artists.
- **Random:** identify songs from a mixed selection of artists.
- **Wishlist mix:** save artists with the heart buttons, open Wishlist, and choose **Play wishlist mix**. Songs are balanced across saved artists so a larger catalog doesn't dominate. Each quiz includes up to 10 saved artists, picked afresh when the wishlist has more than 10. Artists with fewer songs contribute what is available; a quiz still needs 10 unique playable songs overall.

The Wishlist menu lets you search, add and remove artists, or launch a solo quiz for any saved artist. Your wishlist is stored on this device using local storage. Artist search includes loading, no-results, and retry states; requests are debounced and canceled when the search changes.

Every quiz contains 10 unique songs, four title choices per song, and streamed clips limited to 10 seconds. Replay clips as needed; answers have no time limit. Answers lock immediately and advance after one second of feedback. Skip records an incorrect answer. Results include the score, correct titles, your answers, and links to the full tracks. The latest 50 quiz scores are saved in this browser's local storage.

## Music source

The app queries the [iTunes Search API](https://performance-partners.apple.com/search-api). Local development uses a small Express proxy; production and GitHub Pages query the provider directly from the browser. Both paths share the same catalog queries, artist filtering, and song metadata normalization. The browser loader uses timeouts compatible with older Safari versions. Failed, blocked, or unreadable fetch requests fall back to the provider's callback transport with a fresh deadline; canceled searches do not fall back. Provider rate limits get a specific retry message. Identical in-flight quiz requests are shared, and successful catalog metadata is cached for one hour, including a bounded session-storage cache that survives refreshes. Storage-blocked/private browsing falls back to memory. Audio is streamed directly and is never downloaded or cached by the app. Catalog availability varies by artist and region. API failures, insufficient tracks, blocked autoplay, and unavailable previews have user-facing recovery controls. Genre collections are curated artist groups rather than imported personal playlists.

Previews are provided courtesy of iTunes. Before a public or commercial launch, review the provider's [promotional content terms](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/) and obtain a music source licensed for your intended use.

## Build and verify

```sh
npm run build
npm start
npm test
npx playwright install chromium webkit
npm run test:e2e
npm run test:pages
```

`npm start` serves the production build with Express if you prefer it over a static host. Unit and API tests verify artist identity, API validation and errors, request caching/cancellation, quiz generation, wishlist validation, and balanced mixes. Browser tests use deterministic song fixtures and a mock audio player to verify timing controls, all ten rounds, score persistence, catalog search, saved wishlist management, solo and mixed quizzes, failures, and mobile layout. `npm run test:pages` builds and tests the production files in Chromium and mobile Safari/WebKit at both `/` and `/music-quiz/` with no backend. It includes direct catalog calls, callback fallback, older iOS API compatibility, slow requests, rate limits, metadata caching across refreshes, artwork paths, saved wishlists, and a complete quiz. The deployment workflow runs both browser projects. Live preview availability depends on the external provider. To use an installed Chrome browser instead of Playwright Chromium, prefix either browser test command with `PLAYWRIGHT_CHANNEL=chrome`.
