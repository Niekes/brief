import { useEffect, useRef, useState, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Download, Mic, Square } from "lucide-react";
import { Toaster, toast } from "@yusufceng1z/ding-react";
import { AppButton } from "@/components/app-button";
import { AppDialog } from "@/components/app-dialog";
import { AppFloatingButton } from "@/components/app-floating-button";
import { NO_MIC, useSpeechToText, type SpeechToTextStatus } from "@/lib/speech/use-speech-to-text";
import { deliver, targetNow, type Target } from "./deliver";
import { follow } from "./wave";

// The wave's curves: the theme's gold, dark gold and slate, so dark mode follows.
const WAVE_COLOURS =
  "[--wave-1:var(--primary)] [--wave-2:var(--chart-4)] [--wave-3:var(--chart-2)]";

function Wave({ level }: { level: () => number }) {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => follow(strip.current!, level), [level]);
  // A fixed width, so the canvas is drawn at its final size while the pill still widens.
  return <div ref={strip} aria-hidden className={`h-10 w-52 shrink-0 ${WAVE_COLOURS}`} />;
}

// Drawn only: inside a button it is hidden from screen readers, so the button's name says the share.
function Progress({ value }: { value: number }) {
  return (
    <div aria-hidden className="h-1.5 w-52 overflow-hidden rounded-full bg-muted">
      <div className="h-full bg-primary" style={{ width: `${value * 100}%` }} />
    </div>
  );
}

const gigabytes = (bytes: number, language: string) =>
  new Intl.NumberFormat(language, {
    style: "unit",
    unit: "gigabyte",
    maximumFractionDigits: 1,
  }).format(bytes / 1e9);

type Speech = ReturnType<typeof useSpeechToText>;

// Where recognition cannot run on the device, or before that is known, there is no button.
const HIDDEN = new Set<SpeechToTextStatus>(["checking", "unsupported", "browser-fallback"]);
// The pill shows, but waits: for the download, the model or the last words.
const WAITING = new Set<SpeechToTextStatus>(["downloading", "loading", "finishing"]);

function useLabel({ status, progress }: Speech) {
  const { t, i18n } = useTranslation();
  switch (status) {
    case "recording":
      return t("dictationStop");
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
  if (status === "downloading") return t("dictationDownloading");
  return WAITING.has(status) ? label : "";
}

function PillContent({ speech, expanded }: { speech: Speech; expanded: boolean }) {
  if (speech.status === "downloading") return <Progress value={speech.progress} />;
  if (!expanded) return <Mic />;
  // The stop square only while a click stops something.
  return (
    <>
      <Wave level={speech.level} />
      {speech.status === "recording" && <Square />}
    </>
  );
}

function DownloadDialog({
  open,
  onOpenChange,
  bytes,
  onDownload,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bytes: number;
  onDownload: () => void;
}) {
  const { t, i18n } = useTranslation();
  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={<Download />}
      title={t("dictationDownloadTitle")}
      description={t("dictationDownloadDescription", { size: gigabytes(bytes, i18n.language) })}
      actions={
        <>
          <AppButton variant="secondary" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </AppButton>
          <AppButton onClick={onDownload}>{t("download")}</AppButton>
        </>
      }
    >
      {null}
    </AppDialog>
  );
}

// Errors become toasts, Esc drops a running Dictation, and one asked for before the download
// starts by itself once the model is ready.
function useDictationEffects(speech: Speech, startWhenReadyRef: RefObject<boolean>) {
  const { t } = useTranslation();
  const { status, error } = speech;
  // The engine's messages are English: the ones the writer can act on get their own title.
  useEffect(() => {
    if (!error) return;
    if (error === NO_MIC) return void toast.error(t("dictationNoMic"));
    // An error while a download was asked for is the download's; the writer may ask again.
    const downloading = startWhenReadyRef.current;
    startWhenReadyRef.current = false;
    toast.error(t(downloading ? "dictationDownloadFailed" : "dictationFailed"), {
      description: error,
    });
  }, [error, t, startWhenReadyRef]);
  useEffect(() => {
    if (status !== "ready" || !startWhenReadyRef.current) return;
    startWhenReadyRef.current = false;
    speech.start();
  });
  useEffect(() => {
    if (status !== "recording") return;
    const drop = (e: KeyboardEvent) => e.key === "Escape" && speech.cancel();
    addEventListener("keydown", drop);
    return () => removeEventListener("keydown", drop);
  });
}

/**
 * The Dictation button, floating at the bottom centre; while a Dictation runs, the Dictation pill.
 * Recognition runs on the device only (docs/adr/0007), so where it cannot run there is no button.
 */
export function DictationButton() {
  const { t } = useTranslation();
  // shortcut: only a Field holding the cursor at the click is a Target; Tab moves the cursor out
  // of it before the button is reached, so keyboard Dictation goes to the clipboard.
  const target = useRef<Target | null>(null);
  const [asking, setAsking] = useState(false);
  const startWhenReady = useRef(false);
  const speech = useSpeechToText({
    wave: true,
    onFinal: (text) => void deliver(target.current, text, t),
  });
  const { status } = speech;
  useDictationEffects(speech, startWhenReady);
  const label = useLabel(speech);
  const announcement = useAnnouncement(speech, label);
  if (HIDDEN.has(status)) return null;

  const click = () => {
    if (status === "recording") return speech.stop();
    target.current = targetNow();
    if (status === "not-downloaded") return setAsking(true);
    speech.start();
  };
  const download = () => {
    setAsking(false);
    startWhenReady.current = true;
    speech.download();
  };
  const waiting = WAITING.has(status);
  const expanded = waiting || status === "recording";

  return (
    <>
      <AppFloatingButton label={label} expanded={expanded} waiting={waiting} onClick={click}>
        <PillContent speech={speech} expanded={expanded} />
      </AppFloatingButton>
      <output className="sr-only">{announcement}</output>
      <DownloadDialog
        open={asking}
        onOpenChange={setAsking}
        bytes={speech.downloadSize}
        onDownload={download}
      />
      <Toaster
        position="top-center"
        labels={{ region: t("notifications"), dismiss: t("dismiss") }}
      />
    </>
  );
}
