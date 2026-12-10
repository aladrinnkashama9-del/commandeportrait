import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const PWA_INSTALLED_STORAGE_KEY = 'portalad_pwa_installed';
const PWA_STATE_EVENT = 'portalad:pwa-state-change';

let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as unknown as { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    nav.standalone === true ||
    document.referrer.startsWith('android-app://')
  );
}

function readPersistedInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PWA_INSTALLED_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function writePersistedInstalled(installed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (installed) {
      window.localStorage.setItem(PWA_INSTALLED_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(PWA_INSTALLED_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota issues
  }
}

function notifyAllInstances(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PWA_STATE_EVENT));
  }
}

function detectInitialInstalled(): boolean {
  if (isRunningStandalone()) {
    writePersistedInstalled(true);
    return true;
  }
  return readPersistedInstalled();
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(() => sharedDeferredPrompt);
  const [isInstalled, setIsInstalled] = useState<boolean>(() =>
    detectInitialInstalled()
  );
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    const syncState = () => {
      setDeferredPrompt(sharedDeferredPrompt);
      if (isRunningStandalone()) {
        writePersistedInstalled(true);
        setIsInstalled(true);
        return;
      }
      setIsInstalled(readPersistedInstalled());
    };

    syncState();

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice =
      /iphone|ipad|ipod/.test(userAgent) ||
      (userAgent.includes('macintosh') && navigator.maxTouchPoints > 1);
    setIsIOS(isIOSDevice);
    setIsAndroid(/android/.test(userAgent));

    const checkRelatedApps = async () => {
      const navWithRelated = navigator as Navigator & {
        getInstalledRelatedApps?: () => Promise<Array<{ platform?: string }>>;
      };
      if (typeof navWithRelated.getInstalledRelatedApps !== 'function') return;
      try {
        const apps = await navWithRelated.getInstalledRelatedApps();
        if (Array.isArray(apps) && apps.length > 0) {
          writePersistedInstalled(true);
          sharedDeferredPrompt = null;
          notifyAllInstances();
        }
      } catch {
        // Ignore unsupported browser errors
      }
    };
    void checkRelatedApps();

    const standaloneQuery = window.matchMedia('(display-mode: standalone)');
    const minimalUiQuery = window.matchMedia('(display-mode: minimal-ui)');

    const handleDisplayChange = () => {
      if (isRunningStandalone()) {
        writePersistedInstalled(true);
        sharedDeferredPrompt = null;
        notifyAllInstances();
      }
    };

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      // If Chromium fires beforeinstallprompt while not in standalone, the app is not currently installed
      if (!isRunningStandalone()) {
        writePersistedInstalled(false);
        sharedDeferredPrompt = e as BeforeInstallPromptEvent;
        notifyAllInstances();
      }
    };

    const handleAppInstalled = () => {
      writePersistedInstalled(true);
      sharedDeferredPrompt = null;
      notifyAllInstances();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncState();
        void checkRelatedApps();
      }
    };

    standaloneQuery.addEventListener?.('change', handleDisplayChange);
    minimalUiQuery.addEventListener?.('change', handleDisplayChange);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener(PWA_STATE_EVENT, syncState);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      standaloneQuery.removeEventListener?.('change', handleDisplayChange);
      minimalUiQuery.removeEventListener?.('change', handleDisplayChange);
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener(PWA_STATE_EVENT, syncState);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const install = async () => {
    const promptEvent = deferredPrompt || sharedDeferredPrompt;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      writePersistedInstalled(true);
      sharedDeferredPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
      notifyAllInstances();
      return true;
    }
    return false;
  };

  const markAsInstalled = () => {
    writePersistedInstalled(true);
    sharedDeferredPrompt = null;
    setDeferredPrompt(null);
    setIsInstalled(true);
    notifyAllInstances();
  };

  return {
    isInstallable: !isInstalled && !!deferredPrompt,
    isInstalled,
    isIOS,
    isAndroid,
    install,
    markAsInstalled,
  };
}
