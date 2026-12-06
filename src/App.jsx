import { memo, useDeferredValue, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import {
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

/** Index of the playable song `direction` steps away, wrapping around. */
function stepFrom(index, direction) {
  const position = playable.findIndex((song) => song.index === index)
  if (position === -1) return playable[0].index
  const next = (position + direction + playable.length) % playable.length
  return playable[next].index
}

// ── Playback order ────────────────────────────────────────────────────────
// `request` changes only when the song changes; the player effect keys on it.
// `history` holds the songs played before the current one, so Previous can
// retrace a shuffled route.

const HISTORY_LIMIT = 200

const initialPlayer = {
  request: { index: playable[0]?.index ?? 0, autoplay: false },
  history: [],
  shuffle: false,
  error: null,
}

/**
 * A random playable song, avoiding the current one and the most recent
 * ones. `roll` is a number in [0, 1) so the reducer stays pure.
 */
function randomFrom(state, roll) {
  const { index } = state.request
  if (playable.length < 3) return stepFrom(index, 1)
  const recentCount = Math.min(state.history.length, Math.floor(playable.length / 2))
  const recent = new Set([index, ...state.history.slice(state.history.length - recentCount)])
  const start = Math.floor(roll * playable.length)
  for (let offset = 0; offset < playable.length; offset += 1) {
    const candidate = playable[(start + offset) % playable.length].index
    if (!recent.has(candidate)) return candidate
  }
  return stepFrom(index, 1)
}

function moveTo(state, index, { remember = true } = {}) {
  const from = state.request.index
  return {
    ...state,
    request: { index, autoplay: true },
    history:
      remember && index !== from ? [...state.history, from].slice(-HISTORY_LIMIT) : state.history,
    error: null,
  }
}

function playerReducer(state, action) {
  switch (action.type) {
    case 'select':
      return moveTo(state, action.index)
    case 'next':
      return moveTo(
        state,
        state.shuffle ? randomFrom(state, action.roll) : stepFrom(state.request.index, 1),
      )
    case 'previous':
      if (state.shuffle && state.history.length > 0) {
        return {
          ...state,
          request: { index: state.history.at(-1), autoplay: true },
          history: state.history.slice(0, -1),
          error: null,
        }
      }
      return moveTo(state, stepFrom(state.request.index, -1), { remember: false })
    case 'toggle-shuffle':
      return { ...state, shuffle: !state.shuffle }
    case 'error':
      return { ...state, error: action.message }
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
const SongRow = memo(function SongRow({ song, isCurrent, isPlaying }) {
  return (
    <li>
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
        {isCurrent ? (
          <Equalizer active={isPlaying} />
        ) : (
          !song.youtubeId && <span className="chip">ID chahiye</span>
        )}
      </button>
    </li>
  )
})

function filterSongs(query) {
  const words = loose(query).split(' ').filter(Boolean)
  if (words.length === 0) return playlist
  return playlist.filter((song) => words.every((word) => song.searchText.includes(word)))
}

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
  const [{ request, shuffle, error }, dispatch] = useReducer(playerReducer, initialPlayer)
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const results = useMemo(() => filterSongs(deferredQuery), [deferredQuery])
  const isSearching = deferredQuery.trim() !== ''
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

  const next = () => dispatch({ type: 'next', roll: Math.random() })
  const previous = () => dispatch({ type: 'previous' })

  const { hostRef, ready, status, loadError, load, cue, play, pause } = useYouTubePlayer({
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

  // Keep the playing song in sight as the radio moves through the list.
  useEffect(() => {
    const list = listRef.current
    const row = list?.querySelector('[aria-current="true"]')
    if (list && row) revealRow(list, row)
  }, [request.index, isSearching, view])

  // A new search starts at the top of its results.
  useEffect(() => {
    if (deferredQuery.trim() && listRef.current) listRef.current.scrollTop = 0
  }, [deferredQuery])

  const isPlaying = status === 'playing' || status === 'buffering'
  const current = hasSongs ? playlist[request.index] : null

  const togglePlay = () => {
    if (!ready) return
    if (isPlaying) pause()
    else play()
  }

  const selectSong = (index) => {
    if (index === request.index) togglePlay()
    else dispatch({ type: 'select', index })
  }

  const onListClick = (event) => {
    const button = event.target.closest('button[data-index]')
    if (button) selectSong(Number(button.dataset.index))
  }

  // Enter in the search box plays the first match.
  const onSearchSubmit = (event) => {
    event.preventDefault()
    const first = filterSongs(query).find((song) => song.youtubeId)
    if (first) selectSong(first.index)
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

  const songList = (
    <section className="route" aria-labelledby="route-title">
      <div className="route-head">
        <h2 id="route-title" className="route-title">
          Aaj ka safar
        </h2>
        <p className="route-count" role="status">
          {isSearching
            ? results.length === 1
              ? '1 gaana mila'
              : `${results.length} gaane mile`
            : `${playable.length}/${playlist.length} gaane tayyar`}
        </p>
      </div>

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
        {results.length > 0 || !isSearching ? (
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
                />
              )
            })}
          </ol>
        ) : (
          <div className="songs-empty">
            <p>Is naam ka gaana is safar mein nahi mila.</p>
            <button type="button" className="chip-button" onClick={() => setQuery('')}>
              Saare gaane dikhao
            </button>
          </div>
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
                <p className="np-label">Ab baj raha hai</p>
                <h2 className="np-title">{current ? current.title : 'Abhi kuch nahi'}</h2>
                <p className="np-meta">
                  {current
                    ? current.meta
                    : `${playlist.length} gaane video ID ka intezaar kar rahe hain`}
                </p>
              </div>

              {error && (
                <p className="np-error" role="alert">
                  {error}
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
            error={error}
            onPrevious={previous}
            onTogglePlay={togglePlay}
            onNext={next}
            onToggleShuffle={toggleShuffle}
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
