// Sets the theme before the page is first drawn. It is a file of its own, because the content
// security policy blocks inline scripts and the app itself loads too late.
// src/app/theme-provider.tsx takes over from here, and a test in src/features/theme checks that
// both agree.
(() => {
  let saved = null;
  try {
    saved = localStorage.getItem('theme');
  } catch {
    // Blocked storage: follow the phone.
  }
  const dark =
    saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  // The background until index.css has loaded, which sets the color scheme from then on.
  document
    .querySelector('meta[name="color-scheme"]')
    .setAttribute('content', dark ? 'dark' : 'light');
  if (dark) {
    document.documentElement.classList.add('dark');
    document.querySelector('meta[name="theme-color"]').setAttribute('content', '#101713');
  }
})();
