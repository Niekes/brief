import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "vitest/browser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  SpeechToTextError,
  SpeechToTextStatus,
  UseSpeechToTextOptions,
} from "@/lib/speech/use-speech-to-text";
import { AppToaster } from "@/components/app-toaster";
import { DictationButton } from "./DictationButton";

// The speech engine, stubbed: each test sets its status and speaks through onFinal.
const speech = {
  status: "ready" as SpeechToTextStatus,
  progress: 0,
  error: undefined as SpeechToTextError | undefined,
  liveText: "",
  live: false,
  onFinal: (_text: string) => {},
  start: vi.fn(),
  stop: vi.fn(),
  cancel: vi.fn(),
  download: vi.fn(),
};
vi.mock("@/lib/speech/use-speech-to-text", () => ({
  useSpeechToText: ({ onFinal }: UseSpeechToTextOptions) => {
    speech.onFinal = onFinal;
    return { ...speech, downloadSize: 649431593, level: () => 0 };
  },
}));

// A Field as the Editor draws it.
function Field({ text = "" }: { text?: string }) {
  return (
    <div aria-label="Body" contentEditable="plaintext-only">
      {text}
    </div>
  );
}

// Ding also repeats a toast in its live regions: look in the toasts themselves.
const toastShows = (text: string) =>
  waitFor(() => expect(document.querySelector(".tst-viewport")).toHaveTextContent(text));

const field = () => screen.getByLabelText("Body");

// Puts the cursor into the Field after its first `offset` characters.
function placeCursor(offset: number) {
  field().focus();
  getSelection()!.collapse(field().firstChild ?? field(), offset);
}

beforeEach(() => {
  speech.status = "ready";
  speech.error = undefined;
  speech.liveText = "";
  speech.live = false;
  vi.clearAllMocks();
});

