import { useEffect, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import { Download, Mic, Square } from "lucide-react";
import { toast } from "@yusufceng1z/ding-react";
import { AppButton } from "@/components/app-button";
import { AppDialog } from "@/components/app-dialog";
import { AppFloatingButton } from "@/components/app-floating-button";
import { SpeechWave } from "@/lib/speech/speech-wave";
import { useSpeechToText, type SpeechToTextStatus } from "@/lib/speech/use-speech-to-text";
import { deliver, targetNow, type Target } from "./deliver";

// The wave's curves: the theme's gold, dark gold and slate, so dark mode follows.
const WAVE_COLOURS =
  "[--wave-1:var(--primary)] [--wave-2:var(--chart-4)] [--wave-3:var(--chart-2)]";

// Drawn only: inside a button it is hidden from screen readers, so the button's name says the share.
function Progress({ value }: { value: number }) {
  return (
    <div aria-hidden className="h-1.5 w-52 overflow-hidden rounded-full bg-muted">
      <div className="h-full bg-primary" style={{ width: `${value * 100}%` }} />
    </div>
  );
}

// The newest words win the line: it is cut at its start. The placeholder until the first words.
function Words({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <p
      className={cn(
        "w-full truncate text-center text-sm [direction:rtl]",
        !text && "text-muted-foreground",
      )}
    >
      <bdi>{text || t("dictationHeard")}</bdi>
    </p>
  );
}

const gigabytes = (bytes: number, language: string) =>
  new Intl.NumberFormat(language, {
    style: "unit",
    unit: "gigabyte",
    maximumFractionDigits: 1,
  }).format(bytes / 1e9);

type Speech = ReturnType<typeof useSpeechToText>;

// Where no recognition can run, or before that is known, there is no button.
const HIDDEN = new Set<SpeechToTextStatus>(["checking", "unsupported"]);

// The writer agreed once that the browser's recognition may send their speech off the device.
const BROWSER_KEY = "dictation-browser";
function browserAllowed() {
  try {
    return localStorage.getItem(BROWSER_KEY) === "yes";
  } catch {
    return false;
  }
}
function allowBrowser() {
  try {
    localStorage.setItem(BROWSER_KEY, "yes");
  } catch {
    // Not remembered; the writer is asked again after a reload.
  }
}
// The pill shows, but waits: for the download, the model or the last words.
const WAITING = new Set<SpeechToTextStatus>(["downloading", "loading", "finishing"]);
// A Dictation runs: a click or Esc ends it.
const RUNNING = new Set<SpeechToTextStatus>(["opening", "recording"]);

function useLabel({ status, progress }: Speech) {
  const { t, i18n } = useTranslation();
  switch (status) {
    case "recording":
      return t("dictationStop");
    case "opening":
      return t("dictationOpening");
    case "finishing":
      return t("dictationFinishing");
    case "downloading": {
      const share = new Intl.NumberFormat(i18n.language, { style: "percent" }).format(progress);
      return `${t("dictationDownloading")} ${share}`;
    }
    case "loading":
      return t("dictationLoading");
    default:
      return t("dictate");
  }
}

// What screen readers are told: once per step, not at every percent of the download.
function useAnnouncement({ status }: Speech, label: string) {
  const { t } = useTranslation();
  if (status === "recording") return t("dictationListening");
  if (status === "opening") return label;
  if (status === "downloading") return t("dictationDownloading");
  return WAITING.has(status) ? label : "";
}

function PillContent({
  speech,
  expanded,
  words,
  label,
}: {
  speech: Speech;
  expanded: boolean;
  words: boolean;
  label: string;
}) {
  if (speech.status === "downloading") return <Progress value={speech.progress} />;
  if (!expanded) return <Mic />;
  // Chrome asks at the address bar, far from the pill: the pill says what it waits for.
  if (speech.status === "opening") return <span className="text-sm">{label}</span>;
  // The stop square only while a click stops something.
  return (
    <>
      {words && <Words text={speech.liveText} />}
      {/* The wave keeps the pill's centre; the stop circle floats at its right. */}
      <div className="relative flex w-full items-center justify-center">
        {/* A fixed width, so the canvas is drawn at its final size while the pill still widens. */}
        <SpeechWave level={speech.level} className={`h-10 w-52 shrink-0 ${WAVE_COLOURS}`} />
        {speech.status === "recording" && (
          <span
            data-slot="stop"
            className="absolute right-0 flex size-8 items-center justify-center rounded-full"
          >
            <Square />
          </span>
        )}
      </div>
    </>
  );
}

// Asks before the first Dictation: the model download, or the browser's recognition off the device.
function AskDialog({
  open,
  onOpenChange,
  speech,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  speech: Speech;
  onConfirm: () => void;
}) {
  const { t, i18n } = useTranslation();
  const browser = speech.status === "browser-fallback";
  const size = gigabytes(speech.downloadSize, i18n.language);
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={browser ? <Mic /> : <Download />}
      title={t(browser ? "dictationBrowserTitle" : "dictationDownloadTitle")}
      description={
        browser ? t("dictationBrowserDescription") : t("dictationDownloadDescription", { size })
      }
      actions={
        <>
          <AppButton variant="secondary" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </AppButton>
          <AppButton onClick={onConfirm}>{t(browser ? "dictate" : "download")}</AppButton>
        </>
      }
    >
      {null}
    </AppDialog>
  );
}

