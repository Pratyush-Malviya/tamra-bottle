import { useEffect, useRef, useState, type MouseEvent } from 'react'

import { Container } from '../components/Container'
import { brand, nav } from '../content'
import { cx } from '../lib/cx'
import { navigate, usePath } from '../lib/router'

export function Nav() {
  const [scrolled, setScrolled] = useState(false)
  const wasScrolled = useRef(false)
  const menuRef = useRef<HTMLDetailsElement>(null)
  const path = usePath()
  const isHome = path === '/'

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 12
      if (next !== wasScrolled.current) {
        wasScrolled.current = next
        setScrolled(next)
      }
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // A section link is an in-page anchor at home and a real path elsewhere.
  const resolve = (href: string) => (href.startsWith('#') && !isHome ? `/${href}` : href)

  const follow = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    if (!href.startsWith('/')) return
    event.preventDefault()
    navigate(href)
  }

  const closeMenu = () => {
    if (menuRef.current) menuRef.current.open = false
  }

  const links = nav.links.map((link) => ({ ...link, href: resolve(link.href) }))

  return (
    <header
      className={cx(
        'fixed inset-x-0 top-0 z-50 transition-colors duration-300',
        scrolled ? 'border-b border-line bg-bg/80 backdrop-blur-xl' : 'border-b border-transparent',
      )}
    >
      <Container className="flex h-16 items-center justify-between gap-4 text-[12px]">
        <div className="flex items-center gap-6">
          <button
            type="button"
            className="flex items-center gap-1 text-muted transition-colors hover:text-fg"
            aria-label="Language"
          >
            <span className="font-medium">EN</span>
            <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M3 4.5 6 7.5 9 4.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <a
            href="/"
            className="flex items-baseline gap-2"
            onClick={(event) => follow(event, '/')}
          >
            <span className="font-display text-[18px] leading-none tracking-[-0.01em] text-primary">{brand.name}</span>
          </a>
        </div>

        <nav className="hidden items-center gap-1 rounded-full border border-line/80 bg-surface/90 px-2 py-1 shadow-xs backdrop-blur-md md:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(event) => follow(event, link.href)}
              aria-current={link.href === path ? 'page' : undefined}
              className={cx(
                'rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors hover:bg-bg hover:text-accent',
                link.href === path ? 'bg-bg text-accent' : 'text-muted',
              )}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <details ref={menuRef} className="relative md:hidden">
          <summary className="list-none cursor-pointer text-muted transition-colors hover:text-primary">Menu</summary>
          <div className="absolute right-0 top-8 z-50 min-w-[160px] rounded-card bg-bg p-2 shadow-none border border-line">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(event) => {
                  follow(event, link.href)
                  closeMenu()
                }}
                className="block rounded-control px-3 py-2 text-muted transition-colors hover:bg-surface hover:text-primary"
              >
                {link.label}
              </a>
            ))}
          </div>
        </details>

        <div className="flex items-center gap-4">
          <a href="#" className="hidden text-muted transition-colors hover:text-primary sm:block" aria-label="Instagram">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="18" height="18" rx="5" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
            </svg>
          </a>
          <a href="#" className="hidden text-muted transition-colors hover:text-primary sm:block">
            Sign in
          </a>
          <a
            href={resolve(nav.price.href)}
            onClick={(event) => follow(event, resolve(nav.price.href))}
            className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-[12px] font-medium text-primary-text transition-colors hover:bg-black"
          >
            {nav.price.label}
          </a>
        </div>
      </Container>
    </header>
  )
}
