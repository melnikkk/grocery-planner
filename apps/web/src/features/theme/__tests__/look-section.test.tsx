import { act, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInThisContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/app/theme-provider';
import { setPhoneTheme, setReducedMotion } from '@/test-support/fake-media';
import { LookSection } from '../components/look-section';

const root = document.documentElement;
const themeScript = readFileSync(join(import.meta.dirname, '../../../../public/theme.js'), 'utf8');

const browserBar = document.createElement('meta');
browserBar.name = 'theme-color';
const firstBackground = document.createElement('meta');
firstBackground.name = 'color-scheme';

const openPage = () => {
  runInThisContext(themeScript);
  return render(
    <ThemeProvider>
      <LookSection />
    </ThemeProvider>,
  );
};

const fridge = () => screen.getByRole('switch', { name: 'Dark theme' });
const matchPhone = () => screen.getByRole('switch', { name: 'Match my phone' });
const pass = (milliseconds: number): void => {
  act(() => {
    vi.advanceTimersByTime(milliseconds);
  });
};

const expectApplied = (theme: 'Light' | 'Dark'): void => {
  expect(root.classList.contains('dark')).toBe(theme === 'Dark');
  expect(browserBar.content).toBe(theme === 'Dark' ? '#101713' : '#FAFCFA');
};
const expectShown = (theme: 'Light' | 'Dark'): void => {
  expectApplied(theme);
  expect(screen.getByText(/^(Light|Dark)$/).textContent).toBe(theme);
};
const expectDoorClosed = (closed: boolean): void => {
  expect(fridge().getAttribute('aria-checked')).toBe(String(closed));
};
const expectMatching = (matching: boolean): void => {
  expect(matchPhone().getAttribute('aria-checked')).toBe(String(matching));
};
const expectSettled = (theme: 'Light' | 'Dark'): void => {
  expectShown(theme);
  expectDoorClosed(theme === 'Dark');
};

beforeEach(() => {
  vi.useFakeTimers();
  root.className = '';
  browserBar.content = '#FAFCFA';
  firstBackground.content = 'light dark';
  document.head.append(browserBar, firstBackground);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the theme when the page opens', () => {
  it.each([
    { saved: null, phone: 'light', theme: 'Light' },
    { saved: null, phone: 'dark', theme: 'Dark' },
    { saved: 'system', phone: 'dark', theme: 'Dark' },
    { saved: 'light', phone: 'dark', theme: 'Light' },
    { saved: 'dark', phone: 'light', theme: 'Dark' },
    { saved: 'broken', phone: 'light', theme: 'Light' },
  ] as const)(
    'is $theme before and after the app starts, with $saved saved on a $phone phone',
    ({ saved, phone, theme }) => {
      setPhoneTheme(phone);
      if (saved !== null) {
        localStorage.setItem('theme', saved);
      }

      runInThisContext(themeScript);
      expectApplied(theme);
      expect(firstBackground.content).toBe(theme.toLowerCase());

      openPage();
      expectSettled(theme);
      expectMatching(saved !== 'light' && saved !== 'dark');
      expect(fridge().className).not.toContain('fridge-shuts');
    },
  );
});

describe('the fridge', () => {
  it('shuts its door first and turns the app dark when the light goes out', () => {
    openPage();

    fireEvent.click(fridge());

    expectDoorClosed(true);
    expect(fridge().className).toContain('fridge-shuts');
    expectMatching(false);
    pass(399);
    expectShown('Light');
    pass(1);
    expectSettled('Dark');
  });

  it('turns the app light as soon as the door starts to open', () => {
    setPhoneTheme('dark');
    openPage();

    fireEvent.click(fridge());

    expectDoorClosed(false);
    pass(89);
    expectShown('Dark');
    pass(1);
    expectSettled('Light');
  });

  it('follows the last of several quick taps', () => {
    openPage();

    fireEvent.click(fridge());
    pass(200);
    fireEvent.click(fridge());
    pass(1000);
    expectSettled('Light');

    fireEvent.click(fridge());
    pass(100);
    fireEvent.click(fridge());
    pass(50);
    fireEvent.click(fridge());
    pass(1000);
    expectSettled('Dark');
  });

  it('changes the theme at once when the phone reduces motion', () => {
    setReducedMotion(true);
    openPage();

    fireEvent.click(fridge());
    pass(0);

    expectSettled('Dark');
  });

  it('is remembered on this device', () => {
    const { unmount } = openPage();
    fireEvent.click(fridge());
    unmount();

    openPage();

    expectSettled('Dark');
    expectMatching(false);
  });

  it('follows a choice made in another tab, and nothing else that is saved there', () => {
    openPage();
    const saveInAnotherTab = (key: string): void => {
      fireEvent(window, new StorageEvent('storage', { key }));
    };

    localStorage.setItem('theme', 'dark');
    saveInAnotherTab('something-else');
    expectDoorClosed(false);

    saveInAnotherTab('theme');
    pass(400);
    expectSettled('Dark');
    expectMatching(false);
  });

  it('works until the page is closed when storage is blocked', () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    openPage();

    fireEvent.click(fridge());
    pass(400);

    expectSettled('Dark');
  });
});

describe('matching the phone', () => {
  it('follows a change of the phone while it is on', () => {
    openPage();

    act(() => {
      setPhoneTheme('dark');
    });
    pass(400);
    expectSettled('Dark');

    fireEvent.click(fridge());
    pass(90);
    act(() => {
      setPhoneTheme('light');
    });
    act(() => {
      setPhoneTheme('dark');
    });
    pass(1000);
    expectSettled('Light');
  });

  it('returns to the theme of the phone when turned on', () => {
    setPhoneTheme('dark');
    localStorage.setItem('theme', 'light');
    openPage();

    fireEvent.click(matchPhone());
    pass(400);

    expectSettled('Dark');
    expectMatching(true);
  });

  it('keeps the theme that is shown when turned off', () => {
    setPhoneTheme('dark');
    openPage();

    fireEvent.click(matchPhone());
    act(() => {
      setPhoneTheme('light');
    });
    pass(1000);

    expectSettled('Dark');
    expectMatching(false);
  });
});
