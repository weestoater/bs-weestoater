import { describe, expect, test } from "vitest";
import { sanitizeHtml } from "../../utils/sanitizeHtml";

describe("sanitizeHtml", () => {
  test("preserves ordinary rich text and removes executable HTML", () => {
    const output = sanitizeHtml(
      '<p>Hello <strong>reader</strong></p><img src="x" onerror="alert(1)"><script>alert(1)</script><a href="javascript:alert(1)">link</a>',
    );
    const container = document.createElement("div");
    container.innerHTML = output;
    expect(container.querySelector("strong")).toHaveTextContent("reader");
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img")).not.toHaveAttribute("onerror");
    expect(container.querySelector("a")).not.toHaveAttribute("href");
  });
});
