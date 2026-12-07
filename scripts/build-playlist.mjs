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
  /\b(jukebox|non[- ]?stop|mash-?up|medley|remix|re-?mix|feat\.?|featuring|mix|re-?fix|dj|indi-?pop|non[- ]film|album|dubbed|hindi version|lo-?fi|slowed|reverb|8d|jhankar|karaoke|instrumental|cover|unplugged|recreat\w*|years of|teaser|trailer|promo|scene|dialogues?|full movie|movie clip|making of|behind the scenes|bts|#shorts|shorts|status|ringtone|bgm|best of|top \d+|back to back|hits of|playlist|compilation|reaction|tribute|live|concert|interview|rehearsal|dance cover|tutorial|female|male|(?:sad|happy|duet|solo) version|version 2|music video|originals?|reprise|remake|reloaded|revisited)\b/i

// Singers, composers and actors who started after 2005. A title naming one is a
// newer song, even when it also mentions an old film's name ("Muqabla | Street
// Dancer 3D | Tanishk B"), so it is skipped.
const MODERN_NAMES =
  /\b(arijit|neha kakkar|jubin|darshan raval|guru randhawa|armaan malik|amaal mallik|tanishk|sachet|parampara thakur|karan aujla|b praak|asees kaur|dhvani bhanushali|honey singh|tulsi kumar|payal dev|vishal mishra|shashwat sachdev|aastha gill|akasa|stebin ben|raftaar|jasleen royal|sachin[- ]jigar|manan bhardwaj|rochak kohli|lijo george|shilpa rao|jonita gandhi|nikhita gandhi|diljit|pawan singh|javed[- ]mohsin|meet bros|kanika kapoor|jasmine sandlas|rashmeet kaur|vayu|ranveer|vicky kaushal|vicky k|bhumi|varun dhawan|varun d|shraddha kapoor|shraddha k|alia bhatt|kartik aaryan|tiger shroff|kiara advani|triptii|tripti dimri|anushka sharma|ayushmann|rajkummar|janhvi|ananya panday|disha patani|kriti sanon|kriti kharbanda|taapsee|nora fatehi|sara ali khan|sidharth malhotra|karan deol|sushant singh rajput|arjun kapoor|sonakshi|parineeti|jacqueline|ranbir|meezaan|pearl v puri|divya khosla|shehnaaz|ishaan khatter|sanya malhotra|radhika madan|yami gautam|ikka|nakash aziz|mohd\.? irfan|mohammed irfan|kunaal vermaa|hiten|dhruwal|priyanka chahar|prem\s*(?:&|and)\s*hardeep|ankit tiwari|yasser desai|millind gaba|harrdy sandhu|jassie gill|mithoon|palak muchhal|neeti mohan|papon|benny dayal|sukriti kakar|altamash faridi|jeet gannguli|rashmi virag|yohani|ammy virk|kangana|manoj muntashir|zain imam|nakaash aziz|devi sri prasad)\b/i

// Films whose title is also a common name in credits ("Ajay - Atul", the actor
// Abbas vs "Ab... Bas!", the band Sanam), or a deity in devotional uploads.
// These only count when the video title states the film's year.
const NAME_LIKE_FILMS = new Set(
  ['Ajay', 'Vayu', 'Yash', 'Parampara', 'Ab... Bas!', 'Sanam', 'Krishna', 'Hanuman', 'Love', 'Mother'].map((t) =>
    t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, ''),
  ),
)

