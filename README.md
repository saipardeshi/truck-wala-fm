# Truck Wala FM · ट्रक वाला FM

_Lambi sadak, purane gaane._ A web radio for 90s Bollywood songs. A hand-painted
truck drives down a highway while a song plays and stops when it pauses, under a
sky that follows the clock (subah, din, shaam, raat; tap the sky button to pick
one). Songs play through YouTube's embedded player.

The "sun rahe hain" count in the top bar is made up: it follows the time of day
and drifts a little, so the radio feels busy. There is no server counting real
listeners.

**Listen online:** https://saipardeshi.github.io/truck-wala-fm/

## Run it

```sh
npm install
npm run dev
```

## Play it on other devices on your Wi-Fi

```sh
npm run share
```

This builds the app and serves it to your local network on port 4173. On a
phone or laptop on the same Wi-Fi, open it **by your PC's name**, not its IP
address:

```
http://<your-pc-name>.local:4173      e.g. http://my-laptop.local:4173
http://<your-pc-name>:4173            works from other Windows PCs
```

YouTube refuses to play embedded videos on a page opened by IP address
(`http://192.168.x.x:4173`, even `127.0.0.1`), so every song fails there
("chalane ki ijazat nahi di"). Find your PC's name with the `hostname`
command. If Windows asks whether Node.js may use the network, allow it. Stop
sharing with Ctrl+C.

## Put it online (GitHub Pages)

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builds the app
and publishes it on GitHub Pages, free, every time `main` changes. It's live
at https://saipardeshi.github.io/truck-wala-fm/.

One-time setup: on GitHub, open the repository's **Settings → Pages**, and
under **Build and deployment** set **Source** to **GitHub Actions**. (Pages on
a free account needs the repository to be public.) After that, every push or
merge to `main` updates the site in a minute or two; the **Actions** tab shows
each deploy. To redeploy without a change, run the workflow from that tab.

The site lives under `/truck-wala-fm/`, so the workflow builds with
`--base=/truck-wala-fm/`. `npm run dev` and `npm run share` still serve from
`/`.

## The songs

The playlist has two parts, joined in [`src/songs.js`](src/songs.js):

- **Favourites:** 12 hand-picked 90s Bollywood songs written out in
  `songs.js`. They play first. Each points at the official upload on the
  label's or producer's YouTube channel (Ishtar Music, Tips, T-Series, YRF,
  Sony Music India, Vidhu Vinod Chopra Films).
- **The big list:** famous 1990–2005 film songs in
  [`src/songs.generated.json`](src/songs.generated.json), built by
  `npm run playlist` (below). Don't edit it by hand; rebuild it.

The song list has a search box (title, film, singer or year; spelling
variations like "Dheere" / "Dhire" still match, and Enter plays the first
match) and a Shuffle toggle. In shuffle mode, Previous goes back through the
songs you actually heard.

Tap the ♥ next to a song (or **Pasand** under the player) to keep it in your
favourites. The list's **Pasand** tab shows them; start a song from there and
Next and Shuffle stay within your favourites. **Haal hi mein** shows the last
50 songs you played. Both are saved in your browser (`localStorage`), so they
stay on that browser and device only.

To add or swap a favourite, give it the YouTube video ID (the 11 characters after
`watch?v=`) or the whole YouTube link:

```js
{ title: 'Tujhe Dekha Toh', film: 'Dilwale Dulhania Le Jayenge', year: 1995, singer: 'Lata Mangeshkar, Kumar Sanu', videoId: 'cNV5hLSa9H8' },
```

Songs without an ID show as "ID chahiye" in the list and are skipped. If
YouTube won't play a song (the video was taken down, or its owner doesn't allow
it on other sites), the radio says so for a moment and moves on to the next
one by itself; the song shows "Nahi chala" in the list until you reload. After
5 failures in a row it stops and asks you to check your connection. To fix a
favourite that fails, give it another upload of that song.

## Building the big playlist

`npm run playlist` collects songs from the official YouTube channels of the
big film-music labels (T-Series, Tips, Ishtar, Sony Music India, Saregama,
YRF, Zee Music, Rajshri, Shemaroo, Universal). It keeps only songs from Hindi
films released 1990–2005 (checked against Wikipedia's yearly film lists), skips
jukeboxes, remixes, covers, trailers and scenes, and keeps one upload per song.
It also checks that every video is public, embeddable, not age-restricted,
playable in India, and between 2½ and 12 minutes long. The most-viewed songs
win.

It needs a free YouTube Data API v3 key:

1. In [Google Cloud Console](https://console.cloud.google.com/), create a
   project, enable **YouTube Data API v3**, and create an **API key**
   (APIs & Services → Credentials).
2. Create a file named `.env.local` in the project folder with one line:

   ```sh
   YT_API_KEY=your-key-here
   ```

   `.env.local` is git-ignored, and the key is only used by the script; it is
   never bundled into the app.
3. Run it:

   ```sh
   npm run playlist                  # writes 1000 songs to src/songs.generated.json
   npm run playlist -- --limit 500   # a different size
   ```

A full run uses a few thousand of the key's 10,000 free daily quota units.
Responses are cached in `node_modules/.cache/truck-wala-fm`, so re-runs on the
same day cost almost nothing. If a video turns out not to play in the app, add
its ID to [`scripts/embed-blocklist.json`](scripts/embed-blocklist.json) and run
the script again.

## Scripts

- `npm run dev`: start the dev server
- `npm run build`: production build into `dist/`
- `npm run lint`: lint with oxlint
- `npm run preview`: serve the production build
- `npm run share`: build and serve it to devices on your Wi-Fi (port 4173)
- `npm run playlist`: rebuild `src/songs.generated.json` (needs `YT_API_KEY`)
