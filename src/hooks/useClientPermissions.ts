import { useEffect, useRef } from 'react';
import { GalleryArtwork } from '../types/portalad';

const LOCATION_DATA_KEY = 'portalad_client_location';
const LOCATION_STATUS_KEY = 'portalad_client_location_status';
const PROMPTED_AT_LAUNCH_KEY = 'portalad_native_perms_prompted_session';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getOrRegisterPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    let registration = await navigator.serviceWorker.getRegistration();
    if (!registration) {
      registration = await navigator.serviceWorker.register('/push-sw.js', {
        scope: '/',
      });
    }
    const readyReg = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<ServiceWorkerRegistration | null>((resolve) =>
        window.setTimeout(() => resolve(registration ?? null), 2500)
      ),
    ]);
    return readyReg ?? registration ?? null;
  } catch {
    return null;
  }
}

export async function syncPushSubscription(): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }

  try {
    const registration = await getOrRegisterPushServiceWorker();
    if (!registration || !('pushManager' in registration)) {
      return false;
    }

    const keyResp = await fetch('/api/public/push-key');
    if (!keyResp.ok) return false;
    const { publicKey } = (await keyResp.json()) as { publicKey?: string };
    if (!publicKey) return false;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
    }

    const subResp = await fetch('/api/public/push-subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(subscription.toJSON()),
    });
    return subResp.ok;
  } catch {
    return false;
  }
}

export async function sendArtworkBrowserNotification(
  artwork: GalleryArtwork,
  onOpenVitrine: () => void
): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }

  const title = 'Nouvelle réalisation PortAlad';
  const body = `« ${artwork.title} » vient d’être publiée sur la vitrine. Voulez-vous voir la nouvelle publication ?`;

  try {
    if ('serviceWorker' in navigator) {
      const registration = await getOrRegisterPushServiceWorker();
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: `portalad-artwork-${artwork.id}`,
          data: { url: '/#clients-servis', artworkId: artwork.id },
        });
        return true;
      }
    }

    const notif = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag: `portalad-artwork-${artwork.id}`,
    });
    notif.onclick = () => {
      window.focus();
      onOpenVitrine();
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

function requestNativeLocation(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      resolve();
      return;
    }
    try {
      const storedStatus = window.localStorage.getItem(LOCATION_STATUS_KEY);
      if (storedStatus === 'denied') {
        resolve();
        return;
      }
    } catch {
      // Ignore storage error
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        try {
          window.localStorage.setItem(
            LOCATION_DATA_KEY,
            JSON.stringify({
              lat: Number(pos.coords.latitude.toFixed(6)),
              lng: Number(pos.coords.longitude.toFixed(6)),
              accuracy: Math.round(pos.coords.accuracy || 0),
              updatedAt: new Date().toISOString(),
            })
          );
          window.localStorage.setItem(LOCATION_STATUS_KEY, 'granted');
        } catch {
          // Ignore storage error
        }
        resolve();
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          try {
            window.localStorage.setItem(LOCATION_STATUS_KEY, 'denied');
          } catch {
            // Ignore storage error
          }
        }
        resolve();
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 60000,
      }
    );
  });
}

async function triggerNativeStartupPrompts(): Promise<void> {
  if (typeof window === 'undefined') return;

  if ('Notification' in window) {
    if (Notification.permission === 'granted') {
      void syncPushSubscription();
    } else if (Notification.permission === 'default') {
      try {
        const result = await Notification.requestPermission();
        if (result === 'granted') {
          await syncPushSubscription();
        }
      } catch {
        // Browser may require a user gesture
      }
    }
  }

  await requestNativeLocation();
}

export function useClientPermissions(isAdminView: boolean): void {
  const attemptedLaunchRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || isAdminView) return;

    if ('Notification' in window && Notification.permission === 'granted') {
      void syncPushSubscription();
    }

    if (attemptedLaunchRef.current) return;
    attemptedLaunchRef.current = true;

    const alreadyPromptedInSession = (() => {
      try {
        return window.sessionStorage.getItem(PROMPTED_AT_LAUNCH_KEY) === '1';
      } catch {
        return false;
      }
    })();

    if (alreadyPromptedInSession) return;

    // Trigger native OS/browser permission push prompts immediately on app launch
    const launchTimer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(PROMPTED_AT_LAUNCH_KEY, '1');
      } catch {
        // Ignore storage error
      }
      void triggerNativeStartupPrompts();
    }, 350);

    // Fallback on first tap if browser (e.g. iOS Safari) blocks non-gesture native prompts
    const handleFirstGesture = () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);

      const notifPending =
        'Notification' in window && Notification.permission === 'default';
      let locationPending = 'geolocation' in navigator;
      try {
        const storedGeo = window.localStorage.getItem(LOCATION_STATUS_KEY);
        if (storedGeo === 'granted' || storedGeo === 'denied') {
          locationPending = false;
        }
      } catch {
        // Ignore storage error
      }

      if (notifPending || locationPending) {
        void triggerNativeStartupPrompts();
      }
    };

    window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    window.addEventListener('touchstart', handleFirstGesture, { passive: true });
    window.addEventListener('keydown', handleFirstGesture, { passive: true });

    return () => {
      window.clearTimeout(launchTimer);
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, [isAdminView]);
}
