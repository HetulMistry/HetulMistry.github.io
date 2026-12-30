import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Skyline } from "../../src/components/ui/skyline";

describe("Skyline", () => {
  it("Skyline answers to keys, month filters and the city light switch", async () => {
    localStorage.removeItem("portfolio-bugs-fixed");
    const counts = [2, 0, 1, 3, 9, 0, 1];
    const data = counts.map((count, idx) => ({
      date: `2025-03-0${idx + 1}`,
      count,
      level: Math.min(count, 4),
    }));
    render(<Skyline data={data} period="year" />);

    const city = screen.getByRole("slider");
    expect(city).toHaveAttribute("aria-valuetext", "16 contributions in the last year");

    fireEvent.keyDown(city, { key: "Home" });
    expect(city).toHaveAttribute("aria-valuetext", "2 contributions on Mar 1, 2025");

    // An ordinary building lights only itself.
    fireEvent.keyDown(city, { key: "Enter" });
    expect(document.querySelectorAll(".lights")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Longest streak" }));
    expect(screen.getByText("3 days in a row, Mar 3, 2025 to Mar 5, 2025.")).toBeInTheDocument();
    expect(document.querySelectorAll("[data-dim]")).toHaveLength(4);

    fireEvent.click(screen.getByRole("button", { name: "Mar 2025" }));
    expect(screen.getByText("16 contributions in March 2025, across 5 days.")).toBeInTheDocument();

    // The tallest one switches the whole city on, then off.
    const tallest = document.querySelector("[data-date='2025-03-05'] .front")!;
    fireEvent.click(tallest);
    expect(document.querySelectorAll(".lights")).toHaveLength(5);
    expect(localStorage.getItem("portfolio-bugs-fixed")).toContain("lights");
    fireEvent.click(tallest);
    expect(document.querySelectorAll(".lights")).toHaveLength(0);
  });

  it("Skyline keeps its bug hidden until the visitor explores", () => {
    localStorage.removeItem("portfolio-bugs-fixed");
    const data = Array.from({ length: 20 }, (_, idx) => ({
      date: `2025-03-${String(idx + 1).padStart(2, "0")}`,
      count: 1,
      level: 1,
    }));
    render(<Skyline data={data} period="year" />);
    const city = screen.getByRole("slider");

    fireEvent.keyDown(city, { key: "Home" });
    for (let step = 0; step < 10; step++) fireEvent.keyDown(city, { key: "ArrowRight" });
    expect(screen.queryByRole("button", { name: "Catch the bug" })).toBeNull();

    fireEvent.keyDown(city, { key: "ArrowRight" });
    fireEvent.click(screen.getByRole("button", { name: "Catch the bug" }));
    expect(screen.queryByRole("button", { name: "Catch the bug" })).toBeNull();
    expect(localStorage.getItem("portfolio-bugs-fixed")).toContain("bug");
  });
});
