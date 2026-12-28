import { useSyncExternalStore } from 'react'

/** The page is in the address after "#", so links, reload and the back button work. */
export interface Route {
  page: string
  id?: string
  query: URLSearchParams
}

export function parseRoute(hash: string): Route {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?', 2)
  const [page = '', id] = path.split('/')
  return { page: page || 'alerts', id: id ? decode(id) : undefined, query: new URLSearchParams(query) }
}

function decode(value: string) {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

function subscribe(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

export function useHash() {
  return useSyncExternalStore(subscribe, () => window.location.hash)
}

export function go(hash: string) {
  window.location.hash = hash
}
