#!/usr/bin/env node
/**
 * Builds src/songs.generated.json: famous Hindi film songs from 1990–2005,
 * taken from official label channels on YouTube via the YouTube Data API v3.
 *
 *   1. Film titles and release years come from Wikipedia's
 *      "List of Hindi films of <year>" pages.
 *   2. Every upload of the channels in CHANNELS is listed. A video is kept
 *      only if its title names exactly one of those films.
 *   3. It must be public, embeddable, playable in India, not age-restricted,
 *      2½–12 minutes long, and not a jukebox, remix, cover, trailer, etc.
 *   4. One upload per song (full video preferred over lyrical), ranked by
 *      views; the top --limit songs are written out.
 *
 * Usage:
 *   Put YT_API_KEY=... in .env.local (git-ignored), then
 *   npm run playlist                  # 1000 songs → src/songs.generated.json
 *   npm run playlist -- --limit 1400 --out some/file.json
 *
 * Video IDs listed in scripts/embed-blocklist.json are skipped: those passed
 * the API checks but still refused to play inside the app's embedded player.
 *
 * Quota: a few thousand of the default 10,000 daily units on the first run.
 * API responses are cached in node_modules/.cache/truck-wala-fm for a day, so
 * reruns cost almost nothing.
 */

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const path = (p) => `${root}${p}`

let KEY = '' // set in main(); never printed

const FIRST_YEAR = 1990
const LAST_YEAR = 2005

// Official label / producer channels, found from one known video on each
// (resolved to a channel ID by the API), plus a few looked up by handle.
const CHANNELS = [
  { name: 'T-Series', seedVideo: 'KeyfUuXPOcY' },
  { name: 'T-Series Bollywood Classics', seedVideo: 'llfkNB3rRTc' },
  { name: 'Tips Official', seedVideo: 'QKfGl39ZJWI' },
  { name: 'Ishtar Music', seedVideo: 'bH_8yww6BAI' },
  { name: 'Sony Music India', seedVideo: 'WlWlGlvN4L4' },
  { name: 'Saregama Music', seedVideo: 'htMvfOfixuM' },
  { name: 'YRF', seedVideo: 'cNV5hLSa9H8' },
  { name: 'Shemaroo Filmi Gaane', seedVideo: '17LL_iqlHE8' },
  { name: 'Vidhu Vinod Chopra Films', seedVideo: 'fTauOK8J-U8' },
  { name: 'Zee Music Company', handle: '@zeemusiccompany' },
  { name: 'Rajshri', handle: '@rajshri' },
  { name: 'Universal Music India', handle: '@UniversalMusicIndia' },
]

const SKIP_WORDS =
  /\b(jukebox|non[- ]?stop|mash-?up|medley|remix|re-?mix|lo-?fi|slowed|reverb|8d|jhankar|karaoke|instrumental|cover|unplugged|recreat\w*|years of|teaser|trailer|promo|scene|dialogues?|full movie|movie clip|making of|behind the scenes|bts|#shorts|shorts|status|ringtone|bgm|best of|top \d+|back to back|hits of|playlist|compilation|reaction|tribute|live|concert|interview|rehearsal|dance cover|tutorial|female version|male version|version 2)\b/i

const SINGERS = [
  'Lata Mangeshkar', 'Asha Bhosle', 'Kumar Sanu', 'Alka Yagnik', 'Udit Narayan',
  'Kavita Krishnamurthy', 'Sonu Nigam', 'Abhijeet', 'Anuradha Paudwal', 'Sadhana Sargam',
  'Mohammed Aziz', 'Amit Kumar', 'Vinod Rathod', 'Kumar Sanu', 'Poornima', 'Jaspinder Narula',
  'Hariharan', 'Sukhwinder Singh', 'Sapna Awasthi', 'Hema Sardesai', 'KK', 'Shaan',
  'Sunidhi Chauhan', 'Shreya Ghoshal', 'Kunal Ganjawala', 'Adnan Sami', 'Babul Supriyo',
  'Kailash Kher', 'Himesh Reshammiya', 'Lucky Ali', 'Jagjit Singh', 'Roop Kumar Rathod',
  'Suresh Wadkar', 'Pankaj Udhas', 'Mohit Chauhan', 'Shankar Mahadevan',
  'Sonu Kakkar', 'Kavita Seth', 'Mahalakshmi Iyer',
  'Chitra', 'K. S. Chithra', 'S. P. Balasubrahmanyam', 'SP Balasubrahmanyam', 'Mika Singh',
  'Daler Mehndi', 'Richa Sharma', 'Jaspinder Narula', 'Shweta Shetty', 'Anuradha Sriram',
  'Altaf Raja', 'Atif Aslam', 'Ila Arun', 'Bali Brahmabhatt',
  'Nitin Mukesh', 'Manhar Udhas', 'Mohammed Rafi',
].filter((name, i, all) => all.indexOf(name) === i)

// ─── Small helpers ──────────────────────────────────────────────────────────

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '')

