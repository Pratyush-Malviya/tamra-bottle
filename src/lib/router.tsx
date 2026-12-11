import { useEffect, useState, type AnchorHTMLAttributes, type ReactNode } from 'react'

// A small history-API router. The site has three kinds of address: the landing
// page "/", the shop grid "/shop", and one page per bottle "/shop/<slug>". The
// worker and deploy config already serve every path as the app, so no package
// and no server rule is needed.

const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

function readPath() {
  const path = window.location.pathname.replace(/\/+$/, '')
  return path === '' ? '/' : path
}

/** Change the address without a reload, then reset the scroll position. */
export function navigate(to: string) {
  const next = to.startsWith('/') ? to : `/${to}`
  if (next === window.location.pathname + window.location.hash) return
  window.history.pushState({}, '', next)
  emit()

  const hash = next.split('#')[1]
  if (hash) {
    // The target may render after this call, so look for it on the next tick.
    globalThis.setTimeout(() => {
      const el = document.getElementById(hash)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 60)
    return
  }
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
}

/** The current path, without a trailing slash and without the hash. */
export function usePath() {
  const [path, setPath] = useState(() => (typeof window === 'undefined' ? '/' : readPath()))

  useEffect(() => {
    const update = () => setPath(readPath())
    listeners.add(update)
    window.addEventListener('popstate', update)
    return () => {
      listeners.delete(update)
      window.removeEventListener('popstate', update)
    }
  }, [])

  return path
}

/** An anchor that stays client-side for in-app paths. */
export function Link({
  to,
  children,
  className,
  ...rest
}: { to: string; children: ReactNode; className?: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>) {
  return (
    <a
      href={to}
      className={className}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
        if (!to.startsWith('/')) return
        event.preventDefault()
        navigate(to)
      }}
      {...rest}
    >
      {children}
    </a>
  )
}
