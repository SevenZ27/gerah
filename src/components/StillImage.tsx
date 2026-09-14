import { useEffect, useRef } from 'react'
import { stillUrl } from '../lib/data'
import { drawPlaceholder } from '../lib/placeholder'
import type { MediaManifest } from '../lib/types'

interface Props {
  manifest: MediaManifest
  name: 'start' | 'middle' | 'end'
  progress: number
}

const ALT = {
  start: 'Gelas es teh penuh es, cahaya biru dingin',
  middle: 'Esnya mulai mencair, cahaya mulai hangat',
  end: 'Esnya sudah cair, gelas berembun, cahaya oranye',
}

/** Still frame for reduced motion. Uses the real still if frames exist, otherwise draws the placeholder once. */
export function StillImage({ manifest, name, progress }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (manifest.ready) return
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(canvas.clientWidth * dpr) || 600
    canvas.height = Math.round(canvas.clientHeight * dpr) || 340
    drawPlaceholder(ctx, canvas.width, canvas.height, progress)
  }, [manifest.ready, progress])

  if (manifest.ready) {
    return <img src={stillUrl(name)} alt={ALT[name]} className="aspect-video w-full rounded-lg object-cover" loading="lazy" />
  }
  return <canvas ref={ref} role="img" aria-label={`Ilustrasi: ${ALT[name].toLowerCase()}`} className="aspect-video w-full rounded-lg" />
}