// 90s–2000s actors, so a part of the title that only names the cast is never
// taken as the song's name ("Kal Ho Naa Ho (Title Track) | Shah Rukh Khan, …").
const ACTORS = [
  'Shah Rukh Khan', 'Shahrukh Khan', 'SRK', 'Salman Khan', 'Aamir Khan', 'Akshay Kumar',
  'Ajay Devgn', 'Ajay Devgan', 'Govinda', 'Sunil Shetty', 'Suniel Shetty', 'Sanjay Dutt',
  'Anil Kapoor', 'Jackie Shroff', 'Sunny Deol', 'Bobby Deol', 'Saif Ali Khan', 'Hrithik Roshan',
  'Abhishek Bachchan', 'Amitabh Bachchan', 'Mithun Chakraborty', 'Rishi Kapoor', 'Sanjay Kapoor',
  'Chandrachur Singh', 'Rahul Roy', 'Arshad Warsi', 'Akshaye Khanna', 'Vivek Oberoi',
  'Fardeen Khan', 'Arjun Rampal', 'Shahid Kapoor', 'Tusshar Kapoor', 'Uday Chopra',
  'John Abraham', 'Emraan Hashmi', 'Dino Morea', 'Aftab Shivdasani', 'Jimmy Shergill',
  'Ronit Roy', 'Kamal Sadanah', 'Deepak Tijori', 'Atul Agnihotri', 'Madhuri Dixit', 'Kajol',
  'Karisma Kapoor', 'Karishma Kapoor', 'Juhi Chawla', 'Raveena Tandon', 'Sridevi',
  'Manisha Koirala', 'Urmila Matondkar', 'Tabu', 'Sonali Bendre', 'Shilpa Shetty',
  'Mamta Kulkarni', 'Divya Bharti', 'Pooja Bhatt', 'Mahima Chaudhry', 'Twinkle Khanna',
  'Rani Mukerji', 'Rani Mukherjee', 'Aishwarya Rai', 'Preity Zinta', 'Kareena Kapoor',
  'Ameesha Patel', 'Bipasha Basu', 'Esha Deol', 'Priyanka Chopra', 'Lara Dutta',
  'Sushmita Sen', 'Neelam', 'Ayesha Jhulka', 'Madhoo', 'Namrata Shirodkar', 'Sameera Reddy',
  'Celina Jaitly', 'Amrita Rao', 'Tanushree Dutta', 'Isha Koppikar', 'Gracy Singh',
  'Shamita Shetty', 'Kim Sharma', 'Dia Mirza', 'Bhumika Chawla', 'Pooja Batra', 'Farheen',
  'Anu Agarwal', 'Zeba Bakhtiyar', 'Aishwarya', 'Abhishek', 'Akshay', 'Salman', 'Shahrukh',
  'Aamir', 'Hrithik', 'Madhuri', 'Karisma', 'Karishma', 'Raveena', 'Juhi', 'Kareena', 'Preity',
  'Rani', 'Kajol', 'Sonali', 'Shilpa', 'Twinkle', 'Bipasha', 'Mahima', 'Manisha', 'Urmila',
  'Pooja Bedi', 'Prithvi',
]

// Stars whose careers began around 1990 or later. Naming one tells a 90s film
// apart from an older film of the same name (Kahin Pyaar Na Ho Jaaye 2000).
// Stars who were already big in the 80s (Amitabh, Anil Kapoor, Sridevi…) don't.
const OLDER_STARS = new Set([
  'Amitabh Bachchan', 'Mithun Chakraborty', 'Rishi Kapoor', 'Anil Kapoor', 'Jackie Shroff',
  'Sridevi', 'Sunny Deol', 'Sanjay Dutt', 'Neelam', 'Govinda', 'Juhi Chawla', 'Juhi', 'Aamir',
  'Aamir Khan', 'Madhuri Dixit', 'Madhuri',
])
const ERA_STARS = new RegExp(
  `\\b(${ACTORS.filter((name) => !OLDER_STARS.has(name)).join('|')})\\b`,
  'i',
)

