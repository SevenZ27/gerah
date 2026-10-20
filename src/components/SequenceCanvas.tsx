import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { frameUrl } from '../lib/data'
import { drawPlaceholder } from '../lib/placeholder'
import { clamp01, coverRect, nearestLoaded, preloadOrder } from '../lib/scroll'
import type { MediaManifest } from '../lib/types'

export interface SequenceHandle {
  draw: (progress: number) => void
}

interface Props {
  manifest: MediaManifest
  ref?: Ref<SequenceHandle>
  className?: string
}

const MAX_DPR = 2

export function SequenceCanvas({ manifest, ref, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const progressRef = useRef(0)
  const images = useRef<HTMLImageElement[]>([])
  const loaded = useRef<boolean[]>([])

  const paint = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const p = progressRef.current
    const w = canvas.width
    const h = canvas.height
    if (manifest.ready) {
      const target = Math.round(p * (manifest.frames - 1))
      const i = nearestLoaded(target, loaded.current)
      if (i >= 0) {
        const img = images.current[i]
        const r = coverRect(img.naturalWidth, img.naturalHeight, w, h)
        ctx.fillStyle = '#0a0a0a'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, r.x, r.y, r.w, r.h)
        return
      }
    }
    drawPlaceholder(ctx, w, h, p)
  }

  useImperativeHandle(ref, () => ({
    draw(progress: number) {
      progressRef.current = clamp01(progress)
      paint()
    },
  }))

  // keep the backing store matched to the element size and pixel ratio
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ro = new ResizeObserver(() => {
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1)
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      paint()
    })
    ro.observe(canvas)
    return () => ro.disconnect()
    // paint only reads refs, so it is safe to leave out of the deps
  }, [])

  // staged preload: first frame, every 10th, then the rest
  useEffect(() => {
    if (!manifest.ready) return
    let cancelled = false
    const set = window.matchMedia('(max-width: 767px)').matches ? 'mobile' : 'desktop'
    const n = manifest.frames
    images.current = Array.from<HTMLImageElement>({ length: n })
    loaded.current = Array.from({ length: n }, () => false)
    const queue = preloadOrder(n)
    const worker = async () => {
      while (queue.length && !cancelled) {
        const i = queue.shift()!
        const img = new Image()
        img.decoding = 'async'
        img.src = frameUrl(set, i)
        try {
          await img.decode()
        } catch {
          continue
        }
        if (cancelled) return
        images.current[i] = img
        loaded.current[i] = true
        const target = Math.round(progressRef.current * (n - 1))
        if (nearestLoaded(target, loaded.current) === i) paint()
      }
    }
    for (let k = 0; k < 4; k++) void worker()
    return () => {
      cancelled = true
    }
  }, [manifest.ready, manifest.frames])

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />
}
