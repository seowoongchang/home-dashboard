import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { quoteFor } from "./quotes.mjs";
const { quotes } = JSON.parse(readFileSync(new URL("quotes.json", import.meta.url), "utf8"));
const day = (i) => new Date(Date.UTC(2026, 11, 26 + i)).toISOString().slice(0, 10);

test("every day gets a new quote until the list starts over", () => {
  const seen = new Set();
  for (let i = 0; i < quotes.length; i++) {
    const q = quoteFor(day(i), quotes).text;
    assert.equal(quoteFor(day(i), quotes).text, q);
    assert(!seen.has(q), q);
    seen.add(q);
  }
  assert.equal(quoteFor(day(quotes.length), quotes).text, quoteFor(day(0), quotes).text);
  assert(quoteFor("2020-01-01", quotes).text);
});
test("quotes are short enough to read from across the room", () => {
  for (const q of quotes) assert(q.text.split(" ").length <= 26 && q.source, q.text);
});
