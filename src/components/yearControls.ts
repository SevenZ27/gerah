import type { KeyboardEvent, PointerEvent } from 'react'

/** Keyboard and pointer handling shared by the year charts (they behave like a slider over years). */
export function yearControls(years: number[], selected: number, onSelect: (y: number) => void) {
  const idx = Math.max(0, years.indexOf(selected))
  const onKeyDown = (e: KeyboardEvent) => {
    let next = idx
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = idx + 1
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = idx - 1
    else if (e.key === 'PageUp') next = idx + 10
    else if (e.key === 'PageDown') next = idx - 10
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = years.length - 1
    else return
    e.preventDefault()
    onSelect(years[Math.max(0, Math.min(years.length - 1, next))])
  }
  const onPointer = (e: PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const t = (e.clientX - rect.left) / rect.width
    const i = Math.max(0, Math.min(years.length - 1, Math.floor(t * years.length)))
    if (years[i] !== selected) onSelect(years[i])
  }
  return { onKeyDown, onPointer, idx }
}
