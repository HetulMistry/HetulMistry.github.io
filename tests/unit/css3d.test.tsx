import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RuntimeFallback } from "../../src/components/3d/runtime/RuntimeFallback";
import { SectionEmblem } from "../../src/components/3d/css/SectionEmblem";

type IOCallback = (entries: Partial<IntersectionObserverEntry>[]) => void;

let observerCallbacks: IOCallback[] = [];
const OriginalIO = window.IntersectionObserver;

class ControllableIntersectionObserver {
  readonly root = null;
  readonly rootMargin = "";
  readonly thresholds = [];
  constructor(callback: IOCallback) {
    observerCallbacks.push(callback);
  }
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn(() => []);
}

function setIntersecting(isIntersecting: boolean) {
  act(() => {
    for (const callback of observerCallbacks) callback([{ isIntersecting }]);
  });
}

function getStage() {
  return screen.getByRole("button", { name: /3D workspace preview/i });
}

beforeEach(() => {
  observerCallbacks = [];
  window.IntersectionObserver =
    ControllableIntersectionObserver as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  window.IntersectionObserver = OriginalIO;
  vi.restoreAllMocks();
});

describe("CSS 3D mobile scenes", () => {
  it("hero workspace activates on tap but not after a drag, and springs back", () => {
    const onActivate = vi.fn();
    render(<RuntimeFallback onActivate={onActivate} />);
    const stage = getStage();

    fireEvent.pointerDown(stage, { pointerId: 1, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerUp(stage, { pointerId: 1, clientX: 101, clientY: 100 });
    expect(onActivate).toHaveBeenCalledTimes(1);

    fireEvent.pointerDown(stage, { pointerId: 2, clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(stage, { pointerId: 2, clientX: 180, clientY: 90 });
    expect(stage.dataset.dragging).toBe("true");
    expect(stage.style.getPropertyValue("--drag-ry")).toBe("25.60deg");

    fireEvent.pointerUp(stage, { pointerId: 2, clientX: 180, clientY: 90 });
    expect(onActivate).toHaveBeenCalledTimes(1);
    expect(stage.dataset.dragging).toBe("false");
    expect(stage.style.getPropertyValue("--drag-ry")).toBe("0deg");
  });

  it("hero workspace activates from the keyboard", () => {
    const onActivate = vi.fn();
    render(<RuntimeFallback onActivate={onActivate} />);
    fireEvent.keyDown(getStage(), { key: "Enter" });
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it("is a static image without an activate handler", () => {
    render(<RuntimeFallback />);
    expect(
      screen.getByRole("img", { name: /3D workspace preview/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("RUNTIME Spatial IDE preview")).toBeVisible();
  });

  it("pauses off screen and assembles panels as it scrolls up", () => {
    vi.spyOn(window, "innerHeight", "get").mockReturnValue(1000);
    render(<RuntimeFallback onActivate={() => {}} />);
    const stage = getStage();
    expect(stage).toHaveClass("css3d-paused");

    // Centre of the stage near the bottom of the viewport: fully exploded.
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue({
      top: 900,
      height: 200,
    } as DOMRect);
    setIntersecting(true);
    expect(stage).not.toHaveClass("css3d-paused");
    expect(Number(stage.style.getPropertyValue("--spread"))).toBe(1);

    // Scrolled up near the top of the viewport: joined together.
    vi.spyOn(stage, "getBoundingClientRect").mockReturnValue({
      top: 60,
      height: 200,
    } as DOMRect);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    fireEvent.scroll(window);
    expect(Number(stage.style.getPropertyValue("--spread"))).toBeLessThan(0.05);

    setIntersecting(false);
    expect(stage).toHaveClass("css3d-paused");
  });

  it("holds a fixed pose under reduced motion", () => {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query.includes("reduce"),
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList,
    );
    render(<RuntimeFallback onActivate={() => {}} />);
    expect(getStage().style.getPropertyValue("--spread")).toBe("0.5");
  });

  it.each([
    ["about", "// COMMIT TELEMETRY"],
    ["skills", "// 4-LAYER STACK"],
    ["contact", "// DEPLOYMENT RELAY"],
  ] as const)("renders the %s emblem without a WebGL canvas", (section, label) => {
    const { container } = render(
      <SectionEmblem section={section} label={label} caption="caption" />,
    );
    expect(
      screen.getByRole("img", { name: `${label} 3D element. Drag to orbit` }),
    ).toBeInTheDocument();
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.firstElementChild).toHaveClass("lg:hidden");
  });
});
