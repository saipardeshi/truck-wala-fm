import { useCallback, useEffect, useRef, useState } from 'react'
import { loadYouTubeApi } from './youtube.js'

// YT.PlayerState values → names the UI uses.
const STATES = {
  [-1]: 'unstarted',
  0: 'ended',
  1: 'playing',
  2: 'paused',
  3: 'buffering',
  5: 'cued',
}

/**
 * Mounts a YouTube IFrame player inside the element `hostRef` points to.
 * `onEnded` and `onError` always see the latest values passed in.
 */
export function useYouTubePlayer({ enabled, onEnded, onError }) {
  const hostRef = useRef(null)
  const playerRef = useRef(null)
  const callbacksRef = useRef({ onEnded, onError })
  const [ready, setReady] = useState(false)
  const [status, setStatus] = useState('unstarted')
  const [videoId, setVideoId] = useState(null)
  const [loadError, setLoadError] = useState(null)

  useEffect(() => {
    callbacksRef.current = { onEnded, onError }
  })

  useEffect(() => {
    if (!enabled) return
    const host = hostRef.current
    let cancelled = false
    let player = null

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return
        // The API swaps the element it is given for an <iframe>, so hand it a
        // throwaway child rather than a node React manages.
        const mount = document.createElement('div')
        host.append(mount)
        player = new YT.Player(mount, {
          width: '100%',
          height: '100%',
          playerVars: {
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: () => {
              if (cancelled) return
              playerRef.current = player
              setReady(true)
            },
            onStateChange: ({ data }) => {
              const next = STATES[data] ?? 'unstarted'
              setStatus(next)
              if (next === 'ended') callbacksRef.current.onEnded?.()
            },
            onError: ({ data }) => callbacksRef.current.onError?.(data),
          },
        })
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error)
      })

    return () => {
      cancelled = true
      playerRef.current = null
      setReady(false)
      setStatus('unstarted')
      player?.destroy()
      host.replaceChildren()
    }
  }, [enabled])

  // `videoId` is the video `status` is about. Until a newly asked-for video
  // takes over, the status is still the last one's, so a "playing" left over
  // from the last song is never taken as the new one playing.
  const load = useCallback((id) => {
    if (!playerRef.current) return
    setVideoId(id)
    setStatus('buffering')
    playerRef.current.loadVideoById(id)
  }, [])
  const cue = useCallback((id) => {
    if (!playerRef.current) return
    setVideoId(id)
    setStatus('unstarted')
    playerRef.current.cueVideoById(id)
  }, [])
  const play = useCallback(() => playerRef.current?.playVideo(), [])
  const pause = useCallback(() => playerRef.current?.pauseVideo(), [])

  /** Where the song is and how long it is, in seconds (0 before it loads). */
  const getTimes = useCallback(() => {
    const player = playerRef.current
    return {
      current: player?.getCurrentTime?.() || 0,
      duration: player?.getDuration?.() || 0,
    }
  }, [])
  const seek = useCallback((seconds) => playerRef.current?.seekTo(seconds, true), [])
  // Phones ignore the volume (it follows the device's buttons); mute works.
  const setVolume = useCallback((volume, muted) => {
    const player = playerRef.current
    if (!player) return
    player.setVolume(volume)
    if (muted) player.mute()
    else player.unMute()
  }, [])

  return {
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
  }
}
