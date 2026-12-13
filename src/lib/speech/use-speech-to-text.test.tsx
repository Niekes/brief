// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FakeNode, FakeRecognition, FakeWorker, stubBrowser, track } from "./fakes.test.helpers";

let useOther: () => { status: string; start: () => void };

async function load() {
  vi.resetModules();
  const module = await import("./use-speech-to-text");
  useOther = () => module.useSpeechToText({ onFinal: () => {} });
  return module;
}

// A hook whose engine is loaded, ready for a dictation.
async function ready(onFinal = vi.fn(), live = true) {
  const { useSpeechToText } = await load();
  const hook = renderHook(() => useSpeechToText({ onFinal }));
  FakeWorker.last.reply({ type: "probe", supported: true, cached: true, live, size: 670488135 });
  await act(async () => hook.result.current.start());
  FakeWorker.last.reply({ type: "ready" });
  await act(async () => {});
  return { ...hook, onFinal, worker: FakeWorker.last };
}

beforeEach(stubBrowser);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useSpeechToText", () => {
  it.each([
    ["a desktop", {}, false],
    ["an iPhone", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)" }, true],
    ["an Android phone", { userAgent: "Mozilla/5.0 (Linux; Android 16) Mobile" }, true],
    [
      "an iPad, which calls itself a Mac",
      { userAgent: "Mozilla/5.0 (Macintosh)", maxTouchPoints: 5 },
      true,
    ],
    ["an Android tablet", { userAgent: "Mozilla/5.0 (Linux; Android 16)" }, true],
  ])("asks whether the engine runs on %s", async (_, agent, mobile) => {
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (Macintosh)",
      maxTouchPoints: 0,
      ...agent,
    });
    const { useSpeechToText } = await load();
    renderHook(() => useSpeechToText({ onFinal: () => {} }));
    expect(FakeWorker.last.sent).toEqual([{ type: "probe", mobile }]);
  });

  it("says so where the browser cannot run the engine", async () => {
    const { useSpeechToText } = await load();
    const { result } = renderHook(() => useSpeechToText({ onFinal: () => {} }));
    expect(result.current.status).toBe("checking");

    FakeWorker.last.reply({ type: "probe", supported: false, cached: false, live: true });
    expect(result.current.status).toBe("unsupported");
  });

  it("downloads the model only once asked to, and reports how far it got", async () => {
    const { useSpeechToText } = await load();
    const { result } = renderHook(() => useSpeechToText({ onFinal: () => {} }));
    FakeWorker.last.reply({ type: "probe", supported: true, cached: false, live: true });
    expect(result.current.status).toBe("not-downloaded");
    expect(FakeWorker.last.sent.map((m) => m.type)).toEqual(["probe"]);

    act(() => result.current.download());
    expect(FakeWorker.last.sent.at(-1)).toEqual({ type: "load" });
    FakeWorker.last.reply({ type: "progress", progress: 0.25 });
    expect(result.current).toMatchObject({ status: "downloading", progress: 0.25 });

    FakeWorker.last.reply({ type: "ready" });
    expect(result.current.status).toBe("ready");
  });

  it("shows live text while recording and hands over the final text on stop", async () => {
    vi.useFakeTimers();
    const { result, onFinal, worker } = await ready();
    expect(result.current.status).toBe("recording");

    act(() => FakeNode.last.speak(1));
    act(() => void vi.advanceTimersByTime(1000));
    const pass = worker.sent.at(-1)!;
    expect(pass).toMatchObject({ type: "transcribe" });
    expect((pass.audio as Float32Array).length).toBe(16000);

    worker.reply({ type: "text", id: pass.id, text: "Hello", words: [] });
    expect(result.current.liveText).toBe("Hello");

    act(() => FakeNode.last.speak(0.5));
    act(() => result.current.stop());
    expect(result.current.status).toBe("finishing");
    const last = worker.sent.at(-1)!;
    expect((last.audio as Float32Array).length).toBe(24000);
    expect(track.stop).toHaveBeenCalled();

    worker.reply({ type: "text", id: last.id, text: "Hello world.", words: [] });
    expect(onFinal).toHaveBeenCalledWith("Hello world.");
    expect(result.current).toMatchObject({ status: "ready", liveText: "" });
    vi.useRealTimers();
  });

  it("on the CPU, transcribes once, when the dictation stops", async () => {
    vi.useFakeTimers();
    const { result, onFinal, worker } = await ready(vi.fn(), false);
    expect(result.current).toMatchObject({ live: false, downloadSize: 670488135 });

    act(() => FakeNode.last.speak(3));
    act(() => void vi.advanceTimersByTime(3000));
    expect(worker.sent.map((m) => m.type)).toEqual(["probe", "load"]);

    act(() => result.current.stop());
    const last = worker.sent.at(-1)!;
    expect((last.audio as Float32Array).length).toBe(16000 * 3);
    worker.reply({ type: "text", id: last.id, text: "Hello world.", words: [] });
    expect(onFinal).toHaveBeenCalledWith("Hello world.");
    vi.useRealTimers();
  });

  it("drops a cancelled dictation without any text", async () => {
    vi.useFakeTimers();
    const { result, onFinal, worker } = await ready();
    act(() => FakeNode.last.speak(1));
    act(() => void vi.advanceTimersByTime(1000));
    const pass = worker.sent.at(-1)!;
    act(() => result.current.cancel());
    worker.reply({ type: "text", id: pass.id, text: "Hello", words: [] });

    expect(onFinal).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ status: "ready", liveText: "" });
    vi.useRealTimers();
  });

  it("lets one input dictate at a time", async () => {
    const { result } = await ready();
    const other = renderHook(() => useOther());
    expect(other.result.current.status).toBe("busy");
    await act(async () => other.result.current.start());
    expect(result.current.status).toBe("recording");
    expect(other.result.current.status).toBe("busy");
  });

  it("freezes the older text past a minute and transcribes only the rest", async () => {
    vi.useFakeTimers();
    const { result, onFinal, worker } = await ready();
    act(() => FakeNode.last.speak(30));
    act(() => FakeNode.last.speak(40));
    act(() => void vi.advanceTimersByTime(1000));
    expect((worker.sent.at(-1)!.audio as Float32Array).length).toBe(16000 * 70);
    const words = [
      { text: "Early", start: 1, end: 2 },
      { text: "words.", start: 2, end: 3 },
      { text: "Late", start: 65, end: 66 },
      { text: "words.", start: 66, end: 67 },
    ];
    worker.reply({
      type: "text",
      id: worker.sent.at(-1)!.id,
      text: "Early words. Late words.",
      words,
    });
    expect(result.current.liveText).toBe("Early words. Late words.");

    act(() => result.current.stop());
    const last = worker.sent.at(-1)!;
    expect((last.audio as Float32Array).length).toBe(16000 * 5);
    worker.reply({ type: "text", id: last.id, text: "Late words, final.", words: [] });
    expect(onFinal).toHaveBeenCalledWith("Early words. Late words, final.");
    vi.useRealTimers();
  });

  it("measures the last seconds against the audio a pass heard", async () => {
    vi.useFakeTimers();
    const { result, worker } = await ready();
    act(() => FakeNode.last.speak(70));
    act(() => void vi.advanceTimersByTime(1000));
    act(() => FakeNode.last.speak(5));
    const words = [
      { text: "Early", start: 1, end: 2 },
      { text: "late.", start: 63, end: 64 },
    ];
    worker.reply({ type: "text", id: worker.sent.at(-1)!.id, text: "Early late.", words });
    act(() => result.current.stop());
    expect((worker.sent.at(-1)!.audio as Float32Array).length).toBe(16000 * 12);
    vi.useRealTimers();
  });

  it.each([
    ["a pause", [{ text: "Early.", start: 1, end: 2 }], "Early."],
    ["silence", [], ""],
  ])("freezes %s past a minute too", async (_, words, frozen) => {
    vi.useFakeTimers();
    const { result, worker, onFinal } = await ready();
    act(() => FakeNode.last.speak(70));
    act(() => void vi.advanceTimersByTime(1000));
    worker.reply({ type: "text", id: worker.sent.at(-1)!.id, text: frozen, words });
    act(() => result.current.stop());
    const last = worker.sent.at(-1)!;
    expect((last.audio as Float32Array).length).toBe(16000 * 10);
    worker.reply({ type: "text", id: last.id, text: "Then more.", words: [] });
    expect(onFinal).toHaveBeenCalledWith(frozen ? "Early. Then more." : "Then more.");
    vi.useRealTimers();
  });

  it("reports a microphone it may not use", async () => {
    vi.stubGlobal("navigator", {
      mediaDevices: { getUserMedia: async () => Promise.reject(new Error("denied")) },
    });
    const { result } = await ready();
    expect(result.current).toMatchObject({
      status: "ready",
      error: { code: "no-mic", message: "The microphone is not available." },
    });
  });

  it("reports an engine that failed to load", async () => {
    const { useSpeechToText } = await load();
    const { result } = renderHook(() => useSpeechToText({ onFinal: () => {} }));
    FakeWorker.last.reply({ type: "probe", supported: true, cached: false, live: true });
    act(() => result.current.download());
    FakeWorker.last.reply({ type: "error", message: "No GPU memory." });
    expect(result.current).toMatchObject({
      status: "not-downloaded",
      error: { code: "engine-failed", message: "No GPU memory." },
    });
  });

  it("ends a dictation whose transcription failed", async () => {
    const { result, worker } = await ready();
    act(() => result.current.stop());
    worker.reply({ type: "error", message: "Device lost." });
    expect(result.current).toMatchObject({
      status: "ready",
      error: { code: "engine-failed", message: "Device lost." },
      liveText: "",
    });
    expect(track.stop).toHaveBeenCalled();
  });

  it("lets go of a microphone granted after the dictation was cancelled", async () => {
    let grant!: (stream: unknown) => void;
    const stream = new Promise((resolve) => (grant = resolve));
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => stream } });
    const { result } = await ready();
    act(() => result.current.cancel());
    await act(async () => grant({ getTracks: () => [track] }));
    expect(track.stop).toHaveBeenCalled();
    expect(result.current.status).toBe("ready");
  });

  it("ignores what does not apply to where it stands", async () => {
    const { useSpeechToText } = await load();
    const { result } = renderHook(() => useSpeechToText({ onFinal: () => {} }));
    act(() => result.current.start());
    expect(FakeWorker.last.sent.map((m) => m.type)).toEqual(["probe"]);

    FakeWorker.last.reply({ type: "probe", supported: true, cached: true, live: true });
    act(() => result.current.start());
    act(() => result.current.start());
    act(() => result.current.stop());
    act(() => result.current.cancel());
    expect(FakeWorker.last.sent.map((m) => m.type)).toEqual(["probe", "load"]);
    FakeWorker.last.reply({ type: "ready" });
    await act(async () => {});
    act(() => result.current.cancel());
    await act(async () => result.current.start());
    expect(result.current.status).toBe("recording");
  });

  it("lets go of the microphone when the dictating input goes away", async () => {
    const { unmount } = await ready();
    const other = renderHook(() => useOther());
    expect(other.result.current.status).toBe("busy");
    unmount();
    expect(track.stop).toHaveBeenCalled();
    expect(other.result.current.status).toBe("ready");
  });

  it("says it is opening the microphone until the browser answers", async () => {
    let grant!: (stream: unknown) => void;
    const stream = new Promise((resolve) => (grant = resolve));
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => stream } });
    const { result } = await ready();
    expect(result.current.status).toBe("opening");
    expect(result.current.level()).toBe(0);
    await act(async () => grant({ getTracks: () => [track] }));
    expect(result.current.status).toBe("recording");
  });

  it("stays quiet when the writer cancels and then refuses the microphone", async () => {
    let refuse!: (error: Error) => void;
    const stream = new Promise((_, reject) => (refuse = reject));
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => stream } });
    const { result } = await ready();
    act(() => result.current.cancel());
    await act(async () => refuse(new Error("denied")));
    expect(result.current.error).toBeUndefined();
    expect(result.current.status).toBe("ready");
  });

  it("drops a dictation stopped before the microphone opened", async () => {
    let grant!: (stream: unknown) => void;
    const stream = new Promise((resolve) => (grant = resolve));
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: () => stream } });
    const { result, worker, onFinal } = await ready();
    expect(result.current.status).toBe("opening");
    act(() => result.current.stop());
    expect(result.current.status).toBe("ready");
    await act(async () => grant({ getTracks: () => [track] }));
    expect(worker.sent.map((m) => m.type)).not.toContain("transcribe");
    expect(onFinal).not.toHaveBeenCalled();
    expect(track.stop).toHaveBeenCalled();
    expect(result.current.status).toBe("ready");
  });

  it("lets the reader try again after a failed download", async () => {
    const { useSpeechToText } = await load();
    const { result } = renderHook(() => useSpeechToText({ onFinal: () => {} }));
    FakeWorker.last.reply({ type: "probe", supported: true, cached: false, live: true });
    act(() => result.current.download());
    FakeWorker.last.reply({ type: "error", message: "Network error." });
    expect(result.current).toMatchObject({
      status: "not-downloaded",
      error: { code: "engine-failed", message: "Network error." },
    });

    act(() => result.current.download());
    expect(result.current).toMatchObject({ status: "downloading", error: undefined });
  });
});

