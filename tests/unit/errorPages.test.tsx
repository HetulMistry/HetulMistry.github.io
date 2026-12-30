import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import GatewayTimeoutPage from "../../src/pages/GatewayTimeoutPage";
import NotFoundPage from "../../src/pages/NotFoundPage";
import ServerErrorPage from "../../src/pages/ServerErrorPage";

afterEach(() => sessionStorage.clear());

describe("error pages", () => {
  it("404 names the address that was asked for", () => {
    render(
      <MemoryRouter initialEntries={[{ pathname: "/404", state: { from: "/blog/lost" } }]}>
        <NotFoundPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Route not found");
    expect(screen.getByText(/GET \/blog\/lost/)).toBeInTheDocument();
  });

  it.each([
    ["/skills", "/skills"],
    ["/500", "/"],
    ["//evil.example", "/"],
    [undefined, "/"],
  ])("500 retries the page that broke (%s -> %s)", (path, href) => {
    sessionStorage.setItem("lastError", JSON.stringify({ message: "Boom", path }));
    render(
      <MemoryRouter>
        <ServerErrorPage />
      </MemoryRouter>,
    );
    expect(screen.getByText("Boom")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Try again" })).toHaveAttribute("href", href);
  });

  it("504 shows the service it was given", () => {
    render(
      <MemoryRouter initialEntries={["/504?service=EdgeProxy&path=/api/v2"]}>
        <GatewayTimeoutPage />
      </MemoryRouter>,
    );
    expect(screen.getByText(/EdgeProxy\/api\/v2/)).toBeInTheDocument();
  });
});
