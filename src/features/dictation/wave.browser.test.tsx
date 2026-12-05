import SiriWave from "siriwave";
import { afterEach, describe, expect, it, vi } from "vitest";
import { follow } from "./wave";

function strip() {
  const element = document.createElement("div");
  element.style.cssText =
    "width: 200px; height: 40px; --wave-1: rgb(200, 160, 80); --wave-2: rgb(150, 120, 60); --wave-3: rgb(80, 90, 100)";
  document.body.append(element);
  return element;
}

const nextFrame = () => new Promise(requestAnimationFrame);

// The wave the strip drew, read from its first setAmplitude call: what it was asked to draw.
async function drawn(level = 0) {
  const setAmplitude = vi.spyOn(SiriWave.prototype, "setAmplitude");
  const stop = follow(strip(), () => level);
  await nextFrame();
  const wave = setAmplitude.mock.contexts[0] as SiriWave;
  return { wave, setAmplitude, stop };
}

afterEach(() => {
  document.documentElement.classList.remove("dark");
  vi.restoreAllMocks();
});

describe("follow", () => {
  it("paints the theme's curves over each other on a light pill", async () => {
    const { wave, stop } = await drawn();
    expect(wave.opt).toMatchObject({
      style: "ios9",
      globalCompositeOperation: "source-over",
      curveDefinition: [{ color: "200,160,80" }, { color: "150,120,60" }, { color: "80,90,100" }],
    });
    stop();
  });

  it("lets the curves glow over a white base line on a dark pill", async () => {
    document.documentElement.classList.add("dark");
    const { wave, stop } = await drawn();
    expect(wave.opt.globalCompositeOperation).toBe("lighter");
    expect(wave.opt.curveDefinition![0]).toEqual({ color: "255,255,255", supportLine: true });
    stop();
  });

  it("follows the level on every frame until it is stopped", async () => {
    const { setAmplitude, stop } = await drawn(0.25);
    expect(setAmplitude).toHaveBeenLastCalledWith(0.75);

    stop();
    setAmplitude.mockClear();
    await nextFrame();
    expect(setAmplitude).not.toHaveBeenCalled();
  });

  it("keeps the curves in place with reduced motion", async () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    const { wave, stop } = await drawn();
    expect(wave.speed).toBe(0);
    stop();
  });
});
