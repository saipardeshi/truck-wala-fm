import { memo, useDeferredValue, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import Deck from './components/Deck.jsx'
import Highway from './components/Highway.jsx'
import { CloseIcon, HeartIcon, HornIcon, SearchIcon } from './components/Icons.jsx'
import SideTruck from './components/SideTruck.jsx'
import TopBar from './components/TopBar.jsx'
import TruckCabin from './components/TruckCabin.jsx'
import { honk } from './horn.js'
import { useSky } from './sky.js'
import { songs } from './songs.js'
import { usePlayerDock } from './usePlayerDock.js'
import { useSavedIds } from './useSavedIds.js'
import { useYouTubePlayer } from './useYouTubePlayer.js'
import { describePlayerError, getVideoId } from './youtube.js'
import './App.css'

const devanagariDigits = new Intl.NumberFormat('hi-IN-u-nu-deva', { useGrouping: false })

/**
 * Loose form of a text for search, so different spellings of the same Hindi
 * word still match: "Dheere" / "Dhire", "Zindagi" / "Jindagi", "Pyaar" / "Pyar".
 */
function loose(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replaceAll('ee', 'i')
    .replaceAll('oo', 'u')
    .replace(/h/g, '')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/y/g, 'i')
    .replace(/([a-z])\1+/g, '$1')
    .trim()
}

function songMeta(song) {
  const film = song.film && song.year ? `${song.film} (${song.year})` : song.film || song.year
  return [film, song.singer].filter(Boolean).join(' · ')
}

const playlist = songs.map((song, index) => ({
  ...song,
  index,
  youtubeId: getVideoId(song.videoId),
  number: devanagariDigits.format(index + 1),
  meta: songMeta(song),
  searchText: loose([song.title, song.film, song.year, song.singer].filter(Boolean).join(' ')),
}))
const playable = playlist.filter((song) => song.youtubeId)
const hasSongs = playable.length > 0
// Width of the number badge, so 1-digit and 4-digit rows line up.
const numberDigits = String(playlist.length).length

if (import.meta.env.DEV) {
  for (const song of playlist) {
    if (song.videoId && !song.youtubeId) {
      console.warn(
        `[songs.js] "${song.title}": couldn't read a YouTube video ID from "${song.videoId}".`,
      )
    }
  }
}

const STATUS_TEXT = {
  unstarted: 'Tayyar hai',
  cued: 'Tayyar hai',
  buffering: 'Signal pakad rahe hain…',
  playing: 'Chal raha hai',
  paused: 'Ruka hua',
  ended: 'Gaana khatam',
}

const PAGE_TITLE = 'Truck Wala FM · ट्रक वाला FM'

// Every playable song, in list order: what Next and Shuffle pick from unless
// the radio is going through the favourites.
const allOrder = playable.map((song) => song.index)
const songById = new Map(playable.map((song) => [song.youtubeId, song]))

/**
 * The song `direction` steps from `index` in `order` (a list of song
 * indexes), wrapping around and passing over songs that wouldn't play.
 */
function stepFrom(order, index, direction, broken) {
  const count = order.length
  let position = order.indexOf(index)
  // A song that isn't in `order`: start just outside either end of it.
  if (position === -1) position = direction > 0 ? -1 : count
  const at = (step) => order[(((position + direction * step) % count) + count) % count]
  for (let step = 1; step <= count; step += 1) {
    if (!broken.includes(at(step))) return at(step)
  }
  return at(1)
}

// ── Playback order ────────────────────────────────────────────────────────
// `request` changes only when the song changes; the player effect keys on it.
// `history` holds the songs played before the current one, so Previous can
// retrace a shuffled route. `source` says which songs Next picks from: all of
// them, or the favourites when a song was started from that list.
//
// A song YouTube won't play (taken down, or its owner doesn't allow it on
// other sites) goes into `broken` and the radio moves on to the next one by
// itself (`skipping`). `failStreak` counts songs that failed in a row; after
// MAX_FAILS the radio stops trying, since then the network is the likelier
// problem.

const HISTORY_LIMIT = 200
const MAX_FAILS = 5

const initialPlayer = {
  request: { index: playable[0]?.index ?? 0, autoplay: false },
  history: [],
  shuffle: false,
  source: 'all',
  broken: [],
  failStreak: 0,
  skipping: false,
  error: null,
}

