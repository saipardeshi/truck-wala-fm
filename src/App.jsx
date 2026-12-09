import { memo, useDeferredValue, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
  HeartIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  SearchIcon,
  ShuffleIcon,
  SteeringIcon,
  TvIcon,
} from './components/Icons.jsx'
import Jhalar from './components/Jhalar.jsx'
import NightHighway from './components/NightHighway.jsx'
import Phool from './components/Phool.jsx'
import TruckCabin from './components/TruckCabin.jsx'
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
// "video": the painted tailgate with a big TV. "cabin": the road seen from
// the driver's seat, with the video on a small dashboard screen.

const VIEW_KEY = 'truck-wala-fm:view'

function savedView() {
  try {
    return localStorage.getItem(VIEW_KEY) === 'cabin' ? 'cabin' : 'video'
  } catch {
    return 'video'
  }
}

function ViewSwitch({ view, onChange }) {
  return (
    <nav className="view-switch" aria-label="Radio ka look">
      <div className="view-switch-track">
        <button
          type="button"
          className="view-option"
          aria-pressed={view === 'video'}
          onClick={() => onChange('video')}
        >
          <TvIcon />
          Video ke saath
        </button>
        <button
          type="button"
          className="view-option"
          aria-pressed={view === 'cabin'}
          onClick={() => onChange('cabin')}
        >
          <SteeringIcon />
          Truck ke andar
        </button>
      </div>
    </nav>
  )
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
  const [view, setView] = useState(savedView)
  // The current view's screen box; the player is laid over it.
  const [screenSlot, setScreenSlot] = useState(null)
  usePlayerDock(screenSlot, appRef, dockRef)

  const changeView = (next) => {
    setView(next)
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

  const { hostRef, ready, status, videoId, loadError, load, cue, play, pause } = useYouTubePlayer({
    enabled: hasSongs,
    onEnded: next,
    onError: (code) => dispatch({ type: 'error', message: describePlayerError(code) }),
  })

  useEffect(() => {
    const id = playlist[request.index]?.youtubeId
    if (!ready || !id) return
    if (request.autoplay) load(id)
    else cue(id)
  }, [ready, request, load, cue])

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
  }, [request.index, isSearching, view, list])

  useEffect(() => {
    if (deferredQuery.trim() && listRef.current) listRef.current.scrollTop = 0
  }, [deferredQuery])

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
        <h2 id="route-title" className="route-title">
          Aaj ka safar
        </h2>
        <p className="route-count" role="status">
          {countText}
        </p>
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

  return (
    <div className="app" ref={appRef} data-view={view}>
      <ViewSwitch view={view} onChange={changeView} />

      {view === 'video' ? (
        <>
          <header className="hero">
            <NightHighway moving={isPlaying} />
            <Jhalar />
            <div className="hero-text">
              <p className="kicker">Highway ka apna radio</p>
              <h1 className="title">
                <span className="title-hi" lang="hi">
                  ट्रक वाला
                </span>{' '}
                <span className="title-fm">FM</span>
              </h1>
              <p className="title-en">Truck Wala FM</p>
              <p className="tagline">Lambi sadak, purane gaane</p>
            </div>
          </header>

          <main className="stage">
            <section className="tailgate" aria-label="Player">
              <Phool className="corner corner-tl" />
              <Phool className="corner corner-tr" />
              <Phool className="corner corner-bl" />
              <Phool className="corner corner-br" />

              <div className="tailgate-head">
                <span className={isPlaying ? 'on-air is-live' : 'on-air'}>On Air</span>
                <span className="status">{statusText}</span>
              </div>

              {/* The player is laid over this box (see the player dock below). */}
              <div className="tv" ref={setScreenSlot} />

              <div className="now-playing" aria-live="polite">
                <p className="np-label">{fromFavourites ? 'Pasand ki list se' : 'Ab baj raha hai'}</p>
                <h2 className="np-title">{current ? current.title : 'Abhi kuch nahi'}</h2>
                <p className="np-meta">
                  {current
                    ? current.meta
                    : `${playlist.length} gaane video ID ka intezaar kar rahe hain`}
                </p>
              </div>

              {errorText && (
                <p className="np-error" role="alert">
                  {errorText}
                </p>
              )}

              <div className="controls">
                <button
                  type="button"
                  className="ctrl"
                  onClick={previous}
                  disabled={!hasSongs}
                  aria-label="Previous song"
                >
                  <PrevIcon />
                </button>
                <button
                  type="button"
                  className="ctrl ctrl-main"
                  onClick={togglePlay}
                  disabled={!ready}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <PauseIcon /> : <PlayIcon />}
                </button>
                <button
                  type="button"
                  className="ctrl"
                  onClick={next}
                  disabled={!hasSongs}
                  aria-label="Next song"
                >
                  <NextIcon />
                </button>
              </div>

              <div className="modes">
                <button
                  type="button"
                  className="mode"
                  onClick={toggleShuffle}
                  disabled={playable.length < 2}
                  aria-pressed={shuffle}
                >
                  <ShuffleIcon />
                  Shuffle
                  <span className="mode-state" aria-hidden="true">
                    {shuffle ? 'On' : 'Off'}
                  </span>
                </button>
                <button
                  type="button"
                  className="mode mode-heart"
                  onClick={toggleCurrentFavourite}
                  disabled={!currentId}
                  aria-pressed={isFavourite}
                >
                  <HeartIcon filled={isFavourite} />
                  Pasand
                </button>
              </div>
            </section>

            {songList}
          </main>
        </>
      ) : (
        <>
          <TruckCabin
            screenRef={setScreenSlot}
            song={current}
            statusText={statusText}
            moving={status === 'playing'}
            isPlaying={isPlaying}
            ready={ready}
            hasSongs={hasSongs}
            canShuffle={playable.length >= 2}
            shuffle={shuffle}
            isFavourite={isFavourite}
            error={errorText}
            onPrevious={previous}
            onTogglePlay={togglePlay}
            onNext={next}
            onToggleShuffle={toggleShuffle}
            onToggleFavourite={toggleCurrentFavourite}
          />
          <main className="cabin-list" id="gaane" tabIndex={-1}>
            {songList}
          </main>
        </>
      )}

      <footer className="mudflap">
        <p className="slogans">
          <span>Dheere chalo, gaane suno</span>
          <span className="sep" aria-hidden="true">✦</span>
          <span>Raat lambi hai, chai garam hai</span>
          <span className="sep" aria-hidden="true">✦</span>
          <span>Gaana khatam, safar nahi</span>
        </p>
        <p className="credit">Songs play through YouTube’s embedded player.</p>
      </footer>

      {/* One YouTube player for both views. It stays put in the DOM (moving an
          iframe reloads it) and is laid over the current view's screen box. */}
      <div className={`player-dock player-dock-${view}`} ref={dockRef}>
        {hasSongs && <div className="tv-screen" ref={hostRef} />}
        {screenMessage}
      </div>
    </div>
  )
}