describe("DictationButton", () => {
  it("writes the words at the cursor of the Field the writer is in, with a space before", async () => {
    render(
      <>
        <Field text="Dear Sir" />
        <>
          <DictationButton />
          <AppToaster />
        </>
      </>,
    );
    placeCursor(4);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    expect(speech.start).toHaveBeenCalledOnce();

    speech.onFinal("hello");
    expect(field().textContent).toBe("Dear hello Sir");
  });

  it("replaces the selected words and adds no space after a space", async () => {
    render(
      <>
        <Field text="Dear Sir" />
        <>
          <DictationButton />
          <AppToaster />
        </>
      </>,
    );
    field().focus();
    getSelection()!.setBaseAndExtent(field().firstChild!, 5, field().firstChild!, 8);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));

    speech.onFinal("Madam");
    expect(field().textContent).toBe("Dear Madam");
  });

  it("can be undone like typing", async () => {
    render(
      <>
        <Field text="Dear" />
        <>
          <DictationButton />
          <AppToaster />
        </>
      </>,
    );
    placeCursor(4);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    speech.onFinal("Sir");
    expect(field().textContent).toBe("Dear Sir");

    document.execCommand("undo");
    expect(field().textContent).toBe("Dear");
  });

  it("puts the words on the clipboard when no Field has the cursor", async () => {
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(
      <>
        <Field text="Dear" />
        <>
          <DictationButton />
          <AppToaster />
        </>
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    speech.onFinal("hello");

    expect(writeText).toHaveBeenCalledWith("hello");
    await toastShows("Copied to the clipboard");
    expect(field().textContent).toBe("Dear");
  });

  it("puts the words on the clipboard when their Field is gone", async () => {
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const { rerender } = render(
      <>
        <Field text="Dear" />
        <>
          <DictationButton />
          <AppToaster />
        </>
      </>,
    );
    placeCursor(4);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    rerender(
      <>
        {null}
        <>
          <DictationButton />
          <AppToaster />
        </>
      </>,
    );
    speech.onFinal("hello");

    expect(writeText).toHaveBeenCalledWith("hello");
  });

  it("writes into the Field drawn anew after a trip to the Preview", async () => {
    const { rerender } = render(
      <>
        <Field key="before" text="Dear" />
        <>
          <DictationButton />
          <AppToaster />
        </>
      </>,
    );
    placeCursor(2);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    rerender(
      <>
        <Field key="after" text="Dear" />
        <>
          <DictationButton />
          <AppToaster />
        </>
      </>,
    );

    speech.onFinal("Sir");
    expect(field().textContent).toBe("Dear Sir");
  });

  it("offers a Copy button when the browser refuses the clipboard", async () => {
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockRejectedValueOnce(new DOMException("Document is not focused.", "NotAllowedError"))
      .mockResolvedValue();
    render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    speech.onFinal("hello");

    await userEvent.click(await screen.findByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenLastCalledWith("hello");
    await toastShows("Copied to the clipboard");
  });

  it("says so when nothing was heard", async () => {
    render(
      <>
        <Field text="Dear" />
        <>
          <DictationButton />
          <AppToaster />
        </>
      </>,
    );
    placeCursor(4);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    speech.onFinal("  ");

    await toastShows("Nothing was heard");
    expect(field().textContent).toBe("Dear");
  });

  it("stops on a click on the Dictation pill, and drops the words on Esc", async () => {
    speech.status = "recording";
    render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    expect(screen.getByText(/^Listening\./)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Stop dictation" }));
    expect(speech.stop).toHaveBeenCalledOnce();

    await userEvent.keyboard("{Escape}");
    expect(speech.cancel).toHaveBeenCalledOnce();
  });

  it("hides when asked, ending a running Dictation but keeping its words", async () => {
    speech.status = "recording";
    const { rerender } = render(<DictationButton />);
    rerender(<DictationButton hidden />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(speech.stop).toHaveBeenCalledOnce();
    expect(speech.cancel).not.toHaveBeenCalled();
  });

  it.each<SpeechToTextStatus>(["opening", "loading"])(
    "drops a Dictation not listening yet when hidden (%s)",
    (status) => {
      speech.status = status;
      const { rerender } = render(<DictationButton />);
      rerender(<DictationButton hidden />);
      expect(speech.cancel).toHaveBeenCalledOnce();
      expect(speech.stop).not.toHaveBeenCalled();
    },
  );

  it("shows over the Preview only while a Dictation runs, and lets it go on", () => {
    const { rerender } = render(<DictationButton previewing />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    speech.status = "recording";
    rerender(<DictationButton previewing />);
    expect(screen.getByRole("button", { name: "Stop dictation" })).toBeInTheDocument();
    expect(speech.stop).not.toHaveBeenCalled();
  });

  it("says whether Dictation can run on the device", () => {
    const onAvailable = vi.fn();
    speech.status = "unsupported";
    const { rerender } = render(<DictationButton onAvailable={onAvailable} />);
    expect(onAvailable).toHaveBeenLastCalledWith(false);
    speech.status = "ready";
    rerender(<DictationButton onAvailable={onAvailable} />);
    expect(onAvailable).toHaveBeenLastCalledWith(true);
  });

  it("fills the stop square's circle with the Dictation button's gold on hover and focus", async () => {
    speech.status = "recording";
    render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    const pill = screen.getByRole("button", { name: "Stop dictation" });
    const circle = pill.querySelector("svg")!.parentElement!;
    const fill = () => getComputedStyle(circle).backgroundColor;
    // The theme's gold, as the browser resolves it.
    const probe = document.createElement("div");
    probe.style.backgroundColor = "var(--primary)";
    document.body.append(probe);
    const gold = getComputedStyle(probe).backgroundColor;
    expect(fill()).toBe("rgba(0, 0, 0, 0)");

    await userEvent.hover(pill);
    expect(fill()).toBe(gold);

    await userEvent.unhover(pill);
    expect(fill()).toBe("rgba(0, 0, 0, 0)");
    await userEvent.keyboard("{Tab}");
    expect(fill()).toBe(gold);
    probe.remove();
  });

  it.each([false, true])("centres the wave on the pill, live words %s", (live) => {
    speech.status = "recording";
    speech.live = live;
    render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    const pill = screen.getByRole("button", { name: "Stop dictation" });
    const centre = (el: Element) => {
      const { x, width } = el.getBoundingClientRect();
      return x + width / 2;
    };
    expect(centre(pill.querySelector("canvas")!)).toBeCloseTo(centre(pill), 0);
  });

  it("asks to allow the microphone while the browser opens it, and drops the Dictation on a click", async () => {
    speech.status = "opening";
    render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    const pill = screen.getByRole("button", { name: "Allow the microphone to dictate" });
    expect(pill).toHaveTextContent("Allow the microphone to dictate");
    expect(pill.querySelector("canvas")).toBeNull();

    await userEvent.click(pill);
    expect(speech.cancel).toHaveBeenCalledOnce();
    await userEvent.keyboard("{Escape}");
    expect(speech.cancel).toHaveBeenCalledTimes(2);
  });

  it("waits while the last words are written down", async () => {
    speech.status = "finishing";
    render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    const pill = screen.getByRole("button", { name: "Writing it down…" });
    expect(pill).toHaveAttribute("aria-disabled", "true");

    // The browser driver will not click what says it is disabled: the page's own click does.
    pill.click();
    expect(speech.start).not.toHaveBeenCalled();
    expect(speech.stop).not.toHaveBeenCalled();
  });

  it("asks before the download, shows its progress, then says it is ready", async () => {
    speech.status = "not-downloaded";
    const { rerender } = render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("0.6 GB, once, from Hugging Face");

    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(speech.download).toHaveBeenCalledOnce();
    expect(speech.start).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    speech.status = "downloading";
    speech.progress = 0.25;
    rerender(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    expect(
      screen.getByRole("button", { name: "Downloading speech recognition… 25%" }),
    ).toHaveAttribute("aria-disabled", "true");

    speech.status = "loading";
    rerender(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    expect(screen.getByRole("button", { name: "Loading speech recognition…" })).toBeVisible();

    speech.status = "ready";
    rerender(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    await toastShows("Dictation is ready");
    expect(speech.start).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Dictate" })).toBeVisible();
  });

  it("shows the words heard so far where the device is fast enough", () => {
    speech.status = "recording";
    speech.live = true;
    const { rerender } = render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    expect(screen.getByText("Listening…")).toBeVisible();

    speech.liveText = "Dear Madam";
    rerender(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    expect(screen.getByText("Dear Madam")).toBeVisible();
    expect(screen.queryByText("Listening…")).not.toBeInTheDocument();

    // They stay while the last words are written down.
    speech.status = "finishing";
    rerender(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    expect(screen.getByText("Dear Madam")).toBeVisible();
  });

  it("shows no words while recording where the device is too slow for them", () => {
    speech.status = "recording";
    render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    expect(screen.queryByText("Listening…")).not.toBeInTheDocument();
  });

  it("downloads nothing when the writer cancels", async () => {
    speech.status = "not-downloaded";
    render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(speech.download).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("tells what went wrong", async () => {
    speech.error = { code: "engine-failed", message: "No GPU memory." };
    render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    await toastShows("Dictation failedNo GPU memory.");
  });

  it("says in the Interface language when the microphone is refused", async () => {
    speech.error = { code: "no-mic", message: "The microphone is not available." };
    render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    await toastShows("The microphone is not available");
  });

  it("tells when the download failed", async () => {
    speech.status = "not-downloaded";
    const { rerender } = render(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    await userEvent.click(screen.getByRole("button", { name: "Download" }));

    speech.error = { code: "engine-failed", message: "Failed to fetch" };
    rerender(
      <>
        <DictationButton />
        <AppToaster />
      </>,
    );
    await toastShows("The download of speech recognition failed");
  });

  it("asks once before the browser's recognition hears the writer", async () => {
    localStorage.removeItem("dictation-browser");
    speech.status = "browser-fallback";
    const { rerender } = render(<DictationButton />);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Google in Chrome, Apple in Safari");
    expect(speech.start).not.toHaveBeenCalled();

    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Dictate" }),
    );
    expect(speech.start).toHaveBeenCalledOnce();

    rerender(<DictationButton />);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    expect(speech.start).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks every time where the browser blocks site data", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    speech.status = "browser-fallback";
    render(<DictationButton />);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(speech.start).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it.each(["checking", "unsupported"] as const)(
    "shows no Dictation button while the engine is %s",
    (status) => {
      speech.status = status;
      render(
        <>
          <DictationButton />
          <AppToaster />
        </>,
      );
      expect(screen.queryByRole("button", { name: "Dictate" })).not.toBeInTheDocument();
    },
  );
});
