"use client"

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore } from "react"

/** Where the engine of the page and the dictation of an input stand. */
export type SpeechToTextStatus =
  | "checking"
  | "unsupported"
  | "browser-fallback"
  | "not-downloaded"
  | "downloaded"
  | "downloading"
  | "loading"
  | "ready"
  | "busy"
  // The browser is still opening the microphone; it may be asking the reader for permission.
  | "opening"
  | "recording"
  | "finishing"

/** What went wrong: `code` to tell the cases apart or translate them, `message` to show as is. */
export type SpeechToTextError = {
  code: "no-mic" | "recognition-off" | "recognition-failed" | "engine-failed"
  message: string
}

// The engine of the page, shared by every input that dictates: one worker, one model.
type EngineStatus = Exclude<
  SpeechToTextStatus,
  "browser-fallback" | "busy" | "opening" | "recording" | "finishing"
>

type Dictation = {
  owner: string
  phase: "opening" | "recording" | "finishing"
  liveText: string
}

type Shared = {
  engine: EngineStatus
  progress: number
  // Whether passes are quick enough for live text; on the CPU they are not (ADR-0008).
  live: boolean
  // The size of the model download in bytes.
  size: number
  error?: SpeechToTextError | undefined
  dictation?: Dictation | undefined
}

type Word = { text: string; start: number; end: number }

// The Web Speech API, as far as the browser fallback uses it; TypeScript's DOM types lack it.
type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type RecognitionClass = new () => Recognition

// Safari and Chrome name it with their prefix, Firefox has none.
function browserRecognition() {
  const browser = globalThis as {
    SpeechRecognition?: RecognitionClass
    webkitSpeechRecognition?: RecognitionClass
  }
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition
}

const RATE = 16000
const NO_MIC: SpeechToTextError = { code: "no-mic", message: "The microphone is not available." }
// The live text is transcribed anew about every second.
const PASS_MS = 1000
// Past a minute of audio the older text freezes; the last seconds stay live.
const WINDOW_S = 60
const LIVE_TAIL_S = 10

// Hands the samples of the microphone to the page, 128 at a time.
const RECORDER = `data:text/javascript,${encodeURIComponent(`
registerProcessor("speech-to-text-recorder", class extends AudioWorkletProcessor {
  process([input]) {
    if (input[0]) this.port.postMessage(input[0].slice(0))
    return true
  }
})`)}`

let shared: Shared = { engine: "checking", progress: 0, live: true, size: 0 }
let worker: Worker | undefined
const listeners = new Set<() => void>()

const snapshot = () => shared

function update(next: Partial<Shared>) {
  shared = { ...shared, ...next }
  for (const listener of listeners) listener()
}

// The dictation in flight: its audio, the text frozen so far and the pass awaited.
let pending: { owner: string; onFinal: (text: string) => void } | undefined
let onFinal: (text: string) => void
let closeMic: (() => void) | undefined
let chunks: Float32Array[] = []
let samples = 0
let frozenText = ""
let frozenAt = 0
let pass = 0
let passStarted = 0
let passSeconds = 0
let timer: ReturnType<typeof setTimeout> | undefined
// A dictation for a wave: no live text, and the loudness heard even beside the browser fallback.
let waving = false
let loudness = 0
// Loudness in decibels, as level meters show it: -50 dB and below is silence, -20 dB is full.
const SILENT_DB = -50
const FULL_DB = -20

function measure(chunk: Float32Array) {
  let sum = 0
  for (const sample of chunk) sum += sample * sample
  const db = 10 * Math.log10(sum / chunk.length)
  loudness = Math.min(1, Math.max(0, (db - SILENT_DB) / (FULL_DB - SILENT_DB)))
}

const join = (...parts: string[]) => parts.filter(Boolean).join(" ")

function audioSinceFrozen() {
  const audio = new Float32Array(samples - frozenAt)
  let offset = -frozenAt
  for (const chunk of chunks) {
    if (offset + chunk.length > 0)
      audio.set(chunk.subarray(Math.max(0, -offset)), Math.max(0, offset))
    offset += chunk.length
  }
  return audio
}

