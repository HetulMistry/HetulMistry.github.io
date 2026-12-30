import { afterEach, describe, expect, it, vi } from "vitest";
import { playThemeFade, prefersLightFx } from "@/lib/themeFade";

const original = window.matchMedia;
afterEach(() => {
  window.matchMedia = original;
  delete (document as { startViewTransition?: unknown }).startViewTransition;
});

describe("theme fade", () => {
  it("is chosen on touch screens", () => {
    window.matchMedia = ((query: string) => ({
      ...original(query),
      matches: query === "(pointer: coarse)",
    })) as typeof window.matchMedia;
    expect(prefersLightFx()).toBe(true);
  });

  it("applies the theme and cleans up, even when the transition is skipped", async () => {
    const mutate = vi.fn();
    let finish = () => {};
    Object.assign(document, {
      startViewTransition: (update: () => void) => {
        update();
        return {
          ready: Promise.reject(new Error("skipped")),
          finished: new Promise<void>((resolve) => (finish = resolve)),
        };
      },
    });
    const before = document.body.childElementCount;

    playThemeFade(mutate, { accent: "#38bdf8" } as Parameters<typeof playThemeFade>[1]);
    expect(mutate).toHaveBeenCalledOnce();
    expect(document.documentElement.dataset.themeSwitching).toBe("");
    expect(document.body.childElementCount).toBe(before + 1);

    finish();
    await vi.waitFor(() =>
      expect(document.documentElement.dataset.themeSwitching).toBeUndefined(),
    );
    expect(document.body.childElementCount).toBe(before);
  });
});
