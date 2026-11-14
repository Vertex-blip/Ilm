import { initTelegramApp } from './telegram/webapp';

export function hasTelegramLaunchParameters(location: Pick<Location, 'hash' | 'search'>): boolean {
  return [location.hash.slice(1), location.search.slice(1)].some((value) => {
    const parameters = new URLSearchParams(value);
    return parameters.has('tgWebAppData') || parameters.has('tgWebAppVersion');
  });
}

export function loadTelegramSdk(): void {
  // Standalone/browser launches do not need an external SDK before rendering.
  if (!hasTelegramLaunchParameters(window.location)) return;
  if (window.Telegram?.WebApp) {
    initTelegramApp();
    return;
  }
  const script = document.createElement('script');
  script.src = 'https://telegram.org/js/telegram-web-app.js';
  script.async = true;
  script.addEventListener('load', initTelegramApp, { once: true });
  document.head.appendChild(script);
}

export function loadFontsAfterRender(): void {
  // The system-font fallback paints immediately; the branded fonts swap in later.
  requestAnimationFrame(() => {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap';
    document.head.appendChild(stylesheet);
  });
}

export function registerAppWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const register = () => {
    // Default worker lifecycle keeps a cached shell and its chunks from the same build.
    // A new build installs in the background, then activates once the app closes.
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {
      // Restricted/private browsers can still use the application normally.
    });
  };
  const afterLoad = () => {
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(register, { timeout: 5000 });
    } else {
      setTimeout(register, 2000);
    }
  };
  // Essential first-paint resources and the Telegram SDK take priority over cache installation.
  if (document.readyState === 'complete') afterLoad();
  else window.addEventListener('load', afterLoad, { once: true });
}
