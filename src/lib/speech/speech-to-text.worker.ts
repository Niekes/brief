import type { ParakeetModel } from "parakeet.js";
// The engine's WebAssembly from brief's own origin, not jsDelivr, which parakeet.js falls back to
// (docs/adr/0007); the default onnxruntime-web build fetches only this file.
import ortWasm from "onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url";

// Parakeet Ultra (CC-BY-4.0, moondream, from NVIDIA's Parakeet TDT 0.6B v3) in ONNX, pinned to
// one revision of the repository.
const REPO = "Olicorne/parakeet-tdt-0.6b-v3-ultra-onnx";
const REVISION = "3552ddf1d5c5f00214004ef4ad6a273fad910c60";
// What parakeet.js runs on a GPU with 16-bit floats, and else on the CPU (aicn ADR-0008): the encoder,
// the decoder and the vocabulary, as [subfolder, file, size in bytes at that revision].
const DECODER = [
  ["int8", "decoder_joint-model.int8.onnx", 18203490],
  ["", "vocab.txt", 93939],
] as const;
const SETUPS = {
  gpu: {
    backend: "webgpu-hybrid",
    files: [["fp16", "encoder-model.fp16.onnx", 1218170745], ...DECODER],
  },
  cpu: { backend: "wasm", files: [["int8", "encoder-model.int8.onnx", 649431593], ...DECODER] },
} as const;
const total = (files: readonly (readonly [string, string, number])[]) =>
  files.reduce((sum, [, , size]) => sum + size, 0);
// The key of a file in parakeet.js 1.4.4's cache.
const cacheKey = (repo: string, revision: string, subfolder: string, file: string) =>
  `hf-${repo}-${revision}-${subfolder}-${file}`;
// The cached files of the model before (v3), which nothing loads any more.
// shortcut: deletes them on every probe, also for another page of the same origin still on v3
// (it then asks to download again); remove with the next change of model (aicn ADR-0010).
const V3 = [
  "ysdede/parakeet-tdt-0.6b-v3-onnx",
  "e5356bf6e24bdb7a269536b0e9e7869bc034b893",
] as const;
const RETIRED = [
  "encoder-model.fp16.onnx",
  "encoder-model.int8.onnx",
  "decoder_joint-model.int8.onnx",
  "vocab.txt",
].map((file) => cacheKey(...V3, "", file));

// The worker scope, as far as this file uses it; the DOM lib types lack it.
declare const self: {
  postMessage(message: unknown): void;
  onmessage: (event: MessageEvent) => void;
};

let model: ParakeetModel | undefined;
// One message at a time: a session of the model runs one transcription at once.
let queue = Promise.resolve();

let setup: (typeof SETUPS)[keyof typeof SETUPS] = SETUPS.gpu;

// A desktop browser: its GPU if it computes in 16-bit floats, else its CPU. A phone or a tablet
// lacks the memory for the model, which the page tells, as a worker cannot see an iPad.
async function engine(mobile: boolean) {
  if (mobile) return undefined;
  const adapter = await navigator.gpu?.requestAdapter();
  return adapter?.features.has("shader-f16") ? SETUPS.gpu : SETUPS.cpu;
}

// The store of parakeet.js's IndexedDB cache.
// shortcut: reads the private cache layout of parakeet.js 1.4.4, see cached().
function withStore(
  mode: IDBTransactionMode,
  apply: (store: IDBObjectStore) => void,
  failed = () => {},
) {
  const request = indexedDB.open("parakeet-cache-db", 1);
  // The store parakeet.js creates itself: a database opened first without it would lack it.
  request.onupgradeneeded = () => request.result.createObjectStore("file-store");
  request.onerror = failed;
  request.onsuccess = () => {
    apply(request.result.transaction("file-store", mode).objectStore("file-store"));
    // Closes once the transaction ends, so a newer parakeet.js can upgrade the database.
    request.result.close();
  };
}

// Whether parakeet.js holds every file in its IndexedDB cache already.
// shortcut: only checks that a blob is there per file, as parakeet.js 1.4.4 uses any cached
// blob; a parakeet.js that validates its cache and downloads again could load ~1.2 GB
// unconfirmed (aicn ADR-0003, docs/adr/0007): match its check before upgrading.
function cached() {
  return new Promise<boolean>((resolve) => {
    withStore(
      "readonly",
      (store) => {
        const keys = setup.files.map(([subfolder, file]) =>
          cacheKey(REPO, REVISION, subfolder, file),
        );
        let found = 0;
        for (const key of keys) {
          store.count(key).onsuccess = (event) => {
            found += (event.target as IDBRequest<number>).result;
            if (key === keys.at(-1)) resolve(found === keys.length);
          };
        }
      },
      () => resolve(false),
    );
  });
}

// Frees the space of the model before, for a reader who confirmed it once.
function retire() {
  withStore("readwrite", (store) => RETIRED.forEach((key) => store.delete(key)));
}

async function load() {
  const [{ getModelFile, fromUrls }, ort] = await Promise.all([
    import("parakeet.js"),
    import("onnxruntime-web"),
  ]);
  ort.env.wasm.wasmPaths = { wasm: ortWasm };
  const loaded: Record<string, number> = {};
  const progress = ({ file, loaded: bytes }: { file: string; loaded: number }) => {
    loaded[file] = bytes;
    const done = Object.values(loaded).reduce((sum, size) => sum + size, 0);
    self.postMessage({ type: "progress", progress: Math.min(1, done / total(setup.files)) });
  };
  // One file after another, as fromHub takes one folder and the repository keeps each in its own.
  const urls: string[] = [];
  for (const [subfolder, file] of setup.files)
    urls.push(await getModelFile(REPO, file, { revision: REVISION, subfolder, progress }));
  const [encoderUrl, decoderUrl, tokenizerUrl] = urls as [string, string, string];
  model = await fromUrls({ encoderUrl, decoderUrl, tokenizerUrl, backend: setup.backend });
  // The first pass compiles the shaders: it runs now, not on the first word.
  await model.transcribe(new Float32Array(16000), 16000);
  self.postMessage({ type: "ready" });
}

async function transcribe(id: number, audio: Float32Array) {
  const result = await model!.transcribe(audio, 16000, { returnTimestamps: true });
  const words = result.words.map((word) => ({
    text: word.text,
    start: word.start_time,
    end: word.end_time,
  }));
  self.postMessage({ type: "text", id, text: result.utterance_text, words });
}

async function handle(data: { type: string; id: number; audio: Float32Array; mobile: boolean }) {
  if (data.type === "probe") {
    const found = await engine(data.mobile);
    if (found) {
      setup = found;
      retire();
    }
    self.postMessage({
      type: "probe",
      supported: !!found,
      cached: !!found && (await cached()),
      size: total(setup.files),
      // A pass on the CPU takes seconds: the text comes once, at the end (aicn ADR-0008).
      live: setup === SETUPS.gpu,
    });
  } else if (data.type === "load") {
    await load();
  } else {
    await transcribe(data.id, data.audio);
  }
}

self.onmessage = ({ data }) => {
  queue = queue
    .then(() => handle(data))
    .catch((error: unknown) => {
      self.postMessage({
        type: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    });
};
