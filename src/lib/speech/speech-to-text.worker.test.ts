import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const transcribe = vi.fn();
const getModelFile = vi.fn();
const fromUrls = vi.fn();
vi.mock("parakeet.js", () => ({ getModelFile, fromUrls }));
const ort = { env: { wasm: {} as { wasmPaths?: unknown } } };
vi.mock("onnxruntime-web", () => ort);

const sent: { type: string; [key: string]: unknown }[] = [];
const scope: {
  postMessage: (data: never) => void;
  onmessage?: (event: { data: unknown }) => void;
} = {
  postMessage: (data) => sent.push(data),
};

// The keys the worker deleted from the store.
const deleted: string[] = [];

// IndexedDB as parakeet.js leaves it: a store of the files it cached, by key.
function fakeIndexedDB(keys: string[], fails = false) {
  return {
    open() {
      const request: Record<string, unknown> = {};
      queueMicrotask(() => {
        if (fails) return (request.onerror as () => void)();
        const store = {
          mode: "",
          // A store opened read-only refuses to delete, as IndexedDB does.
          delete: (key: string) => {
            if (store.mode !== "readwrite") throw new Error("ReadOnlyError");
            deleted.push(key);
          },
          count: (key: string) => {
            const count: Record<string, unknown> = {};
            queueMicrotask(() =>
              (count.onsuccess as (e: unknown) => void)({
                target: { result: keys.includes(key) ? 1 : 0 },
              }),
            );
            return count;
          },
        };
        request.result = {
          transaction: (_name: string, mode: string) => {
            store.mode = mode;
            return { objectStore: () => store };
          },
          createObjectStore() {},
          close() {},
        };
        (request.onupgradeneeded as () => void)?.call(null);
        (request.onsuccess as () => void)();
      });
      return request;
    },
  };
}

const browser = (features: string[]) => ({
  gpu: { requestAdapter: async () => ({ features: new Set(features) }) },
});

const REPO = "Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx";
const REVISION = "3552ddf1d5c5f00214004ef4ad6a273fad910c60";
const FILES = [
  ["fp16", "encoder-model.fp16.onnx"],
  ["int8", "decoder_joint-model.int8.onnx"],
  ["", "vocab.txt"],
];
const KEY = ([subfolder, file]: string[]) => `hf-${REPO}-${REVISION}-${subfolder}-${file}`;
const ALL = FILES.map(KEY);
const CPU = [["int8", "encoder-model.int8.onnx"], ...FILES.slice(1)].map(KEY);
const GPU_SIZE = 1236468174;
const CPU_SIZE = 667729022;

