import { describe, it, expect } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

describe("landing page smoke test", () => {
  it("renders the multi-industry marketing site without runtime errors", async () => {
    const errors: string[] = [];
    const origError = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args.map(String).join(" "));
      origError(...args);
    };

    window.history.pushState({}, "", "/");

    const { default: App } = await import("../src/App");
    const container = document.createElement("div");
    document.body.appendChild(container);

    let root!: Root;
    await act(async () => {
      root = createRoot(container);
      root.render(<App />);
    });

    const text = container.textContent || "";
    expect(text).toContain("The AI caller");
    expect(text).toContain("Eight playbooks");
    expect(text).toContain("Campaign console");
    expect(text).toContain("Healthcare");
    expect(text).toContain("Real Estate");
    expect(text).toContain("Small Business");
    expect(text).toContain("E-commerce");
    expect(text).toContain("Your leads are waiting");
    expect(container.querySelectorAll("section").length).toBeGreaterThanOrEqual(10);

    // switch segment in the hero card AND the console → re-render must not crash
    const pills = Array.from(container.querySelectorAll("button")).filter(
      (b) => b.textContent?.trim() === "E-commerce"
    );
    expect(pills.length).toBeGreaterThanOrEqual(2);
    for (const pill of pills) {
      await act(async () => {
        pill.click();
      });
    }
    expect(container.textContent).toContain("CraftKart");

    const realErrors = errors.filter(
      (e) =>
        !/not wrapped in act|IS_REACT_ACT_ENVIRONMENT|ReactDOM.render|Warning: /.test(e)
    );
    expect(realErrors).toEqual([]);

    await act(async () => root.unmount());
    console.error = origError;
  }, 30000);
});