// A hook that may fall back to the browser's own speech recognition.
async function fallback(
  probe = { supported: false, cached: false, live: true },
  onFinal = vi.fn(),
) {
  const { useSpeechToText } = await load();
  const hook = renderHook(() => useSpeechToText({ onFinal, browserFallback: true }));
  FakeWorker.last.reply({ type: "probe", ...probe });
  return { ...hook, onFinal };
}

describe("useSpeechToText with the browser fallback", () => {
  beforeEach(() => {
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    document.documentElement.lang = "de";
  });

  it("uses the browser's speech recognition where the engine cannot run", async () => {
    const { result } = await fallback();
    expect(result.current.status).toBe("browser-fallback");
    act(() => result.current.start());
    expect(result.current.status).toBe("recording");
    const recognition = FakeRecognition.last;
    expect(recognition).toMatchObject({ lang: "de", continuous: true, interimResults: true });
    expect(recognition.start).toHaveBeenCalled();
    expect(FakeWorker.last.sent.map((m) => m.type)).toEqual(["probe"]);
  });

  it("shows live text and hands over the final text once the browser is done", async () => {
    const { result, onFinal } = await fallback();
    act(() => result.current.start());
    const recognition = FakeRecognition.last;
    recognition.hear("Hello");
    expect(result.current.liveText).toBe("Hello");
    recognition.hear("Hello there.", " How are");
    expect(result.current.liveText).toBe("Hello there. How are");

    act(() => result.current.stop());
    expect(recognition.stop).toHaveBeenCalled();
    expect(result.current.status).toBe("finishing");
    recognition.hear("Hello there.", " How are you?");
    recognition.end();
    expect(onFinal).toHaveBeenCalledWith("Hello there. How are you?");
    expect(result.current).toMatchObject({ status: "browser-fallback", liveText: "" });
  });

  it("hands over the text heard when the browser never ends after a stop", async () => {
    vi.useFakeTimers();
    const { result, onFinal } = await fallback();
    act(() => result.current.start());
    const recognition = FakeRecognition.last;
    recognition.hear("Hello there.");
    act(() => result.current.stop());
    act(() => void vi.advanceTimersByTime(2999));
    expect(result.current.status).toBe("finishing");
    act(() => void vi.advanceTimersByTime(1));
    expect(recognition.abort).toHaveBeenCalled();
    expect(onFinal).toHaveBeenCalledWith("Hello there.");
    expect(result.current).toMatchObject({ status: "browser-fallback", error: undefined });
    recognition.end();
    expect(onFinal).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("says the browser stopped hearing when it never ends and heard nothing", async () => {
    vi.useFakeTimers();
    const { result, onFinal } = await fallback();
    act(() => result.current.start());
    act(() => result.current.stop());
    act(() => void vi.advanceTimersByTime(3000));
    expect(onFinal).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({
      status: "browser-fallback",
      error: {
        code: "recognition-failed",
        message:
          "The browser's speech recognition stopped hearing. Close the browser and try again.",
      },
    });
    vi.useRealTimers();
  });

  it.each(["no-speech", "aborted"])(
    "hands over the text when the browser stops listening by itself (%s)",
    async (error) => {
      const { result, onFinal } = await fallback();
      act(() => result.current.start());
      FakeRecognition.last.hear("Hello.");
      FakeRecognition.last.fail(error);
      FakeRecognition.last.end();
      expect(onFinal).toHaveBeenCalledWith("Hello.");
      expect(result.current.error).toBeUndefined();
    },
  );

  it("reports a recognition the browser would not start", async () => {
    const { result } = await fallback();
    vi.stubGlobal(
      "webkitSpeechRecognition",
      class extends FakeRecognition {
        override start = vi.fn(() => {
          throw new DOMException("Already started.", "InvalidStateError");
        });
      },
    );
    act(() => result.current.start());
    expect(result.current).toMatchObject({
      status: "browser-fallback",
      error: {
        code: "recognition-failed",
        message: "The browser's speech recognition failed (InvalidStateError).",
      },
    });
  });

  it("drops a cancelled dictation without any text", async () => {
    const { result, onFinal } = await fallback();
    act(() => result.current.start());
    const recognition = FakeRecognition.last;
    recognition.hear("Hello");
    act(() => result.current.cancel());
    expect(recognition.abort).toHaveBeenCalled();
    recognition.hear("Hello there");
    recognition.end();
    expect(onFinal).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ status: "browser-fallback", liveText: "" });
  });

  it.each([
    ["not-allowed", "no-mic", "The microphone is not available."],
    ["audio-capture", "no-mic", "The microphone is not available."],
    [
      "service-not-allowed",
      "recognition-off",
      "The browser's speech recognition is turned off on this device.",
    ],
    ["network", "recognition-failed", "The browser's speech recognition failed (network)."],
  ])("reports %s and drops the dictation", async (error, code, message) => {
    const { result, onFinal } = await fallback();
    act(() => result.current.start());
    FakeRecognition.last.fail(error);
    FakeRecognition.last.end();
    expect(onFinal).not.toHaveBeenCalled();
    expect(result.current).toMatchObject({ status: "browser-fallback", error: { code, message } });
  });

  it("lets go of the browser's recognition when the dictating input goes away", async () => {
    const { result, unmount } = await fallback();
    act(() => result.current.start());
    unmount();
    expect(FakeRecognition.last.abort).toHaveBeenCalled();
  });

  it("takes the unprefixed API and the browser's language", async () => {
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    vi.stubGlobal("SpeechRecognition", FakeRecognition);
    vi.stubGlobal("navigator", { userAgent: "", maxTouchPoints: 0, language: "fr-FR" });
    document.documentElement.lang = "";
    const { result } = await fallback();
    act(() => result.current.start());
    expect(FakeRecognition.last.lang).toBe("fr-FR");
  });

  it("keeps the engine wherever it runs", async () => {
    const { result } = await fallback({ supported: true, cached: false, live: true });
    expect(result.current.status).toBe("not-downloaded");
  });

  it("says the engine cannot run where the browser has no speech recognition", async () => {
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    const { result } = await fallback();
    expect(result.current.status).toBe("unsupported");
  });

  it("stays off unless the page turns it on", async () => {
    const { result } = await ready();
    const other = renderHook(() => useOther());
    act(() => result.current.cancel());
    FakeWorker.last.reply({ type: "probe", supported: false, cached: false, live: true });
    expect(other.result.current.status).toBe("unsupported");
    act(() => other.result.current.start());
    expect(other.result.current.status).toBe("unsupported");
  });
});

