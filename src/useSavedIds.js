import { useEffect, useState } from 'react'

const VIDEO_ID = /^[\w-]{11}$/

function read(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string' && VIDEO_ID.test(id)) : []
  } catch {
    return []
  }
}

/**
 * A list of YouTube video IDs kept in this browser's localStorage under
 * `key`, such as the favourite songs. Songs are saved by video ID rather than
 * by their place in the list, so a rebuilt playlist doesn't mix them up.
 * Works like useState; in private mode the list just isn't remembered.
 */
export function useSavedIds(key) {
  const [ids, setIds] = useState(() => read(key))

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(ids))
    } catch {
      // Storage full or blocked: the list lasts until the tab is closed.
    }
  }, [key, ids])

  // The radio open in another tab changed the list: take that version, so
  // this tab never writes its older copy over it. (Writing back the same
  // value doesn't fire the event in other tabs, so this can't loop.)
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === key || event.key === null) setIds(read(key))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key])

  return [ids, setIds]
}
