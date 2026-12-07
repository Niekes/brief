import { render } from "@testing-library/react";
import { createRef } from "react";
import SiriWave from "siriwave";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SpeechWave } from "./speech-wave";

const THEME = {
  width: "200px",
  height: "40px",
  "--wave-1": "rgb(200, 160, 80)",
  "--wave-2": "rgb(150, 120, 60)",
  "--wave-3": "rgb(80, 90, 100)",
};
const CURVES = [{ color: "200,160,80" }, { color: "150,120,60" }, { color: "80,90,100" }];

const nextFrame = () => new Promise(requestAnimationFrame);

// The wave drawn, read from its first setAmplitude call: what it was asked to draw.
async function drawn(ui: React.ReactElement) {
  const setAmplitude = vi.spyOn(SiriWave.prototype, "setAmplitude");
  const view = render(ui);
  await nextFrame();
  const wave = setAmplitude.mock.contexts[0] as SiriWave;
  return { wave, setAmplitude, view };
}

afterEach(() => {
  document.documentElement.classList.remove("dark");
  vi.restoreAllMocks();
});

describe("SpeechWave", () => {
  it("paints the theme's curves over each other on a light page", async () => {
    const { wave } = await drawn(<SpeechWave level={() => 0} style={THEME} />);
    expect(wave.opt).toMatchObject({
      style: "ios9",
      globalCompositeOperation: "source-over",
      curveDefinition: CURVES,
    });
  });

  it("lets the curves glow over a white base line on a dark page", async () => {
    document.documentElement.classList.add("dark");
    const { wave } = await drawn(<SpeechWave level={() => 0} style={THEME} />);
    expect(wave.opt.globalCompositeOperation).toBe("lighter");
    expect(wave.opt.curveDefinition![0]).toEqual({ color: "255,255,255", supportLine: true });
  });

  it("takes the curves of the element it is given", async () => {
    const colors = createRef<HTMLDivElement>();
    const { wave } = await drawn(
      <div ref={colors} style={THEME}>
        <SpeechWave level={() => 0} colors={colors} />
      </div>,
    );
    expect(wave.opt.curveDefinition).toEqual(CURVES);
  });

  it("falls back to the chart colours", async () => {
    const chart = {
      "--chart-1": "rgb(1, 2, 3)",
      "--chart-2": "rgb(4, 5, 6)",
      "--chart-3": "rgb(7, 8, 9)",
    };
    const { wave } = await drawn(<SpeechWave level={() => 0} style={chart} />);
    expect(wave.opt.curveDefinition).toEqual([
      { color: "1,2,3" },
      { color: "4,5,6" },
      { color: "7,8,9" },
    ]);
  });

  it("follows the level on every frame until it is gone", async () => {
    const { setAmplitude, view } = await drawn(<SpeechWave level={() => 0.25} style={THEME} />);
    expect(setAmplitude).toHaveBeenLastCalledWith(0.75);

    view.unmount();
    setAmplitude.mockClear();
    await nextFrame();
    expect(setAmplitude).not.toHaveBeenCalled();
  });

  it("keeps the curves in place with reduced motion", async () => {
    vi.spyOn(window, "matchMedia").mockReturnValue({ matches: true } as MediaQueryList);
    const { wave } = await drawn(<SpeechWave level={() => 0} style={THEME} />);
    expect(wave.speed).toBe(0);
  });
});
