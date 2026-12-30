import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { WanderingBug } from "../../src/components/eggs/WanderingBug";

describe("WanderingBug", () => {
  it("WanderingBug visits after some browsing, waits out typing, and wanders off again", () => {
    vi.useFakeTimers();
    try {
      render(
        <MemoryRouter>
          <input aria-label="field" />
          <WanderingBug />
        </MemoryRouter>,
      );
      const bug = () => screen.queryByRole("button", { name: "Catch the bug" });
      const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

      wait(60_000);
      expect(bug()).toBeNull();

      screen.getByLabelText("field").focus();
      for (let click = 0; click < 4; click++) fireEvent.pointerDown(window);
      wait(20_000);
      expect(bug()).toBeNull();

      screen.getByLabelText("field").blur();
      wait(3_000);
      expect(bug()).not.toBeNull();

      wait(12_000);
      wait(2_400);
      expect(bug()).toBeNull();

      for (let click = 0; click < 14; click++) fireEvent.pointerDown(window);
      wait(7_000);
      fireEvent.click(bug()!);
      expect(bug()).toBeNull();
      expect(localStorage.getItem("portfolio-bugs-fixed")).toContain("bug");
    } finally {
      vi.useRealTimers();
    }
  });
});
