import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { SequenceCanvas, type SequenceHandle } from '../components/SequenceCanvas'
import { StillImage } from '../components/StillImage'
import { stripeColor } from '../lib/color'
import { introState } from '../lib/scroll'
import { chapterAt, introChapters } from '../lib/stats'
import type { CitySummary, MediaManifest, Meta, Series } from '../lib/types'

gsap.registerPlugin(ScrollTrigger)

interface Props {
  series: Series
  city: CitySummary
  meta: Meta
  manifest: MediaManifest
  reducedMotion: boolean
}

const PIN_SCREENS = 4

export function Intro({ series, city, meta, manifest, reducedMotion }: Props) {
  const chapters = useMemo(() => introChapters(series, city, meta), [series, city, meta])
  const first = series.years[0]
  const last = series.years[series.years.length - 1]
  const colors = useMemo(() => series.anomaly_tmax.map((a) => stripeColor(a, meta.stripes_limit)), [series, meta])

  if (reducedMotion) {
    return <IntroStill series={series} meta={meta} manifest={manifest} chapters={chapters} colors={colors} />
  }
  return <IntroPinned series={series} manifest={manifest} chapters={chapters} colors={colors} first={first} last={last} />
}

interface PinnedProps {
  series: Series
  manifest: MediaManifest
  chapters: ReturnType<typeof introChapters>
  colors: string[]
  first: number
  last: number
}

