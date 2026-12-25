import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { Member } from '@grocery-planner/shared';
import { SessionContext } from '@/auth/session-context';
import { session } from '@/test-support/session';
import { HouseholdLink } from '../components/household-link';

const membersNamed = (...names: Array<string>): Array<Member> =>
  names.map((displayName, index) => ({
    id: String(index),
    email: `${index}@example.com`,
    displayName,
  }));

const renderLink = (name: string, members: Array<Member> = []): HTMLElement => {
  const me = { ...session.me, household: { ...session.me.household, name }, members };
  render(
    <SessionContext value={{ ...session, me }}>
      <MemoryRouter>
        <HouseholdLink />
      </MemoryRouter>
    </SessionContext>,
  );
  return screen.getByRole('link', { name: `Open ${name}` });
};

const circles = (link: HTMLElement): Array<string | null> =>
  Array.from(link.querySelectorAll('[aria-hidden]'), (circle) => circle.textContent);

describe('the household link', () => {
  it.each([[['Ana']], [['Ana', 'Ben', 'Cam', 'Dee', 'Eve']]])(
    'leads to the household and shows its letter in one circle for %j',
    (names) => {
      const link = renderLink('Home', membersNamed(...names));

      expect(link.getAttribute('href')).toBe('/household');
      expect(circles(link)).toEqual(['H']);
    },
  );

  it('upper-cases the letter', () => {
    expect(circles(renderLink('alder household'))).toEqual(['A']);
  });

  it('does not split a first character outside the BMP', () => {
    expect(circles(renderLink('🏡 Home'))).toEqual(['🏡']);
  });
});
