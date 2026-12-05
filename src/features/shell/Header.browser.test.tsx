import { vi } from "vitest";

type Listener = (event: { isUpdate?: boolean }) => void;
const wb = vi.hoisted(() => ({
  on: {} as Record<string, Listener>,
  messageSkipWaiting: vi.fn(),
  update: vi.fn(),
  register: vi.fn(),
}));
vi.mock("workbox-window", () => ({
  Workbox: vi.fn(function () {
    return { ...wb, addEventListener: (type: string, fn: Listener) => (wb.on[type] = fn) };
  }),
}));

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Workbox } from "workbox-window";
import { Header } from "./Header";

const button = () => screen.queryByRole("button", { name: "Update – reload" });
const waiting = () => act(() => wb.on.waiting!({}));
const hidden = (value: boolean) => {
  Object.defineProperty(document, "hidden", { configurable: true, value });
  fireEvent(document, new Event("visibilitychange"));
};

describe("Header's Update", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
    vi.stubEnv("PROD", true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    // Back to the page's own getter.
    delete (document as { hidden?: boolean }).hidden;
  });

  it("registers no service worker outside a production build", () => {
    vi.stubEnv("PROD", false);
    render(<Header />);
    expect(Workbox).not.toHaveBeenCalled();
  });

  it("applies an Update at once when the writer has not touched the page yet", () => {
    render(<Header />);
    expect(Workbox).toHaveBeenCalledWith("/sw.js");
    expect(wb.register).toHaveBeenCalled();
    waiting();
    expect(wb.messageSkipWaiting).toHaveBeenCalledOnce();
    expect(button()).toBeNull();
  });

  it("offers the Update while the writer works, and applies it after a minute without input", () => {
    render(<Header />);
    fireEvent.keyDown(window);
    waiting();
    expect(wb.messageSkipWaiting).not.toHaveBeenCalled();
    expect(button()).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(59_000);
    });
    fireEvent.pointerDown(window);
    act(() => {
      vi.advanceTimersByTime(59_000);
    });
    expect(wb.messageSkipWaiting).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(wb.messageSkipWaiting).toHaveBeenCalledOnce();
  });

  it("applies the offered Update on a click, or once the tab is hidden", () => {
    render(<Header />);
    fireEvent.keyDown(window);
    waiting();
    fireEvent.click(button()!);
    expect(wb.messageSkipWaiting).toHaveBeenCalledOnce();
    hidden(true);
    expect(wb.messageSkipWaiting).toHaveBeenCalledTimes(2);
  });

  it("looks for an Update when the tab shows, the network returns, and every hour", () => {
    const { unmount } = render(<Header />);
    hidden(true);
    expect(wb.messageSkipWaiting).not.toHaveBeenCalled();
    hidden(false);
    fireEvent(window, new Event("online"));
    act(() => {
      vi.advanceTimersByTime(60 * 60 * 1000);
    });
    expect(wb.update).toHaveBeenCalledTimes(3);

    unmount();
    fireEvent(window, new Event("online"));
    expect(wb.update).toHaveBeenCalledTimes(3);
  });

  it("reloads whenever a new worker takes over, but not on the first install", () => {
    const go = vi.spyOn(History.prototype, "go").mockImplementation(() => {});
    // The test page has no worker yet, like a first visit.
    render(<Header />);
    wb.on.controlling!({});
    expect(go).not.toHaveBeenCalled();
    wb.on.controlling!({});
    expect(go).toHaveBeenCalledWith(0);
  });

  it("reloads on the first takeover when an old worker already ran the page", () => {
    const go = vi.spyOn(History.prototype, "go").mockImplementation(() => {});
    vi.spyOn(navigator.serviceWorker, "controller", "get").mockReturnValue({} as ServiceWorker);
    render(<Header />);
    wb.on.controlling!({});
    expect(go).toHaveBeenCalledWith(0);
  });
});
