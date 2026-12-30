import { useRef } from "react";
import { findEgg } from "@/lib/eggs";
import source from "./source-name.tsx?raw";

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** This file, wrapped to fill the letters. */
const page = (() => {
  const flat = source.replace(/\s+/g, " ").repeat(3);
  const lines = Array.from({ length: 44 }, (_, i) => flat.slice(i * 170, (i + 1) * 170));
  const text = lines
    .map((line, i) => `<text x="0" y="${(i + 1) * 11}">${escapeXml(line)}</text>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="490" font-family="ui-monospace,Consolas,monospace" font-size="9.5" fill="#8296b3" xml:space="preserve">${text}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
})();

/**
 * A name set in its own source code. The beam compiles it on load; drag the
 * beam back over the letters to read this file again.
 */
export function SourceName({ name }: { name: string }) {
  const root = useRef<HTMLDivElement>(null);
  const words = name.split(" ");
  const letters = words.map((word, i) => (
    <span key={word}>
      {word}
      {i < words.length - 1 && " "}
    </span>
  ));

  return (
    <div ref={root} className="source-name">
      <h1 className="source-name-text source-name-solid text-white">{letters}</h1>
      <div
        aria-hidden="true"
        className="source-name-text source-name-raw"
        style={{ backgroundImage: page }}
      >
        {letters}
      </div>
      <input
        type="range"
        min="0"
        max="100"
        step="any"
        defaultValue="100"
        autoComplete="off"
        aria-label="Reveal the source code behind the name"
        className="source-name-range"
        onChange={(event) => {
          const beam = event.currentTarget.valueAsNumber;
          root.current?.setAttribute("data-touched", "");
          root.current?.style.setProperty("--beam", `${beam}%`);
          if (beam < 12) findEgg("source");
        }}
      />
      <span aria-hidden="true" className="source-name-beam" />
    </div>
  );
}
