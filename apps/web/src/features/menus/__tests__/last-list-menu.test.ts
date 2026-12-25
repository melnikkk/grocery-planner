// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readLastListMenu, writeLastListMenu } from '../last-list-menu';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the list used last on this device', () => {
  it('is remembered', () => {
    expect(readLastListMenu()).toBeNull();

    writeLastListMenu('menu');

    expect(readLastListMenu()).toBe('menu');
  });

  it('is forgotten, without breaking, when storage is blocked', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });

    writeLastListMenu('menu');

    expect(readLastListMenu()).toBeNull();
  });
});
