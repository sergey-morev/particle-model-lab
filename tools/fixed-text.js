// Reads the fixed text of a page for the tests: its words, its links, and whether every number in it is accounted for.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export const file = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const main = (name) => file(name).match(/<main[\s\S]*<\/main>/)[0];
const plain = (html) => html.replace(/<h3[^>]*>\d\. /g, "").replace(/<[^>]+>/g, "").replaceAll("&lt;", "<").replace(/\s+/g, " ");
export const links = (name) => [...main(name).matchAll(/<a href="([^"]+)">([\s\S]*?)<\/a>/g)].map(([, to, text]) => [plain(text), to]);

export function saysAll(name, phrases) {
  for (const phrase of phrases) assert.ok(plain(main(name)).includes(phrase), `${name} should say "${phrase}"`);
}
// Every phrase is there, and without them no digit is left: a new number on a page has to be added to the list with its source.
export function numbersKnown(name, phrases) {
  let text = plain(main(name));
  for (const phrase of phrases) {
    assert.ok(text.includes(phrase), `${name} should say "${phrase}"`);
    text = text.replace(phrase, "");
  }
  assert.equal(text.match(/.{0,40}\d.{0,20}/)?.[0], undefined, "a number that is not listed here");
}