// Composers, lyricists and producers of the era: credited in titles, never a
// song's name ("Deewane | Ajay Devgn | Urmila | Sanjeev Darshan | Kumar Sanu").
const MUSIC_MAKERS = [
  'Nadeem Shravan', 'Anu Malik', 'Jatin Lalit', 'A. R. Rahman', 'AR Rahman', 'A R Rahman',
  'Anand Raj Anand', 'Sanjeev Darshan', 'Anand Milind', 'Viju Shah', 'Rajesh Roshan',
  'Laxmikant Pyarelal', 'Shankar Ehsaan Loy', 'Vishal Shekhar', 'Ismail Darbar', 'Uttam Singh',
  'Aadesh Shrivastava', 'Daboo Malik', 'Dilip Sen Sameer Sen', 'Nikhil Vinay', 'Raamlaxman',
  'Raam Laxman', 'Bappi Lahiri', 'R. D. Burman', 'RD Burman', 'Pritam', 'Sajid Wajid',
  'M. M. Kreem', 'MM Kreem', 'Shiv Hari', 'Vishal Bhardwaj', 'Sandesh Shandilya',
  'Salim Sulaiman', 'Sameer', 'Anand Bakshi', 'Javed Akhtar', 'Gulzar', 'Majrooh Sultanpuri',
  'Rani Malik', 'Dev Kohli', 'Indeevar', 'Faaiz Anwar', 'Nusrat Fateh Ali Khan', 'Mahesh Bhatt',
  'Yash Chopra', 'Karan Johar', 'Sooraj Barjatya', 'Subhash Ghai',
]

// Classic-era singers: credited in some titles, never a song's name.
const CLASSIC_NAMES = ['Kishore Kumar', 'Mukesh', 'Manna Dey', 'Talat Mahmood', 'Hemant Kumar', 'Geeta Dutt', 'Mohd Rafi', 'Rafi']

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

/**
 * A title spelt loosely, so different spellings of the same Hindi words read the
 * same: "Dheere" / "Dhire", "Pooch" / "Puch", "Zara" / "Jara", "Toh" / "To".
 */
const spell = (s) =>
  norm(s)
    .replaceAll('ee', 'i')
    .replaceAll('oo', 'u')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/y/g, 'i')
    .replace(/h/g, '')
    .replace(/(.)\1+/g, '$1')

/** A loose key so "Tujhe Dekha To" and "Tujhe Dekha Toh" count as one song. */
const songKey = (title, film) => `${norm(film)}::${spell(title).slice(0, 14)}`

const words = (s) => s.split(/[^A-Za-z0-9]+/).filter(Boolean)

/**
 * The title without the film's name tacked on the end, as some uploads have it
 * ("Woh Ho Tum Muskaan" → "Woh Ho Tum"). Only used to spot the same song twice:
 * plenty of real titles end with the film's name ("Baazigar O Baazigar").
 */
function withoutFilm(title, film) {
  const t = words(title)
  const f = words(film)
  if (f.length === 0 || t.length - f.length < 2) return title
  const endsWithFilm = t.slice(-f.length).map(spell).join(' ') === f.map(spell).join(' ')
  return endsWithFilm ? t.slice(0, -f.length).join(' ') : title
}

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
 *  - an earlier one (Devdas 1955/2002, Masoom 1983/1996…) sets
 *    `reusedEarlier`, and the video must state the year or name a singer of
 *    the 90s–2000s (and no classic-era singer);
 *  - another one within 1990–2005 (Barsaat 1995/2005) lists both in `years`;
 *    the year is shown only when the video title states it.
 * `films.others` holds titles of films from outside 1990–2005, so a video of
 * a newer film whose song happens to share an old film's name ("Shararat |
 * Dhurandhar") can be told apart.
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
      if (key.length < 3) continue
      const known = films.get(key)
      if (known) {
        if (!known.years.includes(year)) known.years.push(year)
        continue
      }
      films.set(key, { title, year, years: [year], reusedLater: false, reusedEarlier: false })
      added++
    }
    console.log(`  ${year}: ${added} films`)
  }
  films.others = new Set()
  for (const [year, titles] of titlesByYear) {
    if (year >= FIRST_YEAR && year <= LAST_YEAR) continue
    for (const title of titles) {
      const key = norm(title)
      const film = films.get(key)
      if (!film) {
        if (key.length >= 5) films.others.add(key)
        continue
      }
      if (year > LAST_YEAR) film.reusedLater = true
      else film.reusedEarlier = true
    }
  }
  return films
}

