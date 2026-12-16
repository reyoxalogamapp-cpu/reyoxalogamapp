import type { PointerEvent } from 'react'

/**
 * Isi --sx/--sy (posisi kursor di dalam elemen) untuk utilitas `sorot-kursor` di index.css,
 * supaya lingkaran emas samar mengikuti mouse. Sentuhan (HP/tablet) diabaikan.
 */
export function gerakSorot(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse') return
  const r = e.currentTarget.getBoundingClientRect()
  e.currentTarget.style.setProperty('--sx', `${e.clientX - r.left}px`)
  e.currentTarget.style.setProperty('--sy', `${e.clientY - r.top}px`)
}