describe("useSpeechToText for a wave", () => {
  async function waving(browserFallback = false) {
    const { useSpeechToText } = await load();
    const onFinal = vi.fn();
    const hook = renderHook(() => useSpeechToText({ onFinal, browserFallback, wave: true }));
    return { ...hook, onFinal };
  }

  it("follows how loud the reader speaks and lies flat in silence", async () => {
    vi.useFakeTimers();
    const { result, onFinal } = await waving();
    expect(result.current.level()).toBe(0);
    FakeWorker.last.reply({ type: "probe", supported: true, cached: true, live: true });
    await act(async () => result.current.start());
    FakeWorker.last.reply({ type: "ready" });
    await act(async () => {});

    act(() => FakeNode.last.speak(1));
    expect(result.current.level()).toBe(1);
    act(() => FakeNode.last.port.onmessage?.({ data: new Float32Array(128) }));
    expect(result.current.level()).toBe(0);

    // No live text on the GPU either: one pass, at the stop.
    act(() => void vi.advanceTimersByTime(3000));
    expect(FakeWorker.last.sent.map((m) => m.type)).toEqual(["probe", "load"]);
    act(() => FakeNode.last.speak(1));
    act(() => result.current.stop());
    expect(result.current.level()).toBe(0);
    const last = FakeWorker.last.sent.at(-1)!;
    FakeWorker.last.reply({ type: "text", id: last.id, text: "Hi.", words: [] });
    expect(onFinal).toHaveBeenCalledWith("Hi.");
    vi.useRealTimers();
  });

  it("hears the loudness beside the browser's speech recognition", async () => {
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    const { result } = await waving(true);
    FakeWorker.last.reply({ type: "probe", supported: false, cached: false, live: true });
    await act(async () => result.current.start());
    act(() => FakeNode.last.speak(1));
    expect(result.current.level()).toBe(1);

    act(() => result.current.stop());
    FakeRecognition.last.end();
    expect(track.stop).toHaveBeenCalled();
    expect(result.current.level()).toBe(0);
  });

  it("lets go of a meter that opened after the browser stopped listening", async () => {
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    const { result } = await waving(true);
    FakeWorker.last.reply({ type: "probe", supported: false, cached: false, live: true });
    act(() => result.current.start());
    act(() => result.current.cancel());
    await act(async () => {});
    expect(track.stop).toHaveBeenCalled();
  });

  it("keeps the browser's recognition without a microphone for the meter", async () => {
    vi.stubGlobal("webkitSpeechRecognition", FakeRecognition);
    const { result, onFinal } = await waving(true);
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (Macintosh)",
      maxTouchPoints: 0,
      mediaDevices: { getUserMedia: async () => Promise.reject(new Error("denied")) },
    });
    FakeWorker.last.reply({ type: "probe", supported: false, cached: false, live: true });
    await act(async () => result.current.start());
    FakeRecognition.last.hear("Hello.");
    FakeRecognition.last.end();
    expect(onFinal).toHaveBeenCalledWith("Hello.");
    expect(result.current.level()).toBe(0);
  });
});
