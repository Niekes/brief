import { useEffect, useState } from "react";
import { Workbox } from "workbox-window";

const HOUR = 60 * 60 * 1000;
/** How long without input before an Update may reload the page. */
const IDLE = 60 * 1000;

/**
 * Registers the service worker, looks for Updates, and applies one as soon as that interrupts no
 * one: before any input since the page loaded, while the tab is hidden, or after a minute without
 * input (docs/adr/0006). Returns the waiting Update's apply function only while it must wait for
 * the writer, so the app can offer it; otherwise null.
 */
export function useUpdate(): (() => void) | null {
  const [offer, setOffer] = useState<(() => void) | null>(null);

  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    const wb = new Workbox(`${import.meta.env.BASE_URL}sw.js`);
    let waiting = false;
    // Input within the last minute; false until the first input since the page loaded.
    let recentInput = false;
    let idle: ReturnType<typeof setTimeout> | undefined;

    const apply = () => wb.messageSkipWaiting();
    const tryApply = () => {
      const now = waiting && (!recentInput || document.hidden);
      if (now) apply();
      return now;
    };
    const check = () => void wb.update();
    const onInput = () => {
      recentInput = true;
      clearTimeout(idle);
      idle = setTimeout(() => {
        recentInput = false;
        tryApply();
      }, IDLE);
    };
    const onVisibility = () => (document.hidden ? tryApply() : check());

    wb.addEventListener("waiting", () => {
      waiting = true;
      if (!tryApply()) setOffer(() => apply);
    });
    // Every tab reloads when a new worker replaces an old one (the old lazy chunks are gone), but not
    // on the first install. history.go(0) is location.reload() that tests can stub.
    let claimed = Boolean(navigator.serviceWorker.controller);
    wb.addEventListener("controlling", () => {
      if (claimed) history.go(0);
      claimed = true;
    });
    void wb.register();

    const timer = setInterval(check, HOUR);
    addEventListener("keydown", onInput, true);
    addEventListener("pointerdown", onInput, true);
    addEventListener("online", check);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      clearTimeout(idle);
      removeEventListener("keydown", onInput, true);
      removeEventListener("pointerdown", onInput, true);
      removeEventListener("online", check);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return offer;
}
