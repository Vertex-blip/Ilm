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
  BackButton: TelegramBackButton;
  HapticFeedback: TelegramHapticFeedback;
  setHeaderColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
  onEvent: (eventType: string, eventHandler: () => void) => void;
  offEvent: (eventType: string, eventHandler: () => void) => void;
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

/**
 * Initialize Telegram WebApp cleanly
 */
export function initTelegramApp() {
  const webapp = getTelegramWebApp();
  if (!webapp) return;

  try {
    webapp.ready();
    webapp.expand();

    // Configure header and background colors matching institutional theme
    if (typeof webapp.setHeaderColor === 'function') {
      webapp.setHeaderColor('#134E3F');
    }
    if (typeof webapp.setBackgroundColor === 'function') {
      webapp.setBackgroundColor('#F9F9F7');
    }
  } catch (err) {
    console.warn('Telegram WebApp initialization notice:', err);
  }
}

/**
 * Trigger subtle haptic feedback if running inside Telegram
 */
export function triggerHaptic(
  type: 'impact' | 'success' | 'warning' | 'error' = 'impact',
  style: 'light' | 'medium' | 'heavy' = 'light'
) {
  const webapp = getTelegramWebApp();
  if (!webapp?.HapticFeedback) return;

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
 * Hook up Telegram's native back button
 */
export function setTelegramBackButton(onBack: (() => void) | null) {
  const webapp = getTelegramWebApp();
  if (!webapp?.BackButton) return;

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