const CLASSIC_SINGERS =
  /\b(mohammed rafi|mohd\.? rafi|rafi|mukesh|talat mahmood|geeta dutt|manna dey|hemant kumar|shamshad begum|suraiya|noor jehan|mahendra kapoor|kishore kumar|dev anand|sahir|old is gold|black (?:and|&) white|rajesh khanna|shammi kapoor|raj kapoor|dilip kumar|guru dutt|waheeda rehman|nutan|madhubala|meena kumari|vyjayanthimala|asha parekh|mumtaz|sharmila tagore|zeenat aman|shashi kapoor|sunil dutt|manoj kumar|sanjeev kumar|r\.? ?d\.? burman|s\.? ?d\.? burman|shankar jaikishan|kalyanji anandji|madan mohan|naushad|o\.? ?p\.? nayyar|hasrat jaipuri|shailendra|shakeel badayuni)\b/i

// People who only appear on uploads of 1950s–80s films. With one of these and
// no year from 1990–2005 in the title, the video is an old film's song even
// when a newer film has the same name (Albela 1951/2001, Hum Kisise Kum Nahin
// 1977/2002), including when Wikipedia spells the old title differently.
const OLD_FILM_MARKERS =
  /\b(moh?a?mm?ed rafi|mohd\.? rafi|kishore kumar|talat mahmood|geeta dutt|shamshad begum|suraiya|noor jehan|hemant kumar|dev anand|sahir|old is gold|black (?:and|&) white|dilip kumar|raj kapoor|guru dutt|madhubala|meena kumari|nutan|suchitra sen|geeta bali|bhagwan dada|vyjayanthimala|s\.? ?d\.? burman|shankar[- ]jaikishan|o\.? ?p\.? nayyar|naushad|shakeel badayuni|hasrat jaipuri|zeenat(?: aman)?)\b/i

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

const SEPARATORS = /\s*[|•｜]\s*|\s+[-–—]\s+|\s+[-–—](?=\S)|\s*:\s+|\s*[()[\]]\s*|\s*,\s*/

function filmIn(videoTitle, films) {
  if (MODERN_NAMES.test(videoTitle)) return null
  const parts = videoTitle
    .split(SEPARATORS)
    .map((p) =>
      p
        .replace(/^(movie|film|from)\s*[:-]?\s*/i, '')
        .replace(/\s*\b(19|20)\d\d\b\s*$/, '')
        .replace(/\s+(songs?|movie|film)$/i, ''),
    )
    .filter(Boolean)
  // "Divya Bharti, Prithvi": in a list of people, a name that is also a
  // film's (Prithvi 1997) is a credit, not the film.
  const castNames = new Set(
    videoTitle
      .split(/\s*[|•｜]\s*|\s+[-–—]\s*|\s*:\s+|\s*[()[\]]\s*/)
      .map((group) => group.split(/\s*,\s*/))
      .filter((list) => list.length > 1)
      .flat()
      .map(norm)
      .filter((key) => CREDIT_NAMES.has(key)),
  )
  const matches = new Map()
  let namesOtherFilm = false
  parts.forEach((part, i) => {
    const key = norm(part)
    if (castNames.has(key) || /\s[A-Z]\.?$/.test(part)) return
    // A part naming a film from outside 1990–2005 means the video is from that film.
    if (films.others?.has(key) && !CREDIT_NAMES.has(key)) namesOtherFilm = true
    // Also try a part joined with the next one, for titles like "1942: A Love Story".
    for (const text of [part, `${part} ${parts[i + 1] ?? ''}`]) {
      const film = films.get(norm(text))
      if (film) matches.set(film.title, film)
    }
  })
  if (namesOtherFilm || matches.size !== 1) return null
  let film = [...matches.values()][0]
  const yearsInTitle = [...videoTitle.matchAll(/\b(19[5-9]\d|20[0-3]\d)\b/g)].map((m) => Number(m[1]))
  const statedYear = yearsInTitle.find((y) => film.years.includes(y))
  if (yearsInTitle.length && !statedYear) return null
  if (!statedYear && OLD_FILM_MARKERS.test(videoTitle)) return null
  if (!statedYear) {
    if (film.reusedLater || NAME_LIKE_FILMS.has(norm(film.title))) return null
    if (
      film.reusedEarlier &&
      (CLASSIC_SINGERS.test(videoTitle) || (!singersIn(videoTitle) && !ERA_STARS.test(videoTitle)))
    ) {
      return null
    }
  }
  // Two films of this name within 1990–2005: only the stated year is certain.
  if (film.years.length > 1) film = { ...film, year: statedYear ?? null }
  return film
}

