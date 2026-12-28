import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { FakeEventSource } from '@/test-support/fake-event-source';
import { fakeMatchMedia, resetMedia } from '@/test-support/fake-media';

// jsdom has no modal dialogs. Like a browser, closing one returns focus to what had it before.
const focusedBefore = new WeakMap<HTMLDialogElement, Element | null>();
HTMLDialogElement.prototype.showModal = function showModal() {
  focusedBefore.set(this, document.activeElement);
  this.open = true;
};
HTMLDialogElement.prototype.close = function close() {
  if (!this.open) {
    return;
  }
  this.open = false;
  const before = focusedBefore.get(this);
  if (before instanceof HTMLElement) {
    before.focus();
  }
};

beforeEach(() => {
  FakeEventSource.instances = [];
  vi.stubGlobal('EventSource', FakeEventSource);
  resetMedia();
  vi.stubGlobal('matchMedia', fakeMatchMedia);
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});
