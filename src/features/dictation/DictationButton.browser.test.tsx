import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "vitest/browser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SpeechToTextStatus, UseSpeechToTextOptions } from "@/lib/speech/use-speech-to-text";
import { DictationButton } from "./DictationButton";

// The speech engine, stubbed: each test sets its status and speaks through onFinal.
const speech = {
  status: "ready" as SpeechToTextStatus,
  progress: 0,
  error: undefined as string | undefined,
  liveText: "",
  live: false,
  onFinal: (_text: string) => {},
  start: vi.fn(),
  stop: vi.fn(),
  cancel: vi.fn(),
  download: vi.fn(),
};
vi.mock("@/lib/speech/use-speech-to-text", () => ({
  NO_MIC: "The microphone is not available.",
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
        <DictationButton />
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
        <DictationButton />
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
        <DictationButton />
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
        <DictationButton />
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
        <DictationButton />
      </>,
    );
    placeCursor(4);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    rerender(
      <>
        {null}
        <DictationButton />
      </>,
    );
    speech.onFinal("hello");

    expect(writeText).toHaveBeenCalledWith("hello");
  });

  it("writes into the Field drawn anew after a trip to the Preview", async () => {
    const { rerender } = render(
      <>
        <Field key="before" text="Dear" />
        <DictationButton />
      </>,
    );
    placeCursor(2);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    rerender(
      <>
        <Field key="after" text="Dear" />
        <DictationButton />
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
    render(<DictationButton />);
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
        <DictationButton />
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
    render(<DictationButton />);
    expect(screen.getByText(/^Listening\./)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Stop dictation" }));
    expect(speech.stop).toHaveBeenCalledOnce();

    await userEvent.keyboard("{Escape}");
    expect(speech.cancel).toHaveBeenCalledOnce();
  });

  it("waits while the last words are written down", async () => {
    speech.status = "finishing";
    render(<DictationButton />);
    const pill = screen.getByRole("button", { name: "Writing it down…" });
    expect(pill).toHaveAttribute("aria-disabled", "true");

    // The browser driver will not click what says it is disabled: the page's own click does.
    pill.click();
    expect(speech.start).not.toHaveBeenCalled();
    expect(speech.stop).not.toHaveBeenCalled();
  });

  it("asks before the download, shows its progress, then says it is ready", async () => {
    speech.status = "not-downloaded";
    const { rerender } = render(<DictationButton />);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("0.6 GB, once, from Hugging Face");

    await userEvent.click(screen.getByRole("button", { name: "Download" }));
    expect(speech.download).toHaveBeenCalledOnce();
    expect(speech.start).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    speech.status = "downloading";
    speech.progress = 0.25;
    rerender(<DictationButton />);
    expect(
      screen.getByRole("button", { name: "Downloading speech recognition… 25%" }),
    ).toHaveAttribute("aria-disabled", "true");

    speech.status = "loading";
    rerender(<DictationButton />);
    expect(screen.getByRole("button", { name: "Loading speech recognition…" })).toBeVisible();

    speech.status = "ready";
    rerender(<DictationButton />);
    await toastShows("Dictation is ready");
    expect(speech.start).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Dictate" })).toBeVisible();
  });

  it("shows the words heard so far where the device is fast enough", () => {
    speech.status = "recording";
    speech.live = true;
    const { rerender } = render(<DictationButton />);
    expect(screen.getByText("Listening…")).toBeVisible();

    speech.liveText = "Dear Madam";
    rerender(<DictationButton />);
    expect(screen.getByText("Dear Madam")).toBeVisible();
    expect(screen.queryByText("Listening…")).not.toBeInTheDocument();

    // They stay while the last words are written down.
    speech.status = "finishing";
    rerender(<DictationButton />);
    expect(screen.getByText("Dear Madam")).toBeVisible();
  });

  it("shows no words while recording where the device is too slow for them", () => {
    speech.status = "recording";
    render(<DictationButton />);
    expect(screen.queryByText("Listening…")).not.toBeInTheDocument();
  });

  it("downloads nothing when the writer cancels", async () => {
    speech.status = "not-downloaded";
    render(<DictationButton />);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(speech.download).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("tells what went wrong", async () => {
    speech.error = "No GPU memory.";
    render(<DictationButton />);
    await toastShows("Dictation failedNo GPU memory.");
  });

  it("says in the Interface language when the microphone is refused", async () => {
    speech.error = "The microphone is not available.";
    render(<DictationButton />);
    await toastShows("The microphone is not available");
  });

  it("tells when the download failed", async () => {
    speech.status = "not-downloaded";
    const { rerender } = render(<DictationButton />);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    await userEvent.click(screen.getByRole("button", { name: "Download" }));

    speech.error = "Failed to fetch";
    rerender(<DictationButton />);
    await toastShows("The download of speech recognition failed");
  });

  it.each(["checking", "unsupported", "browser-fallback"] as const)(
    "shows no Dictation button while the engine is %s",
    (status) => {
      speech.status = status;
      render(<DictationButton />);
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
    },
  );
});