async function send(data: object) {
  scope.onmessage?.({ data });
  await vi.waitFor(() => expect(sent.length).toBeGreaterThan(0));
  await new Promise((resolve) => setTimeout(resolve));
  return sent.splice(0);
}

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal("self", scope);
  vi.stubGlobal("navigator", browser(["shader-f16"]));
  vi.stubGlobal("indexedDB", fakeIndexedDB(ALL));
  getModelFile.mockReset().mockImplementation(async (_repo, file) => `blob:${file}`);
  fromUrls.mockReset().mockResolvedValue({ transcribe });
  transcribe.mockReset();
  deleted.length = 0;
  await import("./speech-to-text.worker");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the speech-to-text worker", () => {
  it("finds the engine runnable and its model cached", async () => {
    expect(await send({ type: "probe" })).toEqual([
      { type: "probe", supported: true, cached: true, size: GPU_SIZE, live: true },
    ]);
  });

  it("removes the files of the model before Parakeet Ultra", async () => {
    await send({ type: "probe" });
    expect(deleted).toEqual(
      [
        "encoder-model.fp16.onnx",
        "encoder-model.int8.onnx",
        "decoder_joint-model.int8.onnx",
        "vocab.txt",
      ].map(
        (file) =>
          `hf-ysdede/parakeet-tdt-0.6b-v3-onnx-e5356bf6e24bdb7a269536b0e9e7869bc034b893--${file}`,
      ),
    );
  });

  it("leaves the cache alone where the engine cannot run", async () => {
    await send({ type: "probe", mobile: true });
    expect(deleted).toEqual([]);
  });

  it("finds a model that is not cached yet", async () => {
    vi.stubGlobal("indexedDB", fakeIndexedDB(ALL.slice(1)));
    expect(await send({ type: "probe" })).toEqual([
      { type: "probe", supported: true, cached: false, size: GPU_SIZE, live: true },
    ]);
    vi.stubGlobal("indexedDB", fakeIndexedDB(ALL, true));
    expect(await send({ type: "probe" })).toEqual([
      { type: "probe", supported: true, cached: false, size: GPU_SIZE, live: true },
    ]);
  });

  it("finds no engine on a phone or a tablet", async () => {
    expect(await send({ type: "probe", mobile: true })).toEqual([
      { type: "probe", supported: false, cached: false, size: GPU_SIZE, live: true },
    ]);
  });

  it.each([
    ["a GPU without 16-bit floats", browser([])],
    ["a browser without WebGPU", {}],
    ["a GPU it cannot get", { gpu: { requestAdapter: async () => null } }],
  ])("runs the engine on the CPU, without live text, on %s", async (_, agent) => {
    vi.stubGlobal("navigator", agent);
    expect(await send({ type: "probe" })).toEqual([
      { type: "probe", supported: true, cached: false, size: CPU_SIZE, live: false },
    ]);
    vi.stubGlobal("indexedDB", fakeIndexedDB(CPU));
    expect(await send({ type: "probe" })).toEqual([
      { type: "probe", supported: true, cached: true, size: CPU_SIZE, live: false },
    ]);
  });

  it("loads the int8 encoder on WASM for the CPU", async () => {
    vi.stubGlobal("navigator", browser([]));
    await send({ type: "probe" });
    getModelFile.mockImplementation(async (_repo, file, options) => {
      if (file === "encoder-model.int8.onnx") options.progress({ file, loaded: CPU_SIZE / 2 });
      return `blob:${file}`;
    });
    expect(await send({ type: "load" })).toEqual([
      { type: "progress", progress: 0.5 },
      { type: "ready" },
    ]);
    expect(getModelFile).toHaveBeenCalledWith(
      REPO,
      "encoder-model.int8.onnx",
      expect.objectContaining({ subfolder: "int8" }),
    );
    expect(fromUrls).toHaveBeenCalledWith(
      expect.objectContaining({ encoderUrl: "blob:encoder-model.int8.onnx", backend: "wasm" }),
    );
  });

  it("loads the pinned model, reports the download and warms it up", async () => {
    getModelFile.mockImplementation(async (_repo, file, options) => {
      if (file === "encoder-model.fp16.onnx") options.progress({ file, loaded: 618234087 });
      return `blob:${file}`;
    });
    const messages = await send({ type: "load" });

    for (const [subfolder, file] of FILES)
      expect(getModelFile).toHaveBeenCalledWith(REPO, file, {
        revision: REVISION,
        subfolder,
        progress: expect.any(Function),
      });
    expect(fromUrls).toHaveBeenCalledWith({
      encoderUrl: "blob:encoder-model.fp16.onnx",
      decoderUrl: "blob:decoder_joint-model.int8.onnx",
      tokenizerUrl: "blob:vocab.txt",
      backend: "webgpu-hybrid",
    });
    expect(messages).toEqual([{ type: "progress", progress: 0.5 }, { type: "ready" }]);
    expect(transcribe).toHaveBeenCalledWith(new Float32Array(16000), 16000);
  });

  it("runs the engine's WebAssembly from the app's own origin", async () => {
    await send({ type: "load" });
    expect(ort.env.wasm.wasmPaths).toEqual({
      wasm: expect.stringMatching(/ort-wasm-simd-threaded\.jsep\.wasm/),
    });
  });

  it("transcribes audio into text and timed words", async () => {
    await send({ type: "load" });
    transcribe.mockResolvedValue({
      utterance_text: "Hello world.",
      words: [{ text: "Hello", start_time: 0.1, end_time: 0.4 }],
    });
    const audio = new Float32Array(16000);
    expect(await send({ type: "transcribe", id: 3, audio })).toEqual([
      {
        type: "text",
        id: 3,
        text: "Hello world.",
        words: [{ text: "Hello", start: 0.1, end: 0.4 }],
      },
    ]);
    expect(transcribe).toHaveBeenLastCalledWith(audio, 16000, { returnTimestamps: true });
  });

  it("reports what failed", async () => {
    fromUrls.mockRejectedValue(new Error("No GPU memory."));
    expect(await send({ type: "load" })).toEqual([{ type: "error", message: "No GPU memory." }]);
    getModelFile.mockRejectedValue("lost");
    expect(await send({ type: "load" })).toEqual([{ type: "error", message: "lost" }]);
  });
});
