import type { Theme } from './theme-preference';

// When the light of the fridge changes, in milliseconds after its door starts to move: it goes
// out as the door shuts, and comes on as it opens. fridge.css times the door.
export const lightDelays: Readonly<Record<Theme, number>> = { dark: 400, light: 90 };