// Errors become toasts, Esc drops a running Dictation, and a download that ends says so.
function useDictationEffects(speech: Speech, downloadingRef: RefObject<boolean>) {
  const { t } = useTranslation();
  const { status, error } = speech;
  // The engine's messages are English: the ones the writer can act on get their own title.
  useEffect(() => {
    if (!error) return;
    if (error.code === "no-mic") return void toast.error(t("dictationNoMic"));
    // An error while a download was asked for is the download's; the writer may ask again.
    const downloading = downloadingRef.current;
    downloadingRef.current = false;
    toast.error(t(downloading ? "dictationDownloadFailed" : "dictationFailed"), {
      description: error.message,
    });
  }, [error, t, downloadingRef]);
  // The writer starts the first Dictation when ready to speak, not when the download ends.
  useEffect(() => {
    if (status !== "ready" || !downloadingRef.current) return;
    downloadingRef.current = false;
    toast.success(t("dictationModelReady"), { description: t("dictationModelReadyDescription") });
  }, [status, t, downloadingRef]);
  useEffect(() => {
    if (!RUNNING.has(status)) return;
    const drop = (e: KeyboardEvent) => e.key === "Escape" && speech.cancel();
    addEventListener("keydown", drop);
    return () => removeEventListener("keydown", drop);
  });
}

// Where passes are quick enough, the words heard so far show above the wave.
const showsWords = ({ live, status }: Speech) =>
  live && (status === "recording" || status === "finishing");

type DictationButtonProps = {
  hidden?: boolean;
  previewing?: boolean;
  onAvailable?: (available: boolean) => void;
};
// A Dictation that is not listening yet: the model loads, or the browser opens the microphone.
const STARTING = new Set<SpeechToTextStatus>(["loading", "opening"]);

// Tells whether Dictation can run here, and whether the button shows.
function useHidden(speech: Speech, { hidden, previewing, onAvailable }: DictationButtonProps) {
  const { status } = speech;
  const available = !HIDDEN.has(status);
  useEffect(() => onAvailable?.(available), [available, onAvailable]);
  // Hidden, a running Dictation ends and keeps its words; one not listening yet is dropped.
  useEffect(() => {
    if (hidden && status === "recording") speech.stop();
    if (hidden && STARTING.has(status)) speech.cancel();
  });
  // Over the Preview only a running or waiting pill shows, so the writer can still end it.
  const idle = !WAITING.has(status) && !RUNNING.has(status);
  return hidden || !available || (previewing && idle);
}

/**
 * The Dictation button, floating at the bottom centre; while a Dictation runs, the Dictation pill.
 * Recognition runs on the device; where it cannot, the browser's own does, once the writer agreed
 * that their speech leaves the device (docs/adr/0007). With neither there is no button, and
 * `onAvailable` hears so. Hidden, it ends a running Dictation and keeps its words; over the
 * Preview it shows only while a Dictation runs or waits.
 */
export function DictationButton(props: DictationButtonProps) {
  const { t } = useTranslation();
  // shortcut: only a Field holding the cursor at the click is a Target; Tab moves the cursor out
  // of it before the button is reached, so keyboard Dictation goes to the clipboard.
  const target = useRef<Target | null>(null);
  const [asking, setAsking] = useState(false);
  const downloading = useRef(false);
  // No `wave`: it would turn off the live text, and the level follows the voice without it.
  const speech = useSpeechToText({
    onFinal: (text) => void deliver(target.current, text, t),
    browserFallback: true,
  });
  const { status } = speech;
  useDictationEffects(speech, downloading);
  const label = useLabel(speech);
  const announcement = useAnnouncement(speech, label);
  const hidden = useHidden(speech, props);
  if (hidden) return null;

  const click = () => {
    if (status === "recording") return speech.stop();
    if (status === "opening") return speech.cancel();
    target.current = targetNow();
    if (status === "not-downloaded") return setAsking(true);
    if (status === "browser-fallback" && !browserAllowed()) return setAsking(true);
    speech.start();
  };
  const confirm = () => {
    setAsking(false);
    if (status === "browser-fallback") {
      allowBrowser();
      return speech.start();
    }
    downloading.current = true;
    speech.download();
  };
  const waiting = WAITING.has(status);
  const expanded = waiting || RUNNING.has(status);
  const words = showsWords(speech);

  return (
    <>
      <AppFloatingButton
        label={label}
        expanded={expanded}
        wide={words}
        waiting={waiting}
        onClick={click}
      >
        <PillContent speech={speech} expanded={expanded} words={words} label={label} />
      </AppFloatingButton>
      <output className="sr-only">{announcement}</output>
      <AskDialog open={asking} onOpenChange={setAsking} speech={speech} onConfirm={confirm} />
    </>
  );
}
