// Opens every page in a real browser, uses every control and looks for anything broken.
// Run: node --test tools/check_pages.js. It needs Chrome and playwright-core (or playwright); the lab itself does not.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { PLAYS, recordDrawings } from "./plays.js";
import { DROP_PLAYS } from "./plays-drop.js";
import { EVENT_PLAYS } from "./plays-events.js";
import { MACHINE_PLAYS } from "./plays-machines.js";
import { TASK_PLAYS } from "./plays-tasks.js";
import { TRACK_PLAYS } from "./plays-track.js";

const require = createRequire(import.meta.url);
const HOME = "http://127.0.0.1:4173/";
const PAGES = readdirSync(new URL("../", import.meta.url)).filter((name) => name.endsWith(".html"));
const SCREENS = {
  desktop: { viewport: { width: 1280, height: 900 }, colorScheme: "light" },
  phone: { viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, colorScheme: "dark", reducedMotion: "reduce" },
};

let server, browser;
before(async () => {
  server = spawn(process.execPath, [fileURLToPath(new URL("serve.js", import.meta.url))], { stdio: ["ignore", "pipe", "inherit"] });
  const started = await Promise.race([once(server.stdout, "data").then(() => true), once(server, "exit").then(() => false)]);
  assert.ok(started, "the local server starts; is another one running?");
  let chromium;
  try { ({ chromium } = require("playwright-core")); } catch { ({ chromium } = require("playwright")); }
  browser = await chromium.launch(process.env.CI ? { channel: "chrome" } : {});
});
after(async () => {
  await browser?.close();
  server?.kill();
});

// Move a slider or a list to each value the way a reader does.
const set = (control, value) => control.evaluate((el, v) => {
  el.value = v;
  for (const type of ["input", "change"]) el.dispatchEvent(new Event(type, { bubbles: true }));
}, value);

// What a reader would call broken: words that are no words, a page wider than the screen, an empty picture.
const look = (page) => page.evaluate((screenWidth) => {
  const found = [];
  const word = document.body.innerText.match(/\bNaN\b|\bundefined\b|\bInfinity\b|\[object |\de[-+]\d/);
  if (word) found.push(`the text says "${word[0]}"`);
  const wide = document.documentElement.scrollWidth - screenWidth; // a phone widens innerWidth to fit the page, so it cannot be trusted
  if (wide > 0) found.push(`the page is ${wide} px too wide`);
  for (const canvas of document.querySelectorAll("canvas")) {
    if (!canvas.checkVisibility() || !canvas.clientWidth) continue;
    const dots = new Uint32Array(canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data.buffer);
    if (dots.every((dot) => dot === dots[0])) found.push(`the picture ${canvas.id || canvas.className || canvas.getAttribute("aria-label")} is empty`);
  }
  return found;
}, page.viewportSize().width);

test("there are pages to check", () => assert.ok(PAGES.includes("index.html") && PAGES.length > 1));

describe("pages", { concurrency: 4 }, () => { for (const [screen, options] of Object.entries(SCREENS)) for (const name of PAGES) {
  test(`${name} works on a ${screen}`, { timeout: 120000 }, async () => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    // The pages take their chance from these two; fixed, they give the same events in every run.
    await page.addInitScript(() => {
      Date.now = () => 1;
      crypto.getRandomValues = (list) => list.fill(1);
      // A frame carries the time when it began, which can lie before the click that asked for it. Here it always does.
      const next = requestAnimationFrame;
      window.requestAnimationFrame = (draw) => next((time) => draw(time - 30));
    });
    page.setDefaultTimeout(5000);
    const broken = new Set();
    let step = "opening";
    const report = (what) => broken.add(`${step}: ${what}`);
    page.on("pageerror", (error) => report(error.message));
    page.on("console", (message) => message.type() === "error" && report(message.text()));
    page.on("response", (response) => response.status() >= 400 && report(`${response.status()} ${response.url()}`));
    await page.route((url) => !url.href.startsWith(HOME), (route) => {
      report(`asks another site for ${route.request().url()}`);
      return route.abort();
    });
    const settle = async (pause) => {
      await page.waitForTimeout(pause);
      let found = await look(page);
      if (found.some((what) => what.endsWith("is empty"))) { // a picture may be empty for a moment while it zooms
        await page.waitForTimeout(1500);
        found = await look(page);
      }
      found.forEach(report);
    };

    await page.goto(HOME + name, { waitUntil: "networkidle" });
    await settle(300);
    const menu = await page.locator("nav a").evaluateAll((links) => links.map((a) => a.getAttribute("href").replace("./", "") || "index.html"));
    assert.deepEqual(menu.sort(), [...PAGES].sort(), "the menu leads to every page");
    if (name !== "index.html") assert.equal(await page.getByRole("link", { name: "How to play" }).getAttribute("href"), "./?how", "every page leads to the guide");

    let used = 0;
    for (const list of await page.locator("main select:visible").all()) {
      for (const value of await list.locator("option").evaluateAll((options) => options.map((o) => o.value))) {
        step = `choosing ${value}`;
        await set(list, value);
        await settle(150);
        used++;
      }
    }
    // Buttons come and go as they are pressed, so the list is read again each time.
    const buttons = page.locator("main button:visible:enabled");
    for (let i = 0; i < Math.min(await buttons.count(), 60); i++) {
      step = `pressing ${(await buttons.nth(i).innerText()).replace(/\s+/g, " ").trim() || `button ${i + 1}`}`;
      await buttons.nth(i).click().catch((error) => { throw new Error(`${step}: ${error.message}`); });
      await settle(60);
      const sliders = await page.locator("main input[type=range]:visible:enabled").elementHandles();
      for (const [n, slider] of sliders.entries()) {
        const [min, max] = await slider.evaluate((el) => [Number(el.min || 0), Number(el.max || 100)]);
        for (const value of [min, max, (min + max) / 2]) {
          if (!await slider.isVisible()) break; // one slider may put another away
          step = `slider ${n + 1} at ${value}, after button ${i + 1}`;
          await set(slider, value);
        }
      }
      if (sliders.length) await settle(30);
      used++;
    }
    step = "changing the colours";
    await page.locator("#dark").click();
    await settle(100);
    await context.close();
    assert.ok(used > 2, `only ${used} controls were found`);
    assert.deepEqual([...broken], []);
  });
} });

describe("a reader plays", { concurrency: 4 }, () => { for (const { name, page: file, play } of [...PLAYS, ...DROP_PLAYS, ...EVENT_PLAYS, ...TRACK_PLAYS, ...TASK_PLAYS, ...MACHINE_PLAYS]) {
  test(name, { timeout: 60000 }, async () => {
    const context = await browser.newContext(SCREENS.phone);
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    const broken = [];
    page.on("pageerror", (error) => broken.push(error.message));
    await page.addInitScript(recordDrawings);
    await page.goto(HOME + file, { waitUntil: "networkidle" });
    await play(page);
    await context.close();
    assert.deepEqual(broken, []);
  });
} });