/** A loose key so "Tujhe Dekha To" and "Tujhe Dekha Toh" count as one song. */
const songKey = (title, film) =>
  `${norm(film)}::${norm(title).replace(/h/g, '').replace(/(.)\1+/g, '$1').slice(0, 14)}`

const cacheDir = path('node_modules/.cache/truck-wala-fm')
mkdirSync(cacheDir, { recursive: true })

let quota = 0
const redact = (text) => (KEY ? text.replaceAll(KEY, '***') : text)

async function cachedJson(url, { maxAgeHours = 24, label = url, cost = 0 } = {}) {
  const file = `${cacheDir}/${createHash('sha1').update(redact(url)).digest('hex')}.json`
  if (existsSync(file)) {
    const cached = JSON.parse(readFileSync(file, 'utf8'))
    if (Date.now() - cached.at < maxAgeHours * 3_600_000) return cached.body
  }
  for (let attempt = 1; ; attempt++) {
    quota += cost
    const res = await fetch(url, { headers: { 'user-agent': 'TruckWalaFM-playlist-builder/1.0' } })
    if (res.ok) {
      const body = await res.json()
      writeFileSync(file, JSON.stringify({ at: Date.now(), body }))
      return body
    }
    const text = await res.text()
    if (attempt < 6 && (res.status === 429 || res.status >= 500)) {
      const retryAfter = Number(res.headers.get('retry-after'))
      await sleep(retryAfter > 0 ? retryAfter * 1000 : 2000 * attempt)
      continue
    }
    throw new Error(redact(`${label}: HTTP ${res.status} ${text.slice(0, 300)}`))
  }
}

function yt(endpoint, params) {
  const query = new URLSearchParams({ ...params, key: KEY })
  return cachedJson(`https://www.googleapis.com/youtube/v3/${endpoint}?${query}`, {
    label: `YouTube API ${endpoint}`,
    cost: 1,
  })
}

async function pool(items, size, task) {
  const results = new Array(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++
        results[i] = await task(items[i], i)
      }
    }),
  )
  return results
}

// ─── 1. Films and years from Wikipedia ──────────────────────────────────────