/**
 * A random song from `order`, avoiding broken songs, the current one and the
 * most recent ones. `roll` is a number in [0, 1) so the reducer stays pure.
 */
function randomFrom(state, order, roll) {
  const { index } = state.request
  const usable = order.filter((candidate) => !state.broken.includes(candidate))
  if (usable.length < 3) return stepFrom(order, index, 1, state.broken)
  const recentCount = Math.min(state.history.length, Math.floor(usable.length / 2))
  const recent = new Set([index, ...state.history.slice(state.history.length - recentCount)])
  const start = Math.floor(roll * usable.length)
  for (let offset = 0; offset < usable.length; offset += 1) {
    const candidate = usable[(start + offset) % usable.length]
    if (!recent.has(candidate)) return candidate
  }
  return stepFrom(order, index, 1, state.broken)
}

function nextIndex(state, { order, roll }) {
  return state.shuffle
    ? randomFrom(state, order, roll)
    : stepFrom(order, state.request.index, 1, state.broken)
}

function moveTo(state, index, { remember = true, autoplay = true } = {}) {
  const from = state.request.index
  // A song that wouldn't play isn't worth going back to.
  const keep = remember && index !== from && !state.broken.includes(from)
  return {
    ...state,
    request: { index, autoplay },
    history: keep ? [...state.history, from].slice(-HISTORY_LIMIT) : state.history,
    skipping: false,
    error: null,
  }
}

function playerReducer(state, action) {
  switch (action.type) {
    // A song picked from the list, and the list it was picked from.
    case 'select':
      return { ...moveTo(state, action.index), source: action.source, failStreak: 0 }
    case 'next':
      return { ...moveTo(state, nextIndex(state, action)), failStreak: 0 }
    case 'previous':
      if (state.shuffle && state.history.length > 0) {
        return {
          ...state,
          request: { index: state.history.at(-1), autoplay: true },
          history: state.history.slice(0, -1),
          failStreak: 0,
          skipping: false,
          error: null,
        }
      }
      return {
        ...moveTo(state, stepFrom(action.order, state.request.index, -1, state.broken), {
          remember: false,
        }),
        failStreak: 0,
      }
    case 'toggle-shuffle':
      return { ...state, shuffle: !state.shuffle }
    // YouTube couldn't play the current song.
    case 'error': {
      if (state.skipping) return state // Already moving on from this one.
      const { index } = state.request
      const failStreak = state.failStreak + 1
      const gaveUp = failStreak >= MAX_FAILS
      return {
        ...state,
        broken: state.broken.includes(index) ? state.broken : [...state.broken, index],
        failStreak,
        skipping: !gaveUp,
        error: gaveUp
          ? `${action.message} ${MAX_FAILS} gaane lagatar nahi chale, isliye radio ruk gaya. Internet check karke Agla dabao.`
          : action.message,
      }
    }
    // Moving on from a song that wouldn't play, as if it had ended. A cued
    // song (nothing asked to play yet) is swapped for another cued one.
    case 'skip':
      return moveTo(state, nextIndex(state, action), { autoplay: state.request.autoplay })
    // A song really started playing, so the run of failures is over.
    case 'played':
      return state.failStreak === 0 ? state : { ...state, failStreak: 0 }
    default:
      return state
  }
}

// ── Song list ─────────────────────────────────────────────────────────────

function Equalizer({ active }) {
  return (
    <span className={active ? 'eq is-active' : 'eq'} aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  )
}

// Memoised so a status change or a new song re-renders two rows, not 1,000.
// Clicks are handled once on the list (see `onListClick`).
const SongRow = memo(function SongRow({ song, isCurrent, isPlaying, isFavourite, isBroken }) {
  let badge = null
  if (isCurrent) badge = <Equalizer active={isPlaying} />
  else if (!song.youtubeId) badge = <span className="chip">ID chahiye</span>
  else if (isBroken) badge = <span className="chip chip-broken">Nahi chala</span>

  return (
    <li className={isCurrent ? 'song-row is-current' : 'song-row'}>
      <button
        type="button"
        className="song"
        data-index={song.index}
        disabled={!song.youtubeId}
        aria-current={isCurrent ? 'true' : undefined}
      >
        <span className="song-num" lang="hi">
          {song.number}
        </span>
        {song.youtubeId ? (
          <img
            className="song-thumb"
            src={`https://i.ytimg.com/vi/${song.youtubeId}/mqdefault.jpg`}
            alt=""
            width="44"
            height="44"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span className="song-thumb" aria-hidden="true" />
        )}
        <span className="song-text">
          <span className="song-title">{song.title}</span>
          <span className="song-meta">{song.meta}</span>
        </span>
        {badge}
      </button>
      {song.youtubeId && (
        <button
          type="button"
          className="heart"
          data-favourite={song.youtubeId}
          aria-pressed={isFavourite}
          aria-label={`Pasand: ${song.title}`}
        >
          <HeartIcon filled={isFavourite} />
        </button>
      )}
    </li>
  )
})

