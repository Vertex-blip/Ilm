// Minimal Telegram WebApp types
interface TelegramBackButton {
  isVisible: boolean;
  show: () => void;
  hide: () => void;
  onClick: (callback: () => void) => void;
  offClick: (callback: () => void) => void;
}

interface TelegramHapticFeedback {
  impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
  notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
  selectionChanged: () => void;
}

interface TelegramWebApp {
  initData: string;
  initDataUnsafe: {
    user?: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
      language_code?: string;
    };
  };
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string>;
  isExpanded: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  ready: () => void;
  expand: () => void;
  close: () => void;
  isVersionAtLeast?: (version: string) => boolean;
  BackButton?: TelegramBackButton;
  HapticFeedback?: TelegramHapticFeedback;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  onEvent?: (eventType: string, eventHandler: () => void) => void;
  offEvent?: (eventType: string, eventHandler: () => void) => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function isTelegramWebApp(): boolean {
  return typeof window !== 'undefined' && Boolean(window.Telegram?.WebApp?.initData);
}

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window !== 'undefined' && window.Telegram?.WebApp) {
    return window.Telegram.WebApp;
  }
  return null;
}

export function isVersionAtLeast(webapp: TelegramWebApp | null, requiredVersion: string): boolean {
  if (!webapp) return false;
  if (typeof webapp.isVersionAtLeast === 'function') {
    return webapp.isVersionAtLeast(requiredVersion);
  }
  if (typeof webapp.version === 'string') {
    const [reqMajor = 0, reqMinor = 0] = requiredVersion.split('.').map(Number);
    const [curMajor = 0, curMinor = 0] = webapp.version.split('.').map(Number);
    if (curMajor > reqMajor) return true;
    if (curMajor === reqMajor) return curMinor >= reqMinor;
    return false;
  }
  return false;
}

/**
 * Initialize Telegram WebApp cleanly
 */
export function initTelegramApp() {
  const webapp = getTelegramWebApp();
  if (!webapp) return;

  try {
    if (typeof webapp.ready === 'function') {
      webapp.ready();
    }
    if (typeof webapp.expand === 'function') {
      webapp.expand();
    }

    // Configure header and background colors matching institutional theme only on v6.1+
    if (isVersionAtLeast(webapp, '6.1')) {
      if (typeof webapp.setHeaderColor === 'function') {
        webapp.setHeaderColor('#134E3F');
      }
      if (typeof webapp.setBackgroundColor === 'function') {
        webapp.setBackgroundColor('#F9F9F7');
      }
    }
  } catch (err) {
    console.warn('Telegram WebApp initialization notice:', err);
  }
}

/**
 * Trigger subtle haptic feedback if running inside Telegram (v6.1+)
 */
export function triggerHaptic(
  type: 'impact' | 'success' | 'warning' | 'error' = 'impact',
  style: 'light' | 'medium' | 'heavy' = 'light'
) {
  const webapp = getTelegramWebApp();
  if (!webapp?.HapticFeedback) return;
  if (!isVersionAtLeast(webapp, '6.1')) return;

  try {
    if (type === 'impact') {
      webapp.HapticFeedback.impactOccurred(style);
    } else {
      webapp.HapticFeedback.notificationOccurred(type);
    }
  } catch {
    // Ignore if not supported
  }
}

/**
 * Hook up Telegram's native back button (v6.1+)
 */
export function setTelegramBackButton(onBack: (() => void) | null) {
  const webapp = getTelegramWebApp();
  if (!webapp?.BackButton) return;
  if (!isVersionAtLeast(webapp, '6.1')) return;

  try {
    if (onBack) {
      webapp.BackButton.show();
      webapp.BackButton.onClick(onBack);
    } else {
      webapp.BackButton.hide();
    }
  } catch {
    // Ignore
  }
}
