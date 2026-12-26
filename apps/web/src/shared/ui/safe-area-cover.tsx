// Goes right before a bar that sticks below the phone’s status bar, so that the page does not
// show behind the status bar. It takes no room in a column with a gap of 0.75rem.
export const SafeAreaCover = () => (
  <div
    aria-hidden
    className="sticky top-0 z-10 -mx-6 mb-[calc(-0.75rem-env(safe-area-inset-top))] h-[env(safe-area-inset-top)] bg-background"
  />
);
