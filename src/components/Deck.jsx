import { useEffect, useState } from 'react'
import {
  HeartIcon,
  ListIcon,
  MuteIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  RepeatIcon,
  ShuffleIcon,
  VolumeIcon,
} from './Icons.jsx'

function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const rest = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`
}

/**
 * How far into the song, as a slider you can drag. Reads the player a few
 * times a second while it plays; on its own so only this part re-renders.
 */
export function Progress({ getTimes, seek, playing, songKey }) {
  const [times, setTimes] = useState({ current: 0, duration: 0, key: songKey })
  const [dragging, setDragging] = useState(null)

  useEffect(() => {
    const read = () => setTimes({ ...getTimes(), key: songKey })
    read()
    if (!playing) return
    const timer = setInterval(read, 250)
    return () => clearInterval(timer)
  }, [getTimes, playing, songKey])

  // A new song starts at 0 even before the player says so.
  const { current, duration } = times.key === songKey ? times : { current: 0, duration: 0 }
  const value = dragging ?? Math.min(current, duration)
  const percent = duration ? (value / duration) * 100 : 0

  const commit = () => {
    if (dragging === null) return
    seek(dragging)
    setTimes((now) => ({ ...now, current: dragging }))
    setDragging(null)
  }

  return (
    <div className="progress">
      <span className="time">{clock(value)}</span>
      <input
        type="range"
        className="slider"
        min="0"
        max={Math.max(duration, 1)}
        step="1"
        value={value}
        disabled={!duration}
        style={{ '--fill': `${percent}%` }}
        onChange={(event) => setDragging(Number(event.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        aria-label="Gaane mein kahan tak"
        aria-valuetext={`${clock(value)} / ${clock(duration)}`}
      />
      <span className="time">{clock(duration)}</span>
    </div>
  )
}

export function Volume({ volume, muted, onVolume, onToggleMute }) {
  const level = muted ? 0 : volume
  return (
    <div className="volume">
      <button
        type="button"
        className="icon-btn"
        onClick={onToggleMute}
        aria-pressed={muted}
        aria-label={muted ? 'Awaaz kholo' : 'Awaaz band karo'}
      >
        {level === 0 ? <MuteIcon /> : <VolumeIcon />}
      </button>
      <input
        type="range"
        className="slider slider-volume"
        min="0"
        max="100"
        step="1"
        value={level}
        style={{ '--fill': `${level}%` }}
        onChange={(event) => onVolume(Number(event.target.value))}
        aria-label="Awaaz"
      />
    </div>
  )
}

/** The player: the video screen, what's playing and the controls. */
export default function Deck({
  screenRef,
  song,
  label,
  position,
  statusText,
  state,
  error,
  ready,
  hasSongs,
  isPlaying,
  canShuffle,
  shuffle,
  repeat,
  isFavourite,
  songKey,
  getTimes,
  seek,
  volume,
  muted,
  onVolume,
  onToggleMute,
  onPrevious,
  onTogglePlay,
  onNext,
  onToggleShuffle,
  onToggleRepeat,
  onToggleFavourite,
  onShowSongs,
}) {
  return (
    <section className="deck" aria-label="Player">
      {/* The YouTube player is laid over this box (see usePlayerDock). */}
      <div className="deck-screen" ref={screenRef} />

      <div className="deck-body">
        <div className="deck-top">
          <span className="deck-state" data-state={state}>
            {state === 'live' ? 'On Air' : statusText}
          </span>
          <span className="deck-where">
            <span className="deck-label">{label}</span>
            {position && <span className="deck-pos">{position}</span>}
          </span>
        </div>

        <div className="deck-now" aria-live="polite">
          <h2 className="deck-title">{song ? song.title : 'Abhi kuch nahi'}</h2>
          <p className="deck-meta">{song ? song.meta : 'Gaane video ID ka intezaar kar rahe hain'}</p>
        </div>

        {error && (
          <p className="np-error deck-error" role="alert">
            {error}
          </p>
        )}

        <Progress getTimes={getTimes} seek={seek} playing={isPlaying} songKey={songKey} />

        <div className="deck-controls">
          <div className="deck-transport">
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleShuffle}
              disabled={!canShuffle}
              aria-pressed={shuffle}
              aria-label="Shuffle"
            >
              <ShuffleIcon />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onPrevious}
              disabled={!hasSongs}
              aria-label="Pichhla gaana"
            >
              <PrevIcon />
            </button>
            <button
              type="button"
              className="play-btn"
              onClick={onTogglePlay}
              disabled={!ready}
              aria-label={isPlaying ? 'Roko' : 'Chalao'}
            >
              {isPlaying ? <PauseIcon /> : <PlayIcon />}
            </button>
            <button type="button" className="icon-btn" onClick={onNext} disabled={!hasSongs} aria-label="Agla gaana">
              <NextIcon />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleRepeat}
              disabled={!hasSongs}
              aria-pressed={repeat}
              aria-label="Yahi gaana dobara"
            >
              <RepeatIcon />
            </button>
          </div>

          <div className="deck-extras">
            <button type="button" className="deck-chip" onClick={onShowSongs}>
              <ListIcon />
              Gaane
            </button>
            <button
              type="button"
              className="deck-chip deck-heart"
              onClick={onToggleFavourite}
              disabled={!song?.youtubeId}
              aria-pressed={isFavourite}
            >
              <HeartIcon filled={isFavourite} />
              Pasand
            </button>
            <Volume volume={volume} muted={muted} onVolume={onVolume} onToggleMute={onToggleMute} />
          </div>
        </div>
      </div>
    </section>
  )
}
