// Plays the game the way a person does. The tests read the saved run to know where the gems are,
// and only ever change it through edit(), to skip ahead to the moment they are about.
import {test as base, expect} from '@playwright/test';
import {N, moves} from '../src/engine.js';

export {expect};
const KEY = {free: 'gemRun', daily: 'gemDaily'};
export const DAY = new Date(2026, 11, 20, 12); // the clock on the page, unless a test sets another

export class Game {
  constructor(page) { this.page = page; this.mode = 'free'; }

  button(name) { return this.page.getByRole('button', {name, exact: typeof name === 'string'}); }
  heading(name) { return this.page.getByRole('heading', {name}); }

  /** Opens the game as a new visitor and gets past the start prompt. */
  async start(mode = 'free') {
    this.mode = mode;
    await this.page.goto('/');
    if (mode === 'daily') { await expect(this.page.locator('#help')).toBeVisible(); await this.button('Free play instead').or(this.button('Start')).first().click(); await this.button('Daily').click(); }
    await this.button('Start').click();
    await expect(this.page.locator('#board .gem')).toHaveCount(N * N);
  }

  saved() { return this.page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY[this.mode]); }

  /** Changes the saved run while no game is open, then opens the game on it. */
  async edit(change) {
    await this.page.goto('/privacy');
    const run = await this.saved();
    change(run);
    await this.page.evaluate(([key, run]) => localStorage.setItem(key, JSON.stringify(run)), [KEY[this.mode], run]);
    await this.page.goto('/');
  }

  async tap(cell) {
    const {width} = await this.page.locator('#board').boundingBox(), size = width / N;
    await this.page.locator('#board').click({position: {x: (cell % N + .5) * size, y: (Math.floor(cell / N) + .5) * size}});
  }

  /** Does something that uses the board, and returns the saved run once it has played out. */
  async play(action) {
    const raw = () => this.page.evaluate(key => localStorage.getItem(key), KEY[this.mode]);
    const before = await raw();
    await action();
    await expect(async () => {
      await this.page.clock.runFor(500);
      expect(await raw()).not.toBe(before);
    }).toPass({intervals: [0], timeout: 20_000});
    // A finished Free play run is no longer saved.
    return this.saved();
  }

  /** Swaps two gems by tapping them. Picks a move that works unless given one. */
  async swap(move) {
    const {i, j} = move || moves((await this.saved()).b)[0];
    return this.play(async () => { await this.tap(i); await this.tap(j); });
  }

  /** Lets the clock run past animations and pauses. */
  settle() { return this.page.clock.runFor(2500); }

  /** Fails if the page is wider than the screen, which on a phone means sideways scrolling. */
  async expectToFit() {
    const extra = await this.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, 'the page is too wide for the screen').toBeLessThanOrEqual(0);
  }
}

/** `player()` opens a game as a new person, with their own browser storage. Any error on a page fails the test. */
export const test = base.extend({
  player: async ({browser, baseURL}, use) => {
    const errors = [], contexts = [];
    await use(async ({time = DAY} = {}) => {
      const context = await browser.newContext();
      contexts.push(context);
      // Tests only talk to the local server.
      await context.route(url => url.origin !== new URL(baseURL).origin, route => route.abort());
      const page = await context.newPage();
      page.on('pageerror', error => errors.push(error.message));
      await page.clock.install({time});
      // Keeps shares instead of opening the phone's share sheet.
      await page.addInitScript(() => {
        window.shared = [];
        Object.defineProperty(navigator, 'share', {configurable: true, value: async data => { window.shared.push(data.text); }});
      });
      return new Game(page);
    });
    await Promise.all(contexts.map(context => context.close()));
    expect(errors, 'errors on the page').toEqual([]);
  },
  game: async ({player}, use) => use(await player()),
});
