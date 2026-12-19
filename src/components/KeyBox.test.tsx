import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import KeyBox from "./KeyBox";

it("asks for a key from a provider that needs one", () => {
  const html = renderToStaticMarkup(<KeyBox usingOllama onConnect={vi.fn()} />);
  expect(html.match(/<option[^>]*>[^<]*/g)?.map((o) => o.replace(/<[^>]*>/, ""))).toEqual(["OpenAI", "Anthropic", "OpenRouter"]);
  expect(html).toContain('type="password"');
  expect(html).toContain(">Connect</button>");
  expect(html).toContain("Use Ollama instead? Start it and Nabeh connects by itself.");
});

it("drops the Ollama line once another provider is in use", () => {
  expect(renderToStaticMarkup(<KeyBox usingOllama={false} onConnect={vi.fn()} />)).not.toContain("Ollama");
});