async function filmTitlesOf(year) {
  const page = `List of Hindi films of ${year}`
  const url =
    'https://en.wikipedia.org/w/api.php?action=parse&format=json&formatversion=2&redirects=1&prop=wikitext&page=' +
    encodeURIComponent(page)
  const body = await cachedJson(url, { maxAgeHours: 24 * 30, label: `Wikipedia "${page}"` })
  const wikitext = body.parse?.wikitext ?? ''
  const titles = new Set()
  for (const m of wikitext.matchAll(/''\s*\[\[([^\]|]+)(?:\|([^\]]+))?\]\]\s*''/g)) {
    titles.add((m[2] ?? m[1]).replace(/\s*\([^)]*\bfilm\)\s*$/i, '').trim())
  }
  for (const m of wikitext.matchAll(/^\|\s*''([^'[\]{}|<>]{2,60})''\s*$/gm)) titles.add(m[1].trim())
  return titles
}

/**
 * Films released 1990–2005, keyed by normalised title. When the same title
 * was used for another film:
 *  - a later one (Dilwale 1994/2015, Agneepath 1990/2012…) sets `reusedLater`,
 *    and the video title must state the year to count;
 *  - an earlier one (Devdas 1955/2002…) sets `reusedEarlier`, and the video
 *    must not name classic-era singers unless it states the year.
 */
async function loadFilms() {
  // One request at a time: Wikipedia rate-limits parallel clients.
  const titlesByYear = new Map()
  for (let year = 1950; year <= 2025; year++) titlesByYear.set(year, await filmTitlesOf(year))
  const films = new Map()
  for (let year = FIRST_YEAR; year <= LAST_YEAR; year++) {
    let added = 0
    for (const title of titlesByYear.get(year)) {
      const key = norm(title)
      if (key.length < 3 || films.has(key)) continue // keep the earliest year
      films.set(key, { title, year, reusedLater: false, reusedEarlier: false })
      added++
    }
    console.log(`  ${year}: ${added} films`)
  }
  for (const [year, titles] of titlesByYear) {
    if (year >= FIRST_YEAR && year <= LAST_YEAR) continue
    for (const title of titles) {
      const film = films.get(norm(title))
      if (!film) continue
      if (year > LAST_YEAR) film.reusedLater = true
      else film.reusedEarlier = true
    }
  }
  return films
}

const CLASSIC_SINGERS =
  /\b(mohammed rafi|mohd\.? rafi|rafi|mukesh|talat mahmood|geeta dutt|manna dey|hemant kumar|shamshad begum|suraiya|noor jehan|mahendra kapoor|kishore kumar)\b/i

// ─── 2. Channel uploads ─────────────────────────────────────────────────────

async function resolveChannels() {
  const seeds = CHANNELS.filter((c) => c.seedVideo).map((c) => c.seedVideo)
  const { items = [] } = await yt('videos', { part: 'snippet', id: seeds.join(','), maxResults: 50 })
  const bySeed = new Map(items.map((v) => [v.id, v.snippet]))
  const resolved = []
  for (const channel of CHANNELS) {
    let id = null
    let title = channel.name
    if (channel.seedVideo) {
      const snippet = bySeed.get(channel.seedVideo)
      id = snippet?.channelId
      title = snippet?.channelTitle ?? title
    } else {
      const res = await yt('channels', { part: 'snippet', forHandle: channel.handle })
      id = res.items?.[0]?.id
      title = res.items?.[0]?.snippet?.title ?? title
    }
    if (!id) {
      console.warn(`  ! could not find channel "${channel.name}", skipping it`)
      continue
    }
    resolved.push({ id, title })
  }
  const details = await yt('channels', {
    part: 'contentDetails,statistics',
    id: resolved.map((c) => c.id).join(','),
    maxResults: 50,
  })
  const uploadsOf = new Map(details.items.map((c) => [c.id, c]))
  return resolved.map((c) => ({
    ...c,
    uploads: uploadsOf.get(c.id)?.contentDetails.relatedPlaylists.uploads,
    videoCount: Number(uploadsOf.get(c.id)?.statistics.videoCount ?? 0),
  }))
}

async function listUploads(channel) {
  const videos = []
  let pageToken
  do {
    const page = await yt('playlistItems', {
      part: 'snippet',
      playlistId: channel.uploads,
      maxResults: 50,
      ...(pageToken && { pageToken }),
    })
    for (const item of page.items ?? []) {
      const id = item.snippet.resourceId?.videoId
      if (id) videos.push({ id, title: item.snippet.title, channel: channel.title })
    }
    pageToken = page.nextPageToken
  } while (pageToken)
  return videos
}

// ─── 3. Matching titles to films ────────────────────────────────────────────

const SEPARATORS = /\s*[|•｜]\s*|\s+[-–—]\s+|\s*:\s+|\s*[()[\]]\s*|\s*,\s*/

function filmIn(videoTitle, films) {
  const parts = videoTitle
    .split(SEPARATORS)
    .map((p) => p.replace(/^(movie|film|from)\s*[:-]?\s*/i, '').replace(/\s*\b(19|20)\d\d\b\s*$/, ''))
    .filter(Boolean)
  const matches = new Map()
  parts.forEach((part, i) => {
    // Also try a part joined with the next one, for titles like "1942: A Love Story".
    for (const text of [part, `${part} ${parts[i + 1] ?? ''}`]) {
      const film = films.get(norm(text))
      if (film) matches.set(film.title, film)
    }
  })
  if (matches.size !== 1) return null
  const film = [...matches.values()][0]
  const yearsInTitle = [...videoTitle.matchAll(/\b(19[5-9]\d|20[0-3]\d)\b/g)].map((m) => Number(m[1]))
  const statesYear = yearsInTitle.includes(film.year)
  if (yearsInTitle.length && !statesYear) return null
  if (film.reusedLater && !statesYear) return null
  if (film.reusedEarlier && !statesYear && CLASSIC_SINGERS.test(videoTitle)) return null
  return film
}

const NOISE =
  /\b(full|official|hd|4k|8k|uhd|1080p|video|videos|song|songs|audio|lyrical|lyrics?|with lyrics|remastered|title|track|new|old|hindi|bollywood|superhit|evergreen|romantic|sad|hit)\b/gi

function songTitleFrom(videoTitle, film) {
  let title = videoTitle.replace(/^.{0,40}?\b(video|song|lyrical|audio)\s*:\s*/i, '')
  const parts = title
    .split(/\s*[|•｜]\s*|\s+[-–—]\s+|\s*:\s+/)
    .map((p) => p.trim())
    .filter(Boolean)
  const isFilm = (p) => norm(p.replace(/\(.*?\)/g, '')) === norm(film.title)
  const firstSong = parts.findIndex((p) => !isFilm(p) && norm(p.replace(NOISE, '')).length > 2)
  const titleTrack = parts.findIndex((p) => /^title (track|song)\b/i.test(p))
  if (titleTrack !== -1 && (firstSong === -1 || titleTrack < firstSong)) {
    return `${film.title} (Title Track)`
  }
  let pick = parts[firstSong]
  if (!pick) return null
  pick = pick
    .replace(/\((?:[^)]*\b(full|official|video|lyric|audio|song|hd|4k|8k|remaster|from)\b[^)]*)\)/gi, '')
    .replace(/\b(full video song|full video|video song|full song|lyrical video|lyric video|official video|official audio|audio song|lyrical|full hd|hd video|4k video|8k video|4k|8k|hd)\b/gi, '')
    .replace(/\s+(song|video)\s*$/i, '')
    .replace(/["“”]/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
  if (!pick || pick.length > 60 || norm(pick).length < 3) return null
  // Channels differ in capitalisation ("Ek Ladki ko dekha"); use title case.
  return pick.replace(/(^|[\s(])([a-z])/g, (_, gap, letter) => gap + letter.toUpperCase())
}

// Short forms labels use in titles ("Alka & Udit", "Lata, Kumar Sanu").
const SINGER_ALIASES = {
  Lata: 'Lata Mangeshkar',
  Asha: 'Asha Bhosle',
  Alka: 'Alka Yagnik',
  Udit: 'Udit Narayan',
  Kavita: 'Kavita Krishnamurthy',
  Sukhwinder: 'Sukhwinder Singh',
}

function singersIn(videoTitle) {
  const lower = videoTitle.toLowerCase()
  const has = (name) => {
    const n = name.toLowerCase()
    for (let i = lower.indexOf(n); i !== -1; i = lower.indexOf(n, i + 1)) {
      if (!/[a-z]/.test(lower[i - 1] ?? '') && !/[a-z]/.test(lower[i + n.length] ?? '')) return true
    }
    return false
  }
  const found = new Set()
  for (const name of SINGERS) if (has(name)) found.add(name)
  for (const [short, full] of Object.entries(SINGER_ALIASES)) if (has(short)) found.add(full)
  return [...found].join(', ')
}

function seconds(iso) {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso ?? '')
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0
}

function playableInIndia(details) {
  const r = details.contentDetails.regionRestriction
  if (r?.allowed && !r.allowed.includes('IN')) return false
  if (r?.blocked?.includes('IN')) return false
  return true
}

// ─── Main ───────────────────────────────────────────────────────────────────

export {
  CLASSIC_SINGERS,
  SKIP_WORDS,
  filmIn,
  loadFilms,
  norm,
  playableInIndia,
  seconds,
  singersIn,
  songKey,
  songTitleFrom,
}

if (import.meta.main) await main()

async function main() {
  if (existsSync(path('.env.local'))) process.loadEnvFile(path('.env.local'))
  KEY = process.env.YT_API_KEY?.trim() ?? ''
  if (!KEY) {
    console.error(
      'Missing YT_API_KEY. Create a YouTube Data API v3 key in Google Cloud Console\n' +
        'and add this line to .env.local in the project folder:\n\n  YT_API_KEY=your-key-here\n',
    )
    process.exit(1)
  }

  const args = process.argv.slice(2)
  const arg = (name, fallback) => {
    const i = args.indexOf(`--${name}`)
    return i === -1 ? fallback : args[i + 1]
  }
  const LIMIT = Number(arg('limit', 1000))
  const OUT = arg('out', path('src/songs.generated.json'))
  const started = Date.now()

  console.log('Films 1990–2005 from Wikipedia…')
  const films = await loadFilms()
  console.log(`  ${films.size} film titles\n`)

  console.log('Channels…')
  const channels = await resolveChannels()
  for (const c of channels) console.log(`  ${c.title}: ${c.videoCount.toLocaleString()} videos`)

  console.log('\nListing uploads (this is the slow part on a first run)…')
  const uploads = (
    await pool(channels, 4, async (c) => {
      const list = await listUploads(c)
      console.log(`  ${c.title}: ${list.length.toLocaleString()} uploads listed`)
      return list
    })
  ).flat()

  const blocklist = new Set(
    existsSync(path('scripts/embed-blocklist.json'))
      ? JSON.parse(readFileSync(path('scripts/embed-blocklist.json'), 'utf8'))
      : [],
  )

  // The hand-picked favourites in src/songs.js are kept as they are.
  const favouritesSource = readFileSync(path('src/songs.js'), 'utf8')
  const favouriteIds = new Set([...favouritesSource.matchAll(/videoId: '([\w-]{11})'/g)].map((m) => m[1]))
  const favouriteKeys = new Set(
    [...favouritesSource.matchAll(/title: '([^']+)',\s*film: '([^']+)'/g)].map((m) => songKey(m[1], m[2])),
  )

  const candidates = []
  const seenIds = new Set()
  for (const video of uploads) {
    if (seenIds.has(video.id) || favouriteIds.has(video.id) || blocklist.has(video.id)) continue
    seenIds.add(video.id)
    if (SKIP_WORDS.test(video.title)) continue
    const film = filmIn(video.title, films)
    if (!film) continue
    const title = songTitleFrom(video.title, film)
    if (!title) continue
    candidates.push({ ...video, film, songTitle: title })
  }
  console.log(`\n${uploads.length.toLocaleString()} uploads → ${candidates.length.toLocaleString()} name a 1990–2005 film`)

  console.log('Checking embeddable / region / length / views…')
  const details = new Map()
  const batches = []
  for (let i = 0; i < candidates.length; i += 50) batches.push(candidates.slice(i, i + 50))
  await pool(batches, 4, async (batch) => {
    const res = await yt('videos', {
      part: 'status,contentDetails,statistics',
      id: batch.map((c) => c.id).join(','),
      maxResults: 50,
    })
    for (const v of res.items ?? []) details.set(v.id, v)
  })

  const bySong = new Map()
  for (const c of candidates) {
    const d = details.get(c.id)
    if (!d) continue
    if (d.status.privacyStatus !== 'public' || !d.status.embeddable) continue
    if (d.contentDetails.contentRating?.ytRating === 'ytAgeRestricted') continue
    if (!playableInIndia(d)) continue
    const length = seconds(d.contentDetails.duration)
    if (length < 150 || length > 720) continue

    const views = Number(d.statistics.viewCount ?? 0)
    const lyrical = /lyric/i.test(c.title)
    const key = songKey(c.songTitle, c.film.title)
    if (favouriteKeys.has(key)) continue
    const entry = {
      title: c.songTitle,
      film: c.film.title,
      year: c.film.year,
      singer: singersIn(c.title),
      videoId: c.id,
      channel: c.channel,
      views,
      lyrical,
    }
    const existing = bySong.get(key)
    // Prefer the film video over a lyrical one; otherwise the most viewed upload.
    // A song is ranked by its most viewed upload either way.
    entry.rank = Math.max(views, existing?.rank ?? 0)
    const better =
      !existing ||
      (existing.lyrical && !lyrical && views > existing.views / 5) ||
      (existing.lyrical === lyrical && views > existing.views)
    if (better) bySong.set(key, entry)
    else existing.rank = entry.rank
  }

  const ranked = [...bySong.values()].sort((a, b) => b.rank - a.rank).slice(0, LIMIT)
  const output = ranked.map(({ title, film, year, singer, videoId, channel }) => ({
    title,
    film,
    year,
    ...(singer && { singer }),
    videoId,
    channel,
  }))

  writeFileSync(OUT, `${JSON.stringify(output, null, 2)}\n`)
  const byDecade = output.reduce((acc, s) => ((acc[s.year < 2000 ? '1990s' : '2000–05'] += 1), acc), {
    '1990s': 0,
    '2000–05': 0,
  })
  console.log(
    `\nWrote ${output.length} songs to ${OUT}\n` +
      `  ${byDecade['1990s']} from the 1990s, ${byDecade['2000–05']} from 2000–2005\n` +
      `  ${quota.toLocaleString()} API units used (cached calls are free), ${Math.round((Date.now() - started) / 1000)}s`,
  )
}