const NOISE =
  /\b(full|official|hd|4k|8k|uhd|1080p|video|videos|song|songs|audio|lyrical|lyrics?|with lyrics|remastered|title|track|new|old|hindi|bollywood|superhit|evergreen|romantic|sad|hit|hits|love|item|dance|party|wedding|popular|special|family|classic|best|valentine'?s day|mothers?'?s? day|fathers?'?s? day|holi|diwali|navratri|[6-9]0'?s|lrical|lyrcal)\b/gi

/** A part of a title that only credits people: "Shah Rukh Khan, Kajol", "@ARRahman & Gulzar", "Udit N". */
function isCredit(part) {
  if (/[@#]/.test(part)) return true
  const names = part
    .split(/\s*(?:,|&|\/|\band\b)\s*/i)
    .map((name) => norm(name.replace(/\s+[A-Z]\.?$/, ''))) // "Udit N" → "udit"
    .filter(Boolean)
  if (names.length === 0) return false
  return names.length > 1 ? names.some((n) => CREDIT_NAMES.has(n)) : CREDIT_NAMES.has(names[0])
}

function songTitleFrom(videoTitle, film) {
  let title = videoTitle.replace(/^.{0,40}?\b(video|song|lyrical|audio)\s*:\s*/i, '')
  const parts = title
    .split(/\s*[|•｜]\s*|\s+[-–—]\s+|\s+[-–—](?=\S)|\s*:\s+/)
    .map((p) => p.trim())
    .filter(Boolean)
  const filmKey = norm(film.title)
  const isFilm = (p) => {
    const bare = p.replace(/\(.*?\)|\[.*?\]/g, '').replace(/\s+(songs?|movie|film)\s*$/i, '')
    return norm(bare) === filmKey || norm(bare.replace(/\b(19|20)\d\d\b/g, '')) === filmKey
  }
  const TITLE_TRACK = /\btitle (track|song)\b/gi
  const isTitleTrack = (p) =>
    /\btitle (track|song)\b/i.test(p) &&
    (isFilm(p) || isFilm(p.replace(TITLE_TRACK, '')) || norm(p.replace(TITLE_TRACK, '').replace(NOISE, '')) === '')
  // "90's Hot Song", "90s Romantic Hits": a tag, not the song's name.
  const isTag = (p) => /^(19)?[6-9]0'?s\b/i.test(p)
  const firstSong = parts.findIndex(
    (p) => !isFilm(p) && !isCredit(p) && !isCredit(p.replace(NOISE, '')) && !isTag(p) && norm(p.replace(NOISE, '')).length > 2,
  )
  const titleTrack = parts.findIndex(isTitleTrack)
  if (titleTrack !== -1 && (firstSong === -1 || titleTrack <= firstSong)) {
    return `${film.title} (Title Track)`
  }
  let pick = parts[firstSong]
  if (!pick) return null
  // Kumar Sanu "Ek Sanam Chahiye Aashiqui Ke Liye" Video Song: the quoted words.
  pick = /["“]([^"“”]{3,})["”]/.exec(pick)?.[1] ?? pick
  pick = pick
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\(([^)]*)\)/g, (group, inside) => (isFilm(inside) ? '' : group))
    .replace(/\((?:[^)]*\b(full|official|video|lyrics?|audio|song|hd|4k|8k|remaster|from)\b[^)]*)\)/gi, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\b(full\s+)?(audio\s+)?(video\s+)?(song\s+)?with lyrics\b/gi, '')
    .replace(/\b(full video song|full video|video song|full song|lyrical video|lyric video|official video|official audio|audio song|lyrical|lrical|lyrcal|full hd|hd video|4k video|8k video|4k|8k|hd)\b/gi, '')
    .replace(/["“”‘’]/g, '')
    .replace(/(^|\s)'+|'+(?=\s|$)/g, '$1')
    .replace(/[\s\-–—:|,.]+$/, '')
    .replace(/(\s+(song|video|full))+$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
  if (!pick || pick.length > 60 || norm(pick).length < 3) return null
  if (norm(pick) === filmKey) return `${film.title} (Title Track)`
  // Shouting titles ("CHUMMA") become title case like the rest.
  if (pick === pick.toUpperCase() && /[A-Z]{3}/.test(pick)) pick = pick.toLowerCase()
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

// Singers and actors, normalised: parts of a title that only credit people.
const CREDIT_NAMES = new Set(
  [...SINGERS, ...Object.keys(SINGER_ALIASES), ...ACTORS, ...MUSIC_MAKERS, ...CLASSIC_NAMES].map(norm),
)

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
  spell,
  withoutFilm,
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
  const favouriteSongs = [...favouritesSource.matchAll(/title: '([^']+)',\s*film: '([^']+)'/g)]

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
  const songsByFilm = new Map()
  // One song can be named several ways within a film: "Ding Dong" / "Ding Dong
  // Dole", "Dheere Dheere Aap Mere" / "Dhire Dhire Aap Mere", "Woh Ho Tum" /
  // "Woh Ho Tum Muskaan". Two titles are the same song when, spelt loosely, they
  // match or one starts the other, with or without the film's name on the end.
  // Returns the key of the song it matches, or adds it as a new song.
  const startsOther = (a, b) => {
    const [short, long] = a.length <= b.length ? [a, b] : [b, a]
    return short === long || (short.length >= 6 && long.startsWith(short))
  }
  const sameSong = (title, film) => {
    const filmKey = norm(film)
    const forms = [...new Set([title, withoutFilm(title, film)].map((t) => spell(t).slice(0, 14)))]
    const known = songsByFilm.get(filmKey) ?? []
    const match = known.find((song) => song.forms.some((a) => forms.some((b) => startsOther(a, b))))
    if (match) return match.key
    const key = songKey(title, film)
    songsByFilm.set(filmKey, [...known, { key, forms }])
    return key
  }
  // The favourites go in first, so another upload of one of them is skipped.
  const favouriteKeys = new Set(favouriteSongs.map(([, title, film]) => sameSong(title, film)))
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
    const key = sameSong(c.songTitle, c.film.title)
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
    ...(year && { year }),
    ...(singer && { singer }),
    videoId,
    channel,
  }))

  writeFileSync(OUT, `${JSON.stringify(output, null, 2)}\n`)
  const byDecade = { '1990s': 0, '2000–05': 0, 'year unsure': 0 }
  for (const s of output) byDecade[!s.year ? 'year unsure' : s.year < 2000 ? '1990s' : '2000–05'] += 1
  console.log(
    `\nWrote ${output.length} songs to ${OUT}\n` +
      `  ${byDecade['1990s']} from the 1990s, ${byDecade['2000–05']} from 2000–2005, ` +
      `${byDecade['year unsure']} with two same-named films\n` +
      `  ${quota.toLocaleString()} API units used (cached calls are free), ${Math.round((Date.now() - started) / 1000)}s`,
  )
}