function transcribe() {
  pass += 1
  passStarted = Date.now()
  const audio = audioSinceFrozen()
  passSeconds = audio.length / RATE
  worker?.postMessage({ type: "transcribe", id: pass, audio }, [audio.buffer])
}

// Freezes what ended well before the end of a long window: the words, cut before the first
// that reaches into the last seconds, or the pause or silence up to those seconds.
function freeze(words: Word[], seconds: number) {
  if (seconds <= WINDOW_S) return
  const kept = words.findIndex((word) => word.end > seconds - LIVE_TAIL_S)
  const frozen = kept === -1 ? words : words.slice(0, kept)
  frozenText = join(frozenText, frozen.map((word) => word.text).join(" "))
  frozenAt += Math.round((kept === -1 ? seconds - LIVE_TAIL_S : words[kept]!.start) * RATE)
}

function heard(data: { id: number; text: string; words: Word[] }) {
  const dictation = shared.dictation
  if (!dictation || data.id !== pass) return
  const text = join(frozenText, data.text.trim())
  if (dictation.phase === "finishing") {
    end()
    onFinal(text)
    return
  }
  update({ dictation: { ...dictation, liveText: text } })
  freeze(data.words, passSeconds)
  timer = setTimeout(transcribe, Math.max(0, PASS_MS - (Date.now() - passStarted)))
}

async function openMic(onSamples: (chunk: Float32Array) => void) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true },
  })
  const context = new AudioContext({ sampleRate: RATE })
  await context.audioWorklet.addModule(RECORDER)
  const node = new AudioWorkletNode(context, "speech-to-text-recorder")
  node.port.onmessage = ({ data }) => onSamples(data)
  context.createMediaStreamSource(stream).connect(node)
  return () => {
    node.disconnect()
    for (const track of stream.getTracks()) track.stop()
    void context.close()
  }
}

async function begin(owner: string, callback: (text: string) => void) {
  pending = undefined
  onFinal = callback
  chunks = []
  samples = 0
  frozenText = ""
  frozenAt = 0
  update({ error: undefined, dictation: { owner, phase: "opening", liveText: "" } })
  try {
    const close = await openMic((chunk) => {
      chunks.push(chunk)
      samples += chunk.length
      measure(chunk)
    })
    // Stopped or cancelled while the browser asked for the microphone.
    const dictation = shared.dictation
    if (dictation?.owner !== owner || dictation.phase !== "opening") return close()
    closeMic = close
    update({ dictation: { ...dictation, phase: "recording" } })
    // shortcut: without live text one pass at the stop covers the whole dictation, unfrozen; a
    // dictation of many minutes on the CPU waits long for it: pass in windows if readers do that.
    if (shared.live && !waving) timer = setTimeout(transcribe, PASS_MS)
  } catch {
    // A refusal after the reader dropped this dictation is no news.
    if (shared.dictation?.owner !== owner || shared.dictation.phase !== "opening") return
    end()
    update({ error: NO_MIC })
  }
}

// The browser fallback: the browser's own speech recognition hears the dictation instead.
let recognition: Recognition | undefined
// What the browser's errors mean to the reader; "no-speech" and "aborted" end like a stop.
const RECOGNITION_ERRORS: Record<string, SpeechToTextError> = {
  "not-allowed": NO_MIC,
  "audio-capture": NO_MIC,
  "service-not-allowed": {
    code: "recognition-off",
    message: "The browser's speech recognition is turned off on this device.",
  },
}

function failed(error: string) {
  end()
  update({
    error: RECOGNITION_ERRORS[error] ?? {
      code: "recognition-failed",
      message: `The browser's speech recognition failed (${error}).`,
    },
  })
}

// iOS Safari may never end after a stop (WebKit bug 321436), and then hears no later dictation.
const END_MS = 3000
const STOPPED_HEARING: SpeechToTextError = {
  code: "recognition-failed",
  message: "The browser's speech recognition stopped hearing. Close the browser and try again.",
}