/** Plays the heart's pop on `button` (only when a song is liked). */
function popHeart(button) {
  button.classList.remove('is-popping')
  // Reading the layout restarts the animation if it is still running.
  void button.offsetWidth
  button.classList.add('is-popping')
  button.addEventListener('animationend', () => button.classList.remove('is-popping'), {
    once: true,
  })
}

const searchWords = (query) => loose(query).split(' ').filter(Boolean)

// The titles are written in Roman letters, so a search typed in Devanagari
// can't match anything; the list says so instead of showing every song.
const DEVANAGARI = /[\u0900-\u097F]/

function filterSongs(query, list) {
  const words = searchWords(query)
  if (words.length === 0) return list
  return list.filter((song) => words.every((word) => song.searchText.includes(word)))
}

// The song list can show every song, the favourites, or the songs played
// lately. Both of those are kept in this browser, by video ID.
const LISTS = [
  { id: 'all', label: 'Sab gaane' },
  { id: 'favourites', label: 'Pasand' },
  { id: 'recent', label: 'Haal hi mein' },
]
const FAVOURITES_KEY = 'truck-wala-fm:favourites'
const RECENT_KEY = 'truck-wala-fm:recent'
const RECENT_LIMIT = 50
// How long "this song won't play" stays up before the next song starts.
const SKIP_DELAY_MS = 1800

const songsFor = (ids) => ids.map((id) => songById.get(id)).filter(Boolean)

const reducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)')

// ── Views ─────────────────────────────────────────────────────────────────
// "video" (Bahar se): the painted truck driving down the highway, with the
// player card in front. "cabin" (Andar se): the road seen from the driver's
// seat, with the video on the dashboard stereo.

const VIEW_KEY = 'truck-wala-fm:view'

function savedView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'cabin' ? 'cabin' : 'video'
  } catch {
    return 'video'
  }
}

// ── Sound ─────────────────────────────────────────────────────────────────

const VOLUME_KEY = 'truck-wala-fm:volume'

function savedSound() {
  try {
    const saved = JSON.parse(localStorage.getItem(VOLUME_KEY))
    if (saved && Number.isFinite(saved.volume)) {
      return { volume: Math.min(100, Math.max(0, saved.volume)), muted: Boolean(saved.muted) }
    }
  } catch {
    // Nothing saved yet, or storage is blocked.
  }
  return { volume: 80, muted: false }
}

// ── Slogans painted on the back of trucks, shown one at a time ──────────

const SLOGANS = [
  { text: 'Horn OK Please' },
  { text: 'Dekho magar pyaar se' },
  { text: 'बुरी नज़र वाले तेरा मुँह काला', lang: 'hi' },
  { text: 'Dheere chalo, gaane suno' },
  { text: 'Raat lambi hai, chai garam hai' },
  { text: 'Use dipper at night' },
  { text: 'मेरा भारत महान', lang: 'hi' },
  { text: 'Phir milenge, chalte chalte' },
  { text: 'Gaana khatam, safar nahi' },
]
const SLOGAN_MS = 6000

function Slogans() {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setIndex((now) => (now + 1) % SLOGANS.length), SLOGAN_MS)
    return () => clearInterval(timer)
  }, [])
  const slogan = SLOGANS[index]
  return (
    <p className="slogan" aria-hidden="true">
      <span key={index} lang={slogan.lang}>
        {slogan.text}
      </span>
    </p>
  )
}

function Credits() {
  return (
    <footer className="credits">
      <p className="credit-love">
        made with{' '}
        <span className="credit-heart" role="img" aria-label="love">
          ♥
        </span>{' '}
        by <strong>Sai Pardeshi</strong>
      </p>
      <p className="credit-note">Gaane YouTube ke player se bajte hain.</p>
    </footer>
  )
}

