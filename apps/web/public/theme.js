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
  document.documentElement.classList.toggle('dark', dark);
})();
