const API_SRC = 'https://www.youtube.com/iframe_api'
const ID_PATTERN = /^[\w-]{11}$/

let apiPromise = null

/** Loads the YouTube IFrame Player API once and resolves with `window.YT`. */
export function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)

  apiPromise ??= new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      resolve(window.YT)
    }

    const script = document.createElement('script')
    script.src = API_SRC
    script.async = true
    script.onerror = () => {
      apiPromise = null
      script.remove()
      reject(new Error('The YouTube player script could not be loaded.'))
    }
    document.head.append(script)
  })

  return apiPromise
}

/**
 * Returns the 11-character video ID from a raw ID or a YouTube link,
 * or null when nothing usable is there (e.g. an unfilled placeholder).
 */
export function getVideoId(value) {
  const raw = String(value ?? '').trim()
  if (!raw) return null
  if (ID_PATTERN.test(raw)) return raw

  let url
  try {
    url = new URL(raw.includes('://') ? raw : `https://${raw}`)
  } catch {
    return null
  }

  const host = url.hostname.replace(/^(www|m|music)\./, '')
  let candidate = null
  if (host === 'youtu.be') {
    candidate = url.pathname.split('/')[1]
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    candidate =
      url.searchParams.get('v') ??
      url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/]+)/)?.[1]
  }

  return candidate && ID_PATTERN.test(candidate) ? candidate : null
}

// Written for listeners: the radio itself says what happens next (it moves on
// to another song), so these only say what went wrong.
const PLAYER_ERRORS = {
  2: 'Is gaane ki video ID theek nahi hai.',
  5: 'Player mein kuch gadbad hui.',
  100: 'Yeh video YouTube par nahi mili. Shayad hata di gayi hai ya private hai.',
  101: 'Is video ke malik ne ise doosri sites par chalane ki ijazat nahi di.',
  150: 'Is video ke malik ne ise doosri sites par chalane ki ijazat nahi di.',
}

/** Human-readable message for a YouTube player `onError` code. */
export function describePlayerError(code) {
  return PLAYER_ERRORS[code] ?? `YouTube player error (code ${code}).`
}