/** Shares the radio: the phone's share sheet, or WhatsApp on a computer. */
async function shareRadio(song) {
  const url = window.location.href.split('#')[0]
  const text = song
    ? `Truck Wala FM par "${song.title}" baj raha hai. Tum bhi suno!`
    : 'Truck Wala FM: lambi sadak, purane gaane.'
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Truck Wala FM', text, url })
    } catch {
      // Closed without sharing.
    }
    return
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener')
}

/**
 * Scroll `row` into view inside `list` only, never the page. A step to a
 * nearby row glides; a long jump (shuffle, search) lands at once.
 */
function revealRow(list, row) {
  const box = list.getBoundingClientRect()
  const rect = row.getBoundingClientRect()
  const margin = 8
  let delta
  if (rect.top < box.top) delta = rect.top - box.top - margin
  else if (rect.bottom > box.bottom) delta = rect.bottom - box.bottom + margin
  else return
  const glide = Math.abs(delta) < list.clientHeight && !reducedMotion?.matches
  list.scrollTo({ top: list.scrollTop + delta, behavior: glide ? 'smooth' : 'instant' })
}

export default function App() {
  const [{ request, shuffle, source, broken, skipping, error }, dispatch] = useReducer(
    playerReducer,
    initialPlayer,
  )
  const [favourites, setFavourites] = useSavedIds(FAVOURITES_KEY)
  const [recent, setRecent] = useSavedIds(RECENT_KEY)
  const favouriteSongs = useMemo(() => songsFor(favourites), [favourites])
  const recentSongs = useMemo(() => songsFor(recent), [recent])
  const favouriteSet = useMemo(() => new Set(favourites), [favourites])
  const brokenSet = useMemo(() => new Set(broken), [broken])
  const [list, setList] = useState('all')
  const listSongs =
    list === 'favourites' ? favouriteSongs : list === 'recent' ? recentSongs : playlist
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const results = useMemo(() => filterSongs(deferredQuery, listSongs), [deferredQuery, listSongs])
  const isSearching = searchWords(deferredQuery).length > 0
  const typedInHindi = !isSearching && DEVANAGARI.test(deferredQuery)
  const listRef = useRef(null)
  const appRef = useRef(null)
  const dockRef = useRef(null)
  const drawerRef = useRef(null)
  const drawerOpenerRef = useRef(null)
  const [view, setView] = useState(savedView)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const [sound, setSound] = useState(savedSound)
  const [honking, setHonking] = useState(false)
  const honkTimer = useRef(0)
  const { sky, auto: skyAuto, next: nextSky } = useSky()
  // The current view's screen box; the player is laid over it.
  const [screenSlot, setScreenSlot] = useState(null)
  usePlayerDock(screenSlot, appRef, dockRef)

  const changeView = (next) => {
    setView(next)
    setDrawerOpen(false)
    try {
      localStorage.setItem(VIEW_KEY, next)
    } catch {
      // Private mode: the choice just isn't remembered.
    }
  }

  // The songs Next and Shuffle pick from: the favourites, in the order the
  // list shows them, when a song was started from that list.
  const favouriteOrder = useMemo(() => favouriteSongs.map((song) => song.index), [favouriteSongs])
  const fromFavourites = source === 'favourites' && favouriteOrder.length > 0
  const order = fromFavourites ? favouriteOrder : allOrder

  const next = () => dispatch({ type: 'next', roll: Math.random(), order })
  const previous = () => dispatch({ type: 'previous', order })

  const {
    hostRef,
    ready,
    status,
    videoId,
    loadError,
    load,
    cue,
    play,
    pause,
    getTimes,
    seek,
    setVolume,
  } = useYouTubePlayer({
    enabled: hasSongs,
    // Repeat plays the same song again; otherwise on to the next one.
    onEnded: () => {
      if (repeat) {
        seek(0)
        play()
      } else {
        next()
      }
    },
    onError: (code) => dispatch({ type: 'error', message: describePlayerError(code) }),
  })

  useEffect(() => {
    const id = playlist[request.index]?.youtubeId
    if (!ready || !id) return
    if (request.autoplay) load(id)
    else cue(id)
  }, [ready, request, load, cue])

  // The volume, kept for next time.
  useEffect(() => {
    if (ready) setVolume(sound.volume, sound.muted)
    try {
      localStorage.setItem(VOLUME_KEY, JSON.stringify(sound))
    } catch {
      // Private mode: the volume just isn't remembered.
    }
  }, [ready, sound, setVolume])

  // A song that won't play: say so for a moment, then move on.
  useEffect(() => {
    if (!skipping) return
    const timer = setTimeout(
      () => dispatch({ type: 'skip', roll: Math.random(), order }),
      SKIP_DELAY_MS,
    )
    return () => clearTimeout(timer)
  }, [skipping, order])

  const isPlaying = status === 'playing' || status === 'buffering'
  const current = hasSongs ? playlist[request.index] : null
  const currentId = current?.youtubeId
  const isFavourite = Boolean(currentId && favouriteSet.has(currentId))

  // A song counts as heard once it really starts playing. Just after a new
  // song is picked, `status` can still be the last song's, hence the ID check.
  useEffect(() => {
    if (status !== 'playing' || !currentId || videoId !== currentId) return
    dispatch({ type: 'played' })
    setRecent((ids) =>
      ids[0] === currentId
        ? ids
        : [currentId, ...ids.filter((id) => id !== currentId)].slice(0, RECENT_LIMIT),
    )
  }, [status, videoId, currentId, setRecent])

  // The tab shows the song while one plays.
  useEffect(() => {
    document.title = isPlaying && current ? `${current.title} · Truck Wala FM` : PAGE_TITLE
  }, [isPlaying, current])

  const toggleFavourite = (id) =>
    setFavourites((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [id, ...ids]))

  // Another list starts at its top (then jumps to the playing song, if it's
  // there), and so does a new search.
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0
  }, [list])

  // Keep the playing song in sight as the radio moves through the list.
  useEffect(() => {
    const songsBox = listRef.current
    const row = songsBox?.querySelector('[aria-current="true"]')
    if (songsBox && row) revealRow(songsBox, row)
  }, [request.index, isSearching, view, list, drawerOpen])

  useEffect(() => {
    if (deferredQuery.trim() && listRef.current) listRef.current.scrollTop = 0
  }, [deferredQuery])

  // The song drawer: Escape closes it, and focus goes back where it was.
  useEffect(() => {
    if (!drawerOpen) return
    drawerRef.current?.focus({ preventScroll: true })
    const onKey = (event) => {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const opener = drawerOpenerRef.current
    return () => {
      document.removeEventListener('keydown', onKey)
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [drawerOpen])

  useEffect(() => () => clearTimeout(honkTimer.current), [])

  const togglePlay = () => {
    if (!ready) return
    if (isPlaying) pause()
    else play()
  }

  // Songs started from the favourites keep the radio in the favourites.
  const selectSong = (index) => {
    if (index === request.index) togglePlay()
    else dispatch({ type: 'select', index, source: list === 'favourites' ? 'favourites' : 'all' })
  }

  const onListClick = (event) => {
    const heart = event.target.closest('button[data-favourite]')
    if (heart) {
      if (heart.getAttribute('aria-pressed') !== 'true') popHeart(heart)
      toggleFavourite(heart.dataset.favourite)
      return
    }
    const button = event.target.closest('button[data-index]')
    if (button) selectSong(Number(button.dataset.index))
  }

  // Enter in the search box plays the first match.
  const onSearchSubmit = (event) => {
    event.preventDefault()
    if (searchWords(query).length === 0) return
    const first = filterSongs(query, listSongs).find((song) => song.youtubeId)
    if (first) selectSong(first.index)
  }

  const showAllSongs = () => {
    setQuery('')
    setList('all')
  }

  const openSongs = (event) => {
    drawerOpenerRef.current = event?.currentTarget ?? null
    setDrawerOpen(true)
  }

  const honkNow = () => {
    honk()
    setHonking(true)
    clearTimeout(honkTimer.current)
    honkTimer.current = setTimeout(() => setHonking(false), 650)
  }

  const changeVolume = (volume) => setSound({ volume, muted: volume === 0 })
  const toggleMute = () =>
    setSound((now) => (now.muted ? { volume: now.volume || 60, muted: false } : { ...now, muted: true }))

  let screenMessage = null
  if (!hasSongs) {
    screenMessage = (
      <div className="tv-overlay">
        <p className="tv-big" lang="hi">
          रेडियो चुप है
        </p>
        <p>
          Add YouTube video IDs in <code>src/songs.js</code> to start the music.
        </p>
      </div>
    )
  } else if (loadError) {
    screenMessage = (
      <div className="tv-overlay">
        <p className="tv-big">Signal nahi mila</p>
        <p>The YouTube player didn’t load. Check your connection or ad blocker.</p>
      </div>
    )
  } else if (!ready) {
    screenMessage = (
      <div className="tv-overlay tv-static">
        <p className="tv-big">Signal aa raha hai…</p>
      </div>
    )
  }

  const statusText = hasSongs ? STATUS_TEXT[status] : 'Gaane ka intezaar'
  const toggleShuffle = () => dispatch({ type: 'toggle-shuffle' })
  const toggleCurrentFavourite = (event) => {
    if (!currentId) return
    if (!isFavourite) popHeart(event.currentTarget)
    toggleFavourite(currentId)
  }
  const errorText = error && skipping ? `${error} Agla gaana laga rahe hain…` : error

  let position = ''
  if (current) {
    const inFavourites = favouriteOrder.indexOf(current.index)
    position =
      fromFavourites && inFavourites !== -1
        ? `Pasand ${inFavourites + 1}/${favouriteOrder.length}`
        : `${current.index + 1}/${playlist.length}`
  }

  let deckState = 'idle'
  if (status === 'playing') deckState = 'live'
  else if (status === 'buffering') deckState = 'wait'
  if (errorText) deckState = 'error'

  let countText
  if (typedInHindi) countText = '0 gaane mile'
  else if (isSearching) countText = results.length === 1 ? '1 gaana mila' : `${results.length} gaane mile`
  else if (list === 'favourites')
    countText = favouriteSongs.length === 1 ? '1 pasand ka gaana' : `${favouriteSongs.length} pasand ke gaane`
  else if (list === 'recent') countText = `Pichhle ${recentSongs.length} gaane`
  else countText = `${playable.length}/${playlist.length} gaane tayyar`

  let emptyText = null
  if (typedInHindi) {
    emptyText = 'Gaanon ke naam Roman lipi mein likhe hain. Aise dhoondo: "Tujhe Dekha", "Dil To Pagal Hai".'
  } else if (results.length === 0) {
    if (isSearching) {
      emptyText = `Is naam ka gaana ${list === 'all' ? 'is safar' : 'is list'} mein nahi mila.`
    } else if (list === 'favourites') {
      emptyText = 'Abhi koi gaana pasand nahi kiya. Kisi bhi gaane ke aage ♥ dabao, woh yahan aa jayega.'
    } else if (list === 'recent') {
      emptyText = 'Abhi tak koi gaana nahi suna. Jo bhi chalaoge, woh yahan dikhega.'
    }
  }

  const songList = (
    <section className="route" aria-labelledby="route-title">
      <div className="route-head">
        <div className="route-heading">
          <h2 id="route-title" className="route-title">
            Aaj ka safar
          </h2>
          <p className="route-count" role="status">
            {countText}
          </p>
        </div>
        <button
          type="button"
          className="icon-btn drawer-close"
          onClick={() => setDrawerOpen(false)}
          aria-label="Gaanon ki list band karo"
        >
          <CloseIcon />
        </button>
      </div>

      <div className="lists" role="group" aria-label="Kaunse gaane dikhayein">
        {LISTS.map(({ id, label }) => {
          const count =
            id === 'favourites' ? favouriteSongs.length : id === 'recent' ? recentSongs.length : null
          return (
            <button
              key={id}
              type="button"
              className="list-tab"
              aria-pressed={list === id}
              onClick={() => setList(id)}
            >
              {id === 'favourites' && <HeartIcon filled />}
              {label}
              {count > 0 && <span className="list-count">{count}</span>}
            </button>
          )
        })}
      </div>

      {list === 'favourites' && favouriteSongs.length > 0 && (
        <p className="list-hint">Yahan se gaana chalao, to agla gaana bhi pasand ki list se aayega.</p>
      )}

      <form className="search" role="search" onSubmit={onSearchSubmit}>
        <SearchIcon />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Gaana, film, singer ya saal…"
          aria-label="Search songs by title, film, singer or year"
          autoComplete="off"
          spellCheck={false}
        />
      </form>

      <div className="songs-scroll" ref={listRef}>
        {emptyText ? (
          <div className="songs-empty">
            <p>{emptyText}</p>
            <button type="button" className="chip-button" onClick={showAllSongs}>
              Saare gaane dikhao
            </button>
          </div>
        ) : (
          <ol
            className="songs"
            style={{ '--num-digits': numberDigits }}
            onClick={onListClick}
            aria-busy={query !== deferredQuery}
          >
            {results.map((song) => {
              const isCurrent = current?.index === song.index
              return (
                <SongRow
                  key={song.index}
                  song={song}
                  isCurrent={isCurrent}
                  isPlaying={isCurrent && isPlaying}
                  isFavourite={favouriteSet.has(song.youtubeId)}
                  isBroken={brokenSet.has(song.index)}
                />
              )
            })}
          </ol>
        )}
      </div>
    </section>
  )

  const topBar = (
    <TopBar
      view={view}
      onChangeView={changeView}
      sky={sky}
      skyAuto={skyAuto}
      onNextSky={nextSky}
      onShare={() => shareRadio(current)}
    />
  )

  return (
    <div className="app" ref={appRef} data-view={view} data-drawer={drawerOpen ? 'open' : 'closed'}>
      {view === 'video' ? (
        <>
          <Highway sky={sky} moving={status === 'playing'}>
            <div className="stage">
              {topBar}

              <header className="brand">
                <h1 className="brand-title">
                  <span className="brand-hi" lang="hi">
                    ट्रक वाला
                  </span>
                  <span className="brand-fm">FM</span>
                  <span className="sr-only"> (Truck Wala FM)</span>
                </h1>
                <p className="brand-sub">Highway ka apna radio</p>
                <button type="button" className="horn-btn" onClick={honkNow}>
                  <span className="horn-icon">
                    <HornIcon />
                  </span>
                  <span className="horn-text">
                    <span lang="hi">हॉर्न ओके प्लीज़</span>
                    <small>Horn bajao</small>
                  </span>
                </button>
              </header>

              <div className="truck-spot">
                <SideTruck honking={honking} />
              </div>

              <div className="stage-bottom">
                <Slogans />
                <Deck
                  screenRef={setScreenSlot}
                  song={current}
                  label={fromFavourites ? 'Pasand ki list se' : 'Ab baj raha hai'}
                  position={position}
                  statusText={statusText}
                  state={deckState}
                  error={errorText}
                  ready={ready}
                  hasSongs={hasSongs}
                  isPlaying={isPlaying}
                  canShuffle={playable.length >= 2}
                  shuffle={shuffle}
                  repeat={repeat}
                  isFavourite={isFavourite}
                  songKey={currentId}
                  getTimes={getTimes}
                  seek={seek}
                  volume={sound.volume}
                  muted={sound.muted}
                  onVolume={changeVolume}
                  onToggleMute={toggleMute}
                  onPrevious={previous}
                  onTogglePlay={togglePlay}
                  onNext={next}
                  onToggleShuffle={toggleShuffle}
                  onToggleRepeat={() => setRepeat((now) => !now)}
                  onToggleFavourite={toggleCurrentFavourite}
                  onShowSongs={openSongs}
                />
                <Credits />
              </div>
            </div>
          </Highway>
        </>
      ) : (
        <>
          <TruckCabin
            topBar={topBar}
            sky={sky}
            screenRef={setScreenSlot}
            song={current}
            songKey={currentId}
            statusText={statusText}
            moving={status === 'playing'}
            isPlaying={isPlaying}
            ready={ready}
            hasSongs={hasSongs}
            canShuffle={playable.length >= 2}
            shuffle={shuffle}
            repeat={repeat}
            isFavourite={isFavourite}
            error={errorText}
            getTimes={getTimes}
            seek={seek}
            volume={sound.volume}
            muted={sound.muted}
            onVolume={changeVolume}
            onToggleMute={toggleMute}
            onPrevious={previous}
            onTogglePlay={togglePlay}
            onNext={next}
            onToggleShuffle={toggleShuffle}
            onToggleRepeat={() => setRepeat((now) => !now)}
            onToggleFavourite={toggleCurrentFavourite}
            onShowSongs={openSongs}
          />
          <Credits />
        </>
      )}

      {/* The song list slides in from the side (from below on a phone). */}
      <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
      <aside
        className="drawer"
        ref={drawerRef}
        tabIndex={-1}
        inert={!drawerOpen}
        aria-label="Gaanon ki list"
      >
        {songList}
      </aside>

      {/* One YouTube player for both views. It stays put in the DOM (moving an
          iframe reloads it) and is laid over the current view's screen box. */}
      <div className={`player-dock player-dock-${view}`} ref={dockRef}>
        {hasSongs && <div className="tv-screen" ref={hostRef} />}
        {screenMessage}
      </div>
    </div>
  )
}