function IntroPinned({ series, manifest, chapters, colors, first, last }: PinnedProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const yearRef = useRef<HTMLSpanElement>(null)
  const stripesRef = useRef<HTMLDivElement>(null)
  const chaptersRef = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLDivElement>(null)
  const hintRef = useRef<HTMLParagraphElement>(null)
  const canvasRef = useRef<SequenceHandle>(null)

  useLayoutEffect(() => {
    const section = sectionRef.current!
    const frames = manifest.frames
    let lastChapter = -1

    const render = (p: number) => {
      const s = introState(p, first, last, frames)
      section.dataset.progress = p.toFixed(4)
      section.dataset.year = String(s.year)
      section.dataset.frame = String(s.frame)
      section.dataset.stripes = String(s.stripes)
      if (yearRef.current) yearRef.current.textContent = String(s.year)
      const cells = stripesRef.current?.children
      if (cells) {
        for (let i = 0; i < cells.length; i++) {
          const on = i < s.stripes ? 'true' : 'false'
          const el = cells[i] as HTMLElement
          if (el.dataset.on !== on) el.dataset.on = on
        }
      }
      const c = chapterAt(chapters, p)
      if (c !== lastChapter && chaptersRef.current) {
        Array.from(chaptersRef.current.children).forEach((el, i) => {
          ;(el as HTMLElement).dataset.active = String(i === c)
        })
        lastChapter = c
      }
      if (titleRef.current) {
        const t = Math.max(0, 1 - p / 0.12)
        titleRef.current.style.opacity = String(t)
        titleRef.current.style.transform = `translateY(${(1 - t) * -24}px)`
        titleRef.current.style.visibility = t === 0 ? 'hidden' : 'visible'
      }
      if (hintRef.current) hintRef.current.style.opacity = String(Math.max(0, 1 - p / 0.05))
      canvasRef.current?.draw(p)
    }

    const state = { p: 0 }
    const ctx = gsap.context(() => {
      gsap.to(state, {
        p: 1,
        ease: 'none',
        onUpdate: () => render(state.p),
        scrollTrigger: {
          trigger: pinRef.current,
          start: 'top top',
          end: () => `+=${window.innerHeight * PIN_SCREENS}`,
          pin: true,
          scrub: 0.5,
          invalidateOnRefresh: true,
        },
      })
    }, section)
    render(0)
    return () => ctx.revert()
  }, [chapters, first, last, manifest.frames])

  return (
    <section ref={sectionRef} id="pembuka" className="on-dark relative bg-night text-white" aria-label="Pembuka" data-testid="intro">
      <div ref={pinRef} className="relative h-svh w-full overflow-hidden">
        <SequenceCanvas ref={canvasRef} manifest={manifest} className="absolute inset-0 h-full w-full" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(10,10,10,0.92)_0%,rgba(10,10,10,0.35)_42%,rgba(10,10,10,0)_62%)]" />

        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-5 text-[13px] text-white/75 md:px-10 md:pt-7">
          <span className="font-semibold tracking-tight text-white">Gerah</span>
          <span className="tnum">
            38 ibu kota provinsi, {first}-{last}
          </span>
        </div>

        <div ref={titleRef} className="absolute inset-x-0 top-[13svh] px-5 md:top-[16svh] md:px-10">
          <h1 className="max-w-[15ch] text-[40px] leading-[1.04] font-semibold tracking-[-0.03em] text-balance md:max-w-[18ch] md:text-[76px]">
            Sejak {first}, kotamu udah makin panas berapa?
          </h1>
        </div>

        <div className="absolute inset-x-0 bottom-0 px-5 pb-6 md:px-10 md:pb-9">
          <div className="grid gap-3 md:grid-cols-[auto_1fr] md:items-end md:gap-12">
            <p className="leading-none" aria-hidden="true">
              <span ref={yearRef} className="tnum block text-[76px] font-semibold tracking-[-0.04em] md:text-[120px]">
                {first}
              </span>
            </p>
            <div ref={chaptersRef} className="relative min-h-[112px] md:min-h-[128px] md:pb-3">
              {chapters.map((c, i) => (
                <div key={c.kicker + i} className="chapter absolute inset-x-0 bottom-0 md:pb-3" data-active={String(i === 0)}>
                  <p className="text-[13px] font-medium tracking-wide text-white/70 uppercase">{c.kicker}</p>
                  <p className="mt-1 max-w-[34ch] text-[19px] leading-snug text-white md:text-[24px]">{c.text}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5">
            <div ref={stripesRef} className="flex h-7 w-full overflow-hidden rounded-[3px] md:h-11" aria-hidden="true">
              {colors.map((color, i) => (
                <div key={series.years[i]} className="stripe-cell h-full flex-1" style={{ background: color }} data-on={String(i === 0)} />
              ))}
            </div>
            <div className="tnum mt-1.5 flex justify-between text-[12px] text-white/70">
              <span>{first}</span>
              <span>{series.capital}, suhu maksimum dibanding rata-rata 1981-2010</span>
              <span>{last}</span>
            </div>
          </div>
          <p ref={hintRef} className="pointer-events-none absolute right-5 bottom-[calc(100%+8px)] text-[13px] text-white/70 md:right-10">
            Scroll pelan-pelan
          </p>
        </div>
      </div>
    </section>
  )
}

interface StillProps {
  series: Series
  meta: Meta
  manifest: MediaManifest
  chapters: ReturnType<typeof introChapters>
  colors: string[]
}

function IntroStill({ series, meta, manifest, chapters, colors }: StillProps) {
  const first = series.years[0]
  const last = series.years[series.years.length - 1]
  const mid = Math.round((first + last) / 2)
  const shots = [
    { name: 'start' as const, p: 0, year: first, chapter: chapters[0] },
    { name: 'middle' as const, p: 0.5, year: mid, chapter: chapters[2] },
    { name: 'end' as const, p: 1, year: last, chapter: chapters[3] },
  ]
  return (
    <section id="pembuka" className="on-dark bg-night px-5 pt-6 pb-14 text-white md:px-10" aria-label="Pembuka" data-testid="intro-still">
      <div className="flex items-center justify-between text-[13px] text-white/75">
        <span className="font-semibold text-white">Gerah</span>
        <span className="tnum">
          38 ibu kota provinsi, {first}-{last}
        </span>
      </div>
      <h1 className="mt-10 max-w-[15ch] text-[40px] leading-[1.04] font-semibold tracking-[-0.03em] md:text-[76px]">
        Sejak {first}, kotamu udah makin panas berapa?
      </h1>
      <p className="mt-4 max-w-[52ch] text-white/75">{chapters[1].text}</p>
      <ol className="mt-10 grid gap-8 md:grid-cols-3 md:gap-6">
        {shots.map((s) => (
          <li key={s.name}>
            <StillImage manifest={manifest} name={s.name} progress={s.p} />
            <p className="tnum mt-3 text-[44px] leading-none font-semibold tracking-tight">{s.year}</p>
            <p className="mt-2 text-[13px] font-medium tracking-wide text-white/70 uppercase">{s.chapter.kicker}</p>
            <p className="mt-1 text-[17px] leading-snug">{s.chapter.text}</p>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex h-10 w-full overflow-hidden rounded-[3px]" aria-hidden="true">
        {colors.map((c, i) => (
          <div key={series.years[i]} className="h-full flex-1" style={{ background: c }} />
        ))}
      </div>
      <p className="tnum mt-1.5 flex justify-between text-[12px] text-white/70">
        <span>{first}</span>
        <span>
          {series.capital}, dibanding rata-rata {meta.base_period[0]}-{meta.base_period[1]}
        </span>
        <span>{last}</span>
      </p>
    </section>
  )
}