function finish() {
  const text = shared.dictation!.liveText
  end()
  onFinal(text)
}

function unended() {
  if (shared.dictation!.liveText) return finish()
  end()
  update({ error: STOPPED_HEARING })
}

function listen(owner: string, callback: (text: string) => void) {
  const Recognition = browserRecognition()!
  const current = new Recognition()
  recognition = current
  onFinal = callback
  // The engine finds the language by itself; the browser takes the page's.
  current.lang = document.documentElement.lang || navigator.language
  current.continuous = true
  current.interimResults = true
  current.onresult = ({ results }) => {
    if (recognition !== current) return
    const liveText = join(...Array.from(results, (result) => result[0]!.transcript.trim()))
    update({ dictation: { ...shared.dictation!, liveText } })
  }
  // After a cancel, recognition is no longer current: the "aborted" that follows is ignored.
  current.onerror = ({ error }) => {
    if (recognition !== current || error === "no-speech" || error === "aborted") return
    failed(error)
  }
  // The browser stops after a stop, and by itself after a silence: either way the text is final.
  current.onend = () => {
    if (recognition !== current) return
    recognition = undefined
    finish()
  }
  update({ error: undefined, dictation: { owner, phase: "recording", liveText: "" } })
  try {
    current.start()
  } catch (error) {
    return failed((error as Error).name)
  }
  // The browser's recognition keeps its audio: a second stream measures the loudness only.
  if (waving)
    openMic(measure).then(
      (close) => (recognition === current ? (closeMic = close) : close()),
      () => {}
    )
}

function releaseMic() {
  clearTimeout(timer)
  closeMic?.()
  closeMic = undefined
  loudness = 0
  const listening = recognition
  recognition = undefined
  listening?.abort()
}

// Ends the dictation: the microphone goes, and every pass still under way is ignored.
function end() {
  releaseMic()
  pass += 1
  update({ dictation: undefined })
}

function received({ data }: MessageEvent) {
  if (data.type === "probe") {
    const engine = !data.supported ? "unsupported" : data.cached ? "downloaded" : "not-downloaded"
    update({ engine, live: data.live, size: data.size })
  } else if (data.type === "progress") {
    update({ engine: "downloading", progress: data.progress })
  } else if (data.type === "ready") {
    update({ engine: "ready" })
    if (pending) void begin(pending.owner, pending.onFinal)
  } else if (data.type === "error") {
    pending = undefined
    if (shared.dictation) end()
    // Back to where it stood, so the reader can try again.
    update({
      engine: FALLBACK[shared.engine] ?? shared.engine,
      error: { code: "engine-failed", message: data.message },
    })
  } else {
    heard(data)
  }
}

const FALLBACK: Partial<Record<EngineStatus, EngineStatus>> = {
  downloading: "not-downloaded",
  loading: "downloaded",
}

// A phone or a tablet; iPadOS calls itself a Mac, with a touch screen.
function onPhoneOrTablet() {
  const agent = navigator.userAgent
  return (
    /Mobi|Android|iPhone|iPad/.test(agent) ||
    (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)
  )
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!worker) {
    worker = new Worker(new URL("./speech-to-text.worker.ts", import.meta.url), { type: "module" })
    worker.onmessage = received
    worker.postMessage({ type: "probe", mobile: onPhoneOrTablet() })
  }
  return () => listeners.delete(listener)
}

function load() {
  // A retry starts without the last error, so the same error again is news.
  update({
    engine: shared.engine === "downloaded" ? "loading" : "downloading",
    progress: 0,
    error: undefined,
  })
  worker?.postMessage({ type: "load" })
}

function start(
  owner: string,
  callback: (text: string) => void,
  browserFallback: boolean,
  wave: boolean
) {
  if (shared.dictation || pending) return
  waving = wave
  if (statusOf(shared, owner, browserFallback) === "browser-fallback")
    return listen(owner, callback)
  if (shared.engine === "ready") return begin(owner, callback)
  if (shared.engine !== "downloaded") return
  pending = { owner, onFinal: callback }
  load()
}

