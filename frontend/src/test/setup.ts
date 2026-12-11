import '@testing-library/jest-dom';

// Polyfill scrollIntoView for jsdom
if (!HTMLElement.prototype.scrollIntoView) {
  HTMLElement.prototype.scrollIntoView = () => {};
}

// Polyfill clipboard API if missing in jsdom
if (!navigator.clipboard) {
  Object.defineProperty(navigator, 'clipboard', {
    value: {
      writeText: async () => {},
    },
    configurable: true,
  });
}
