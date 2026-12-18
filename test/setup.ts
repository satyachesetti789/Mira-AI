/* jsdom polyfills for the smoke test */

window.matchMedia =
  window.matchMedia ||
  ((query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList);

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(window as any).ResizeObserver = (window as any).ResizeObserver || ResizeObserverStub;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
(window as any).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom logs "Not implemented" for scrollTo — Lenis calls it during anchor jumps
window.scrollTo = (() => undefined) as unknown as typeof window.scrollTo;

Element.prototype.scrollIntoView = Element.prototype.scrollIntoView || (() => undefined);