function stop(owner: string) {
  const dictation = shared.dictation
  // A stop while the microphone opens drops the dictation.
  if (dictation?.owner !== owner || dictation.phase === "finishing") return
  // Nothing was recorded while the browser still asked for the microphone.
  if (!closeMic && !recognition) return end()
  update({ dictation: { ...dictation, phase: "finishing" } })
  // The browser hands over its last results, then ends.
  if (recognition) {
    recognition.stop()
    timer = setTimeout(unended, END_MS)
    return
  }
  releaseMic()
  transcribe()
}

function cancel(owner: string) {
  if (pending?.owner === owner) pending = undefined
  if (shared.dictation?.owner === owner) end()
}

function statusOf(state: Shared, owner: string, browserFallback: boolean): SpeechToTextStatus {
  if (state.dictation?.owner === owner) return state.dictation.phase
  if (state.dictation) return "busy"
  if (state.engine === "unsupported" && browserFallback && browserRecognition())
    return "browser-fallback"
  return state.engine
}

export type UseSpeechToTextOptions = {
  /** Receives the final text of a dictation, once it has been transcribed. */
  onFinal: (text: string) => void
  /**
   * Where the engine cannot run, dictates with the browser's own speech recognition instead, if
   * the browser has one. It need not run on the device: the audio may go to the browser's maker.
   * @defaultValue false
   */
  browserFallback?: boolean | undefined
  /**
   * Shows a wave instead of live text: no passes while the reader speaks, one at the stop, and
   * `level` follows the microphone with the browser's speech recognition too.
   * @defaultValue false
   */
  wave?: boolean
}

export type UseSpeechToTextResult = {
  /** Where the engine and this input's dictation stand. */
  status: SpeechToTextStatus
  /** How much of the model download is done, from 0 to 1. */
  progress: number
  /** The provisional text of this input's dictation. */
  liveText: string
  /** Whether the text shows while the user speaks; on the CPU it comes when the dictation stops. */
  live: boolean
  /** The size of the one-time model download, in bytes. */
  downloadSize: number
  /** What went wrong last, if anything: a `code` to translate, and a `message` in English. */
  error?: SpeechToTextError | undefined
  /** How loud this input's dictation is right now, from 0 to 1: read it on every frame. */
  level: () => number
  /** Starts the one-time model download, once the user confirmed it. */
  download: () => void
  /** Starts a dictation, loading the downloaded model first if needed. */
  start: () => void
  /** Stops recording; the final text follows. */
  stop: () => void
  /** Drops the dictation without any text. */
  cancel: () => void
}

/**
 * Dictation with a speech recognition model that runs in the browser - or, with `browserFallback`
 * where it cannot run, the browser's own. Every input on the page shares one engine, and only one
 * of them dictates at a time.
 */
export function useSpeechToText({
  onFinal,
  browserFallback = false,
  wave = false,
}: UseSpeechToTextOptions): UseSpeechToTextResult {
  const owner = useId()
  // The final text goes to the callback of the latest render, not of the one that started.
  const final = useRef(onFinal)
  useLayoutEffect(() => {
    final.current = onFinal
  })
  // An input that goes away takes its dictation along, and the microphone with it.
  useEffect(() => () => cancel(owner), [owner])
  const state = useSyncExternalStore(subscribe, snapshot, snapshot)
  // Flat once stopped, though the meter beside the browser's recognition still hears.
  const level = useCallback(
    () => (statusOf(shared, owner, browserFallback) === "recording" ? loudness : 0),
    [owner, browserFallback]
  )

  return {
    status: statusOf(state, owner, browserFallback),
    progress: state.progress,
    liveText: state.dictation?.owner === owner ? state.dictation.liveText : "",
    live: state.live,
    downloadSize: state.size,
    error: state.error,
    level,
    download: load,
    start: () => void start(owner, (text) => final.current(text), browserFallback, wave),
    stop: () => stop(owner),
    cancel: () => cancel(owner),
  }
}
