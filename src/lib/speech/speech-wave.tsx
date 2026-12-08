"use client"

import { useEffect, useRef, type ComponentProps, type RefObject } from "react"
import SiriWave from "siriwave"

// brief's own edit: cn from the cn package, as in src/components/ui.
import { cn } from "cn"

export type SpeechWaveProps = Omit<ComponentProps<"div">, "children"> & {
  /** How loud the dictation is, from 0 to 1, read on every frame: `useSpeechToText`'s `level`. */
  level: () => number
  /** The element whose `--wave-1` to `--wave-3` the curves take: the wave itself by default. */
  colors?: RefObject<HTMLElement | null>
}

// siriwave takes "r,g,b": a pixel painted in any CSS color gives it, oklch tokens included.
function rgb(color: string) {
  const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  return Array.from(context.getImageData(0, 0, 1, 1).data.subarray(0, 3))
}

// The curves in --wave-1 to --wave-3, else the theme's chart colors, read as the wave starts.
function curves(strip: HTMLElement) {
  const style = getComputedStyle(strip)
  const token = (name: string) => style.getPropertyValue(name).trim()
  const dark = rgb(token("--background")).reduce((sum, channel) => sum + channel) < 3 * 128
  const colors = [1, 2, 3].map((n) => ({
    color: rgb(token(`--wave-${n}`) || token(`--chart-${n}`)).join(","),
  }))
  return {
    // "lighter" glows on a dark page and washes out on a light one.
    globalCompositeOperation: dark ? ("lighter" as const) : ("source-over" as const),
    // siriwave paints its base line white, which a light page cannot show.
    curveDefinition: dark ? [{ color: "255,255,255", supportLine: true }, ...colors] : colors,
  }
}

// siriwave's ios9 curves fill about a third of their height at amplitude 1: speech fills it.
const GAIN = 3

// Draws the wave into the strip and follows the level on every frame, until the cleanup.
function follow(strip: HTMLElement, level: () => number, colors: HTMLElement) {
  // shortcut: the wave keeps the strip's width from the start; resize it if readers resize.
  const wave = new SiriWave({
    container: strip,
    style: "ios9",
    amplitude: 0,
    // With reduced motion the curves grow and shrink, but do not travel.
    speed: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 0.2,
    ...curves(colors),
  })
  let frame = requestAnimationFrame(function step() {
    wave.setAmplitude(level() * GAIN)
    frame = requestAnimationFrame(step)
  })
  return () => {
    cancelAnimationFrame(frame)
    wave.dispose()
  }
}

/**
 * A wave that follows the reader's voice while they dictate, for any input. It takes the size
 * the page gives it, and its curves take `--wave-1` to `--wave-3`, set on it or above it, else
 * `--chart-1` to `--chart-3`.
 */
export function SpeechWave({ level, colors, className, ...props }: SpeechWaveProps) {
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => follow(strip.current!, level, colors?.current ?? strip.current!), [level, colors])
  return (
    <div
      {...props}
      ref={strip}
      aria-hidden
      data-slot="speech-wave"
      className={cn("pointer-events-none", className)}
    />
  )
}
