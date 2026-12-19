import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

// globals isn't enabled in vitest.config.js, so RTL's auto-cleanup doesn't
// self-register — unmount after every test or DOM from prior tests leaks in.
afterEach(cleanup);

if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

window.scrollTo = () => {};

if (!window.ResizeObserver) {
  window.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// Node's own experimental global `localStorage` shadows jsdom's working
// implementation and throws without a --localstorage-file flag — stub it
// in-memory instead of relying on process flags.
if (!window.localStorage || typeof window.localStorage.getItem !== "function") {
  const store = new Map();
  window.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}
