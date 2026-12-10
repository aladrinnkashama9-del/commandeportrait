import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  FieldValue,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { formatPhoneForSubmit } from '../components/PhoneCountryInput';
import { ADMIN_EMAIL, auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  ConfirmedOrder,
  DashboardContacts,
  DeliveryConfig,
  DeliveryInvoice,
  DeliveryZone,
  GalleryArtwork,
  OrderStatus,
  PlatformVisitRecord,
  PricingConfig,
  UserProfile,
  VisitDeviceType,
  VitrinePortrait,
} from '../types/portalad';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function stripUndefinedDeep<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (
    input instanceof FieldValue ||
    input instanceof Timestamp ||
    input instanceof Date ||
    !isPlainObject(input)
  ) {
    return input;
  }
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== null) {
      out[key] = stripUndefinedDeep(value);
    }
  }
  return out as T;
}

export async function compressDataUrlForFirestore(
  src: string | null | undefined,
  maxLength = 580_000
): Promise<string> {
  if (!src) return '';
  if (!src.startsWith('data:image/')) {
    return src.length <= maxLength ? src : '';
  }
  if (src.length <= maxLength) return src;

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image unreadable'));
      img.src = src;
    });

    const natW = img.naturalWidth || 1;
    const natH = img.naturalHeight || 1;
    const dims = [1080, 860, 680];
    const qualities = [0.84, 0.72, 0.58];

    for (const maxDim of dims) {
      const scale = Math.min(1, maxDim / Math.max(natW, natH));
      const width = Math.max(1, Math.round(natW * scale));
      const height = Math.max(1, Math.round(natH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const quality of qualities) {
        const candidate = canvas.toDataURL('image/jpeg', quality);
        if (candidate.length <= maxLength) {
          return candidate;
        }
      }
    }
  } catch {
    // Fallback if canvas fails
  }

  return '';
}

// ==========================================
// 1. Public Config: Contacts & Pricing
// ==========================================

export async function fetchPublicContacts(): Promise<DashboardContacts | null> {
  const path = 'config/contacts';
  try {
    const snap = await getDoc(doc(db, 'config', 'contacts'));
    if (!snap.exists()) return null;
    const data = snap.data() as DashboardContacts & { serverUpdatedAt?: unknown };
    return {
      numero: data.numero || '',
      email: data.email || '',
      siteInternet: data.siteInternet || '',
      groupeLien: data.groupeLien || '',
      groupePlateforme: data.groupePlateforme || 'WhatsApp',
      chaineWhatsapp: data.chaineWhatsapp || '',
      updatedAt: data.updatedAt || '',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function subscribePublicContacts(
  onData: (contacts: DashboardContacts | null) => void
): Unsubscribe {
  const path = 'config/contacts';
  return onSnapshot(
    doc(db, 'config', 'contacts'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as DashboardContacts;
      onData({
        numero: data.numero || '',
        email: data.email || '',
        siteInternet: data.siteInternet || '',
        groupeLien: data.groupeLien || '',
        groupePlateforme: data.groupePlateforme || 'WhatsApp',
        chaineWhatsapp: data.chaineWhatsapp || '',
        updatedAt: data.updatedAt || '',
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveAdminContacts(
  contacts: DashboardContacts
): Promise<DashboardContacts> {
  const path = 'config/contacts';
  const normalized: DashboardContacts = {
    numero: contacts.numero.trim().slice(0, 40),
    email: contacts.email.trim().slice(0, 160),
    siteInternet: (contacts.siteInternet || '').trim().slice(0, 300),
    groupeLien: (contacts.groupeLien || '').trim().slice(0, 300),
    groupePlateforme: contacts.groupePlateforme,
    chaineWhatsapp: (contacts.chaineWhatsapp || '').trim().slice(0, 300),
    updatedAt: contacts.updatedAt || new Date().toLocaleDateString('fr-FR'),
  };
  try {
    await setDoc(doc(db, 'config', 'contacts'), {
      ...normalized,
      serverUpdatedAt: serverTimestamp(),
    });
    return normalized;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchPublicPricing(): Promise<PricingConfig | null> {
  const path = 'config/pricing';
  try {
    const snap = await getDoc(doc(db, 'config', 'pricing'));
    if (!snap.exists()) return null;
    const data = snap.data() as PricingConfig;
    return {
      dimensions: Array.isArray(data.dimensions) ? data.dimensions : [],
      frames: Array.isArray(data.frames) ? data.frames : [],
      customBaseUsd: Number(data.customBaseUsd) || 0,
      customPerM2Usd: Number(data.customPerM2Usd) || 0,
      updatedAt: data.updatedAt || '',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function subscribePublicPricing(
  onData: (pricing: PricingConfig | null) => void
): Unsubscribe {
  const path = 'config/pricing';
  return onSnapshot(
    doc(db, 'config', 'pricing'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as PricingConfig;
      onData({
        dimensions: Array.isArray(data.dimensions) ? data.dimensions : [],
        frames: Array.isArray(data.frames) ? data.frames : [],
        customBaseUsd: Number(data.customBaseUsd) || 0,
        customPerM2Usd: Number(data.customPerM2Usd) || 0,
        updatedAt: data.updatedAt || '',
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveAdminPricing(
  pricing: PricingConfig
): Promise<PricingConfig> {
  const path = 'config/pricing';
  const normalized: PricingConfig = {
    dimensions: pricing.dimensions.slice(0, 20),
    frames: pricing.frames.slice(0, 20),
    customBaseUsd: Math.min(100000, Math.max(0, Number(pricing.customBaseUsd) || 0)),
    customPerM2Usd: Math.min(100000, Math.max(0, Number(pricing.customPerM2Usd) || 0)),
    updatedAt: pricing.updatedAt || new Date().toLocaleDateString('fr-FR'),
  };
  try {
    await setDoc(doc(db, 'config', 'pricing'), {
      ...stripUndefinedDeep(normalized),
      serverUpdatedAt: serverTimestamp(),
    });
    return normalized;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

function normalizeDeliveryZonesInput(rawZones: unknown): DeliveryZone[] {
  if (!Array.isArray(rawZones)) return [];
  const zones: DeliveryZone[] = [];
  for (let i = 0; i < rawZones.length && zones.length < 20; i += 1) {
    const z = rawZones[i] as Record<string, unknown> | null;
    if (!z || typeof z !== 'object') continue;
    const name = String(z.name || '').trim().slice(0, 100);
    if (!name) continue;
    const id = String(z.id || `zone-${i + 1}`)
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64) || `zone-${i + 1}`;
    const feeUsd = Math.min(100000, Math.max(0, Number(z.feeUsd) || 0));
    const note = typeof z.note === 'string' ? z.note.trim().slice(0, 160) : '';
    zones.push(note ? { id, name, feeUsd, note } : { id, name, feeUsd });
  }
  return zones;
}

export async function fetchPublicDelivery(): Promise<DeliveryConfig | null> {
  const path = 'config/delivery';
  try {
    const snap = await getDoc(doc(db, 'config', 'delivery'));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      defaultFeeUsd: Math.min(100000, Math.max(0, Number(data.defaultFeeUsd) || 0)),
      freeOverUsd: Math.min(1000000, Math.max(0, Number(data.freeOverUsd) || 0)),
      zones: normalizeDeliveryZonesInput(data.zones),
      note: typeof data.note === 'string' ? data.note : '',
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function subscribePublicDelivery(
  onData: (delivery: DeliveryConfig | null) => void
): Unsubscribe {
  const path = 'config/delivery';
  return onSnapshot(
    doc(db, 'config', 'delivery'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      onData({
        defaultFeeUsd: Math.min(100000, Math.max(0, Number(data.defaultFeeUsd) || 0)),
        freeOverUsd: Math.min(1000000, Math.max(0, Number(data.freeOverUsd) || 0)),
        zones: normalizeDeliveryZonesInput(data.zones),
        note: typeof data.note === 'string' ? data.note : '',
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : '',
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveAdminDelivery(
  delivery: DeliveryConfig
): Promise<DeliveryConfig> {
  const path = 'config/delivery';
  const cleanNote = (delivery.note || '').trim().slice(0, 500);
  const normalized: DeliveryConfig = {
    defaultFeeUsd: Math.min(100000, Math.max(0, Number(delivery.defaultFeeUsd) || 0)),
    freeOverUsd: Math.min(1000000, Math.max(0, Number(delivery.freeOverUsd) || 0)),
    zones: normalizeDeliveryZonesInput(delivery.zones),
    note: cleanNote,
    updatedAt: (
      delivery.updatedAt ||
      new Date().toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    ).slice(0, 60),
  };
  try {
    await setDoc(doc(db, 'config', 'delivery'), {
      ...stripUndefinedDeep(normalized),
      serverUpdatedAt: serverTimestamp(),
    });
    return normalized;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ==========================================
// 2. Public Gallery Artworks (Real-Time Sync)
// ==========================================

export function subscribePublicArtworks(
  onData: (artworks: GalleryArtwork[]) => void
): Unsubscribe {
  const path = 'artworks';
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: GalleryArtwork[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          id: String(d.id || docSnap.id),
          title: String(d.title || ''),
          clientName:
            typeof d.clientName === 'string' && d.clientName
              ? d.clientName
              : undefined,
          clientCity: String(d.clientCity || 'Kinshasa'),
          category: d.category as GalleryArtwork['category'],
          format: d.format as GalleryArtwork['format'],
          frame: d.frame as GalleryArtwork['frame'],
          dateLabel: String(d.dateLabel || ''),
          visualStyle: d.visualStyle as GalleryArtwork['visualStyle'],
          customImageUrl:
            typeof d.customImageUrl === 'string' ? d.customImageUrl : undefined,
          description: String(d.description || ''),
          testimonialQuote:
            typeof d.testimonialQuote === 'string' && d.testimonialQuote
              ? d.testimonialQuote
              : undefined,
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function publishAdminArtwork(
  artwork: GalleryArtwork
): Promise<GalleryArtwork> {
  const safeImageUrl = await compressDataUrlForFirestore(
    artwork.customImageUrl || artwork.fallbackImageUrl,
    720_000
  );
  if (!safeImageUrl) {
    throw new Error(
      'Image trop volumineuse ou illisible. Veuillez choisir une photo JPG/PNG standard.'
    );
  }

  const safeId = artwork.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `artworks/${safeId}`;
  const docPayload = stripUndefinedDeep({
    id: safeId,
    title: artwork.title.trim().slice(0, 160),
    clientName: artwork.clientName?.trim().slice(0, 100) || undefined,
    clientCity: (artwork.clientCity || 'Kinshasa').trim().slice(0, 100),
    category: artwork.category,
    format: artwork.format,
    frame: artwork.frame,
    dateLabel: artwork.dateLabel.slice(0, 60),
    visualStyle: artwork.visualStyle,
    customImageUrl: safeImageUrl,
    description: (artwork.description || '').trim().slice(0, 1000),
    testimonialQuote:
      artwork.testimonialQuote?.trim().slice(0, 600) || undefined,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'artworks', safeId), docPayload);
    return {
      ...artwork,
      id: safeId,
      customImageUrl: safeImageUrl,
      fallbackImageUrl: undefined,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateAdminArtworkTestimonial(
  artworkId: string,
  testimonialQuote: string
): Promise<void> {
  const safeId = artworkId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `artworks/${safeId}`;
  try {
    await updateDoc(doc(db, 'artworks', safeId), {
      testimonialQuote: testimonialQuote.trim().slice(0, 600),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAdminArtwork(artworkId: string): Promise<void> {
  const safeId = artworkId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `artworks/${safeId}`;
  try {
    await deleteDoc(doc(db, 'artworks', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ==========================================
// 2b. Hero Vitrine Atelier PortAlad Photos
// ==========================================

export function subscribePublicVitrine(
  onData: (items: VitrinePortrait[]) => void
): Unsubscribe {
  const path = 'vitrine';
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(24)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: VitrinePortrait[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const title = String(d.title || 'Portrait Atelier PortAlad');
        const mediaType = d.mediaType === 'video' ? 'video' : 'image';
        const posterUrl =
          typeof d.posterUrl === 'string' && d.posterUrl
            ? d.posterUrl
            : undefined;
        return {
          id: String(d.id || docSnap.id),
          src: String(d.src || ''),
          title,
          subtitle: String(d.subtitle || 'Réalisation encadrée PortAlad'),
          alt:
            typeof d.alt === 'string' && d.alt
              ? d.alt
              : `${title} — Atelier PortAlad`,
          mediaType,
          posterUrl,
          isDefault: false,
        };
      });
      onData(items.filter((item) => Boolean(item.src)));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function uploadAdminVitrineVideo(file: File): Promise<string> {
  if (file.size > 35 * 1024 * 1024) {
    throw new Error(
      'Vidéo trop volumineuse (max 35 Mo). Raccourcissez le Short ou compressez-le en MP4.'
    );
  }
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error(
      'Session propriétaire expirée. Veuillez vous reconnecter avec Google.'
    );
  }

  const mimeType = (file.type || 'video/mp4').split(';')[0].trim().toLowerCase();
  const resp = await fetch('/api/admin/vitrine-videos', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': mimeType || 'video/mp4',
      'x-video-mime': mimeType || 'video/mp4',
    },
    body: file,
  });

  const payload = (await resp.json().catch(() => ({}))) as {
    videoUrl?: string;
    error?: string;
  };
  if (!resp.ok || !payload.videoUrl) {
    throw new Error(
      payload.error || 'Impossible de téléverser la vidéo sur le serveur.'
    );
  }
  return payload.videoUrl;
}

export async function publishAdminVitrinePhoto(
  item: VitrinePortrait
): Promise<VitrinePortrait> {
  const mediaType = item.mediaType === 'video' ? 'video' : 'image';
  let safeSrc = '';
  let safePosterUrl: string | undefined;

  if (mediaType === 'video') {
    const trimmedSrc = item.src.trim().slice(0, 2000);
    if (
      !trimmedSrc.startsWith('/api/public/vitrine-videos/') &&
      !trimmedSrc.startsWith('https://') &&
      !trimmedSrc.startsWith('http://')
    ) {
      throw new Error(
        'Lien vidéo invalide. Importez un Short MP4/WebM/MOV ou collez un lien YouTube Shorts / MP4.'
      );
    }
    safeSrc = trimmedSrc;
    if (item.posterUrl && item.posterUrl.startsWith('data:image/')) {
      safePosterUrl = await compressDataUrlForFirestore(
        item.posterUrl,
        360_000
      );
    }
  } else {
    safeSrc = await compressDataUrlForFirestore(item.src, 720_000);
    if (!safeSrc) {
      throw new Error(
        'Image trop volumineuse ou illisible. Veuillez choisir une photo JPG/PNG standard.'
      );
    }
  }

  const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const cleanTitle = item.title.trim().slice(0, 120);
  const cleanSubtitle = (
    item.subtitle ||
    (mediaType === 'video'
      ? 'Short vidéo promo Atelier PortAlad'
      : 'Réalisation authentique Atelier PortAlad')
  )
    .trim()
    .slice(0, 160);
  const cleanAlt = (item.alt || `${cleanTitle} — Atelier PortAlad`)
    .trim()
    .slice(0, 200);

  const path = `vitrine/${safeId}`;
  const docPayload = stripUndefinedDeep({
    id: safeId,
    src: safeSrc,
    title: cleanTitle,
    subtitle: cleanSubtitle,
    alt: cleanAlt,
    mediaType,
    posterUrl: safePosterUrl || undefined,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(doc(db, 'vitrine', safeId), docPayload);
    return {
      id: safeId,
      src: safeSrc,
      title: cleanTitle,
      subtitle: cleanSubtitle,
      alt: cleanAlt,
      mediaType,
      posterUrl: safePosterUrl,
      isDefault: false,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteAdminVitrinePhoto(
  itemId: string,
  src?: string
): Promise<void> {
  const safeId = itemId.replace(/[^a-zA-Z0-9_-]/g, '');
  const path = `vitrine/${safeId}`;
  try {
    await deleteDoc(doc(db, 'vitrine', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }

  if (src && src.startsWith('/api/public/vitrine-videos/')) {
    try {
      const filename = src.slice('/api/public/vitrine-videos/'.length);
      const idToken = await auth.currentUser?.getIdToken();
      if (idToken && filename) {
        void fetch(`/api/admin/vitrine-videos/${encodeURIComponent(filename)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${idToken}` },
        });
      }
    } catch {
      // Non-blocking video cleanup
    }
  }
}

// ==========================================
// 2c. Platform Visit Tracking (Analytics)
// ==========================================

const VISIT_SESSION_KEY = 'portalad_visit_recorded_v1';
const VISITOR_KEY_STORAGE = 'portalad_visitor_id_v1';
const VISIT_DEVICE_RECORDED_KEY_V2 = 'portalad_visit_device_recorded_v2';
const VISIT_DEVICE_RECORDED_KEY_V3 = 'portalad_visit_device_recorded_v3';
const OWNER_DEVICE_STORAGE_KEY = 'portalad_owner_device_ui';

export function getStoredVisitorKey(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const existing = window.localStorage.getItem(VISITOR_KEY_STORAGE);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
  } catch {
    // Ignore storage read error
  }
  return null;
}

function getWebGlRendererSignature(): string {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl') ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return '';
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const vendor = String(
        gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || ''
      );
      const renderer = String(
        gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || ''
      );
      return `${vendor}|${renderer}`;
    }
    return String(gl.getParameter(gl.RENDERER) || '');
  } catch {
    return '';
  }
}

export async function computeDeviceFingerprintKey(): Promise<string> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'DEV_server_fallback';
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  const rawW = window.screen?.width || 0;
  const rawH = window.screen?.height || 0;
  const screenW = Math.min(rawW, rawH);
  const screenH = Math.max(rawW, rawH);
  const tz = (() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      return '';
    }
  })();

  const rawSignals = [
    nav.userAgent || '',
    nav.platform || '',
    `${screenW}x${screenH}x${window.screen?.colorDepth || 0}`,
    String(window.devicePixelRatio || 1),
    String(nav.hardwareConcurrency || 0),
    String(nav.deviceMemory || 0),
    String(nav.maxTouchPoints || 0),
    tz,
    nav.language || '',
    getWebGlRendererSignature(),
  ].join('||');

  try {
    if (window.crypto?.subtle) {
      const data = new TextEncoder().encode(rawSignals);
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      const hex = Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      return `DEV_${hex.slice(0, 28)}`;
    }
  } catch {
    // Fallback to pure JS SHA-256
  }
  return `DEV_${sha256FallbackHex(rawSignals).slice(0, 28)}`;
}

export function getLocalDayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalMonthKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function detectDeviceType(): VisitDeviceType {
  if (typeof navigator === 'undefined') return 'Ordinateur';
  const ua = navigator.userAgent || '';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua)) return 'Tablette';
  if (/Mobi|Android|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    return 'Mobile';
  }
  if (typeof window !== 'undefined' && window.innerWidth <= 767) {
    return 'Mobile';
  }
  return 'Ordinateur';
}

function detectSourceLabel(): string {
  if (typeof document === 'undefined' || !document.referrer) {
    return 'Accès direct';
  }
  try {
    const refHost = new URL(document.referrer).hostname.replace(/^www\./, '');
    if (
      typeof window !== 'undefined' &&
      refHost === window.location.hostname.replace(/^www\./, '')
    ) {
      return 'Navigation interne';
    }
    return refHost.slice(0, 100) || 'Accès direct';
  } catch {
    return 'Accès direct';
  }
}

export async function recordPlatformVisit(landingTab: string): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    // 1. Never count the owner / admin device
    if (
      window.localStorage.getItem(OWNER_DEVICE_STORAGE_KEY) === '1' ||
      auth.currentUser?.email?.toLowerCase() === ADMIN_EMAIL
    ) {
      return;
    }

    // 2. Never count the same device/browser more than once
    if (
      window.localStorage.getItem(VISIT_DEVICE_RECORDED_KEY_V3) === '1' ||
      window.localStorage.getItem(VISIT_DEVICE_RECORDED_KEY_V2) === '1' ||
      window.sessionStorage.getItem(VISIT_SESSION_KEY) === '1'
    ) {
      return;
    }

    // 3. If this device already had a legacy visitorKey from an earlier visit, mark recorded and skip
    const legacyVisitorKey = getStoredVisitorKey();
    if (legacyVisitorKey && legacyVisitorKey.startsWith('VIS_')) {
      try {
        window.localStorage.setItem(VISIT_DEVICE_RECORDED_KEY_V3, '1');
        window.sessionStorage.setItem(VISIT_SESSION_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      return;
    }

    // 4. Deterministic device/phone fingerprint: identical even across incognito, PWA, or cleared cache
    const deviceKey = await computeDeviceFingerprintKey();

    try {
      window.localStorage.setItem(VISITOR_KEY_STORAGE, deviceKey);
      window.localStorage.setItem(VISIT_DEVICE_RECORDED_KEY_V3, '1');
      window.sessionStorage.setItem(VISIT_SESSION_KEY, '1');
    } catch {
      // Ignore storage quota errors
    }

    const now = new Date();
    const dayKey = getLocalDayKey(now);
    const monthKey = getLocalMonthKey(now);
    const createdAtLabel = now
      .toLocaleString('fr-FR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
      .slice(0, 60);

    const payload = {
      id: deviceKey,
      visitorKey: deviceKey,
      isReturning: false,
      isOwnerDevice: false,
      dayKey,
      monthKey,
      deviceType: detectDeviceType(),
      sourceLabel: detectSourceLabel(),
      landingTab: (landingTab || 'accueil').slice(0, 40),
      language: ((typeof navigator !== 'undefined' && navigator.language) || 'fr')
        .slice(0, 20),
      createdAtLabel,
      createdAt: serverTimestamp(),
    };

    // Firestore rules only allow non-admin `create` (no `update`), so an already-recorded phone
    // will never create a second document even if localStorage was wiped.
    await setDoc(doc(db, 'visits', deviceKey), payload);
  } catch {
    // Non-blocking: visit analytics never interrupts platform usage
  }
}

export async function markOwnerDeviceExcluded(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  try {
    const deviceKey = await computeDeviceFingerprintKey();
    try {
      window.localStorage.setItem(OWNER_DEVICE_STORAGE_KEY, '1');
      window.localStorage.setItem(VISIT_DEVICE_RECORDED_KEY_V3, '1');
    } catch {
      // Ignore storage errors
    }

    const ref = doc(db, 'visits', deviceKey);
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const data = existingSnap.data() as Record<string, unknown>;
      if (!data.isOwnerDevice) {
        await updateDoc(ref, { isOwnerDevice: true });
      }
    } else {
      const now = new Date();
      await setDoc(ref, {
        id: deviceKey,
        visitorKey: deviceKey,
        isReturning: false,
        isOwnerDevice: true,
        dayKey: getLocalDayKey(now),
        monthKey: getLocalMonthKey(now),
        deviceType: detectDeviceType(),
        sourceLabel: 'Appareil administrateur',
        landingTab: 'admin',
        language: ((typeof navigator !== 'undefined' && navigator.language) || 'fr')
          .slice(0, 20),
        createdAtLabel: now
          .toLocaleString('fr-FR', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })
          .slice(0, 60),
        createdAt: serverTimestamp(),
      });
    }
    return deviceKey;
  } catch {
    return null;
  }
}

export async function cleanupDuplicateAndOwnerVisits(
  ownerKeys: Array<string | null | undefined>
): Promise<{ removedCount: number }> {
  const path = 'visits';
  try {
    const ownerKeySet = new Set(
      ownerKeys.filter((k): k is string => Boolean(k && k.trim()))
    );
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'asc'), limit(500))
    );
    const seenKeys = new Set<string>();
    const refsToDelete = [];

    for (const docSnap of snap.docs) {
      const data = docSnap.data() as Record<string, unknown>;
      const vKey = String(data.visitorKey || '').trim();
      const isExcluded = Boolean(data.isOwnerDevice);

      // Keep excluded sentinel documents so those devices can never re-register in incognito
      if (isExcluded) {
        if (vKey) seenKeys.add(vKey);
        continue;
      }

      // Delete legacy non-sentinel docs matching owner keys
      if (vKey && ownerKeySet.has(vKey)) {
        refsToDelete.push(docSnap.ref);
        continue;
      }

      if (vKey) {
        if (seenKeys.has(vKey)) {
          refsToDelete.push(docSnap.ref);
          continue;
        }
        seenKeys.add(vKey);
      }
    }

    for (let i = 0; i < refsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refsToDelete.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    return { removedCount: refsToDelete.length };
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function excludeOrDeleteAdminVisitDoc(visitId: string): Promise<void> {
  const path = `visits/${visitId}`;
  try {
    if (visitId.startsWith('DEV_')) {
      await updateDoc(doc(db, 'visits', visitId), { isOwnerDevice: true });
    } else {
      await deleteDoc(doc(db, 'visits', visitId));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function resetExternalAdminVisits(): Promise<void> {
  const path = 'visits';
  try {
    const snap = await getDocs(query(collection(db, path), limit(500)));
    const refsToDelete = snap.docs
      .filter((docSnap) => !Boolean((docSnap.data() as Record<string, unknown>).isOwnerDevice))
      .map((docSnap) => docSnap.ref);

    for (let i = 0; i < refsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refsToDelete.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchAdminVisitCounts(): Promise<{
  totalVisits: number;
  todayVisits: number;
  monthVisits: number;
}> {
  const path = 'visits';
  const todayKey = getLocalDayKey();
  const monthKey = getLocalMonthKey();
  try {
    const visitsCol = collection(db, path);
    const [totalSnap, todaySnap, monthSnap, excludedSnap] = await Promise.all([
      getCountFromServer(visitsCol),
      getCountFromServer(query(visitsCol, where('dayKey', '==', todayKey))),
      getCountFromServer(query(visitsCol, where('monthKey', '==', monthKey))),
      getDocs(query(visitsCol, where('isOwnerDevice', '==', true), limit(100))),
    ]);

    let excludedTotal = 0;
    let excludedToday = 0;
    let excludedMonth = 0;
    for (const dSnap of excludedSnap.docs) {
      const d = dSnap.data() as Record<string, unknown>;
      excludedTotal += 1;
      if (String(d.dayKey || '') === todayKey) excludedToday += 1;
      if (String(d.monthKey || '') === monthKey) excludedMonth += 1;
    }

    return {
      totalVisits: Math.max(0, totalSnap.data().count - excludedTotal),
      todayVisits: Math.max(0, todaySnap.data().count - excludedToday),
      monthVisits: Math.max(0, monthSnap.data().count - excludedMonth),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export function subscribeRecentVisitsForAdmin(
  onData: (visits: PlatformVisitRecord[]) => void
): Unsubscribe {
  const path = 'visits';
  const q = query(
    collection(db, path),
    orderBy('createdAt', 'desc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const records: PlatformVisitRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const device = d.deviceType;
        const deviceType: VisitDeviceType =
          device === 'Mobile' || device === 'Tablette' || device === 'Ordinateur'
            ? device
            : 'Ordinateur';
        return {
          id: String(d.id || docSnap.id),
          visitorKey: String(d.visitorKey || ''),
          isReturning: Boolean(d.isReturning),
          isOwnerDevice: Boolean(d.isOwnerDevice),
          dayKey: String(d.dayKey || ''),
          monthKey: String(d.monthKey || ''),
          deviceType,
          sourceLabel: String(d.sourceLabel || 'Accès direct'),
          landingTab: String(d.landingTab || 'accueil'),
          language: String(d.language || 'fr'),
          createdAtLabel: String(d.createdAtLabel || ''),
        };
      });
      onData(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

// ==========================================
// 3. Client Profiles (Phone + Name Identity)
// ==========================================

function sha256FallbackHex(asciiInput: string): string {
  const bytes = new TextEncoder().encode(asciiInput);
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ];
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));
  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const s0 =
        rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 =
        rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return H.map((x) => x.toString(16).padStart(8, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(input);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback to JS SHA-256
  }
  return sha256FallbackHex(input);
}

export function normalizePhoneDigitsForKey(whatsapp: string): string {
  const formatted = formatPhoneForSubmit(whatsapp) || whatsapp;
  return formatted.replace(/[^0-9]/g, '');
}

export function normalizeNameForKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function deriveClientUserId(
  whatsapp: string,
  nom: string
): Promise<string> {
  const phoneDigits = normalizePhoneDigitsForKey(whatsapp);
  const normNom = normalizeNameForKey(nom);
  const hash = await sha256Hex(`portalad-client-v1:${phoneDigits}:${normNom}`);
  return `USR_${hash.slice(0, 36)}`;
}

async function deriveCandidateClientUserIds(
  whatsapp: string,
  nomInput: string
): Promise<string[]> {
  const normFull = normalizeNameForKey(nomInput);
  if (!normFull) return [];
  const nameCandidates: string[] = [normFull];
  const tokens = normFull.split(' ').filter((part) => part.length >= 2);
  for (const token of tokens) {
    if (!nameCandidates.includes(token)) {
      nameCandidates.push(token);
    }
  }

  const ids = await Promise.all(
    nameCandidates.map((candidateNom) => deriveClientUserId(whatsapp, candidateNom))
  );
  return Array.from(new Set(ids));
}

export async function fetchClientUserProfile(
  uid: string
): Promise<UserProfile | null> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeUid) return null;
  const path = `users/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    return {
      id: String(d.id || safeUid),
      nom: String(d.nom || ''),
      prenom: String(d.prenom || ''),
      adresseReelle: String(d.adresseReelle || ''),
      whatsapp: String(d.whatsapp || ''),
      telegramUsername:
        typeof d.telegramUsername === 'string' && d.telegramUsername
          ? d.telegramUsername
          : undefined,
      createdAt: String(d.createdAtLabel || ''),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function loginClientByPhoneAndName(
  whatsapp: string,
  nomInput: string
): Promise<UserProfile | null> {
  const candidateIds = await deriveCandidateClientUserIds(whatsapp, nomInput);
  for (const candidateId of candidateIds) {
    const profile = await fetchClientUserProfile(candidateId);
    if (profile) {
      return profile;
    }
  }
  return null;
}

export async function saveClientUserProfile(
  uid: string,
  profile: UserProfile
): Promise<UserProfile> {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `users/${safeUid}`;
  const docRef = doc(db, 'users', safeUid);
  const cleanWhatsapp = (
    formatPhoneForSubmit(profile.whatsapp) || profile.whatsapp
  )
    .trim()
    .slice(0, 32);
  try {
    const existingSnap = await getDoc(docRef);
    const createdLabel =
      (existingSnap.exists()
        ? (existingSnap.data().createdAtLabel as string)
        : profile.createdAt) || new Date().toLocaleDateString('fr-FR');

    const payload = stripUndefinedDeep({
      id: safeUid,
      uid: safeUid,
      nom: profile.nom.trim().slice(0, 100),
      prenom: profile.prenom.trim().slice(0, 100),
      adresseReelle: profile.adresseReelle.trim().slice(0, 300),
      whatsapp: cleanWhatsapp,
      telegramUsername:
        profile.telegramUsername?.trim().slice(0, 80) || undefined,
      createdAtLabel: createdLabel.slice(0, 60),
      createdAt: existingSnap.exists()
        ? existingSnap.data().createdAt
        : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(docRef, payload);
    return {
      ...profile,
      id: safeUid,
      whatsapp: cleanWhatsapp,
      createdAt: createdLabel,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function registerOrRecognizeClientUser(
  profile: UserProfile
): Promise<{ user: UserProfile; recognizedExisting: boolean }> {
  const userId = await deriveClientUserId(profile.whatsapp, profile.nom);
  const docRef = doc(db, 'users', userId);
  let existedBefore = false;
  try {
    const snap = await getDoc(docRef);
    existedBefore = snap.exists();
  } catch {
    existedBefore = false;
  }
  const savedUser = await saveClientUserProfile(userId, {
    ...profile,
    id: userId,
  });
  return { user: savedUser, recognizedExisting: existedBefore };
}

// ==========================================
// 4. Client & Admin Orders
// ==========================================

function extractCreatedAtMillis(d: Record<string, unknown>): number {
  const ts = d.createdAt;
  if (ts instanceof Timestamp) {
    return ts.toMillis();
  }
  if (
    ts &&
    typeof ts === 'object' &&
    'toMillis' in ts &&
    typeof (ts as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function mapOrderSnapshot(docSnap: {
  id: string;
  data: () => Record<string, unknown>;
}): ConfirmedOrder {
  const d = docSnap.data();
  const rawUser = (d.user || {}) as UserProfile;
  const normalizedUser: UserProfile = {
    ...rawUser,
    id: String(rawUser.id || d.ownerUid || ''),
  };
  return {
    orderNumber: String(d.orderNumber || docSnap.id),
    createdAt: String(d.createdAtLabel || ''),
    estimatedDeliveryDate: String(d.estimatedDeliveryDate || ''),
    hdVerifiedStatus:
      (d.hdVerifiedStatus as ConfirmedOrder['hdVerifiedStatus']) || 'optimal',
    hdRecommendationNote: String(d.hdRecommendationNote || ''),
    user: normalizedUser,
    creationType: d.creationType as ConfirmedOrder['creationType'],
    colorStyle:
      typeof d.colorStyle === 'string' ? d.colorStyle : undefined,
    customColorNote:
      typeof d.customColorNote === 'string' ? d.customColorNote : undefined,
    sizeCode: d.sizeCode as ConfirmedOrder['sizeCode'],
    customWidthMm:
      typeof d.customWidthMm === 'number' ? d.customWidthMm : undefined,
    customHeightMm:
      typeof d.customHeightMm === 'number' ? d.customHeightMm : undefined,
    dimensionsLabel: String(d.dimensionsLabel || ''),
    frameId: d.frameId as ConfirmedOrder['frameId'],
    frameName: String(d.frameName || ''),
    quantity: Number(d.quantity) || 1,
    unitPriceUsd: Number(d.unitPriceUsd) || 0,
    deliveryFeeUsd:
      typeof d.deliveryFeeUsd === 'number' ? d.deliveryFeeUsd : undefined,
    deliveryZoneName:
      typeof d.deliveryZoneName === 'string' && d.deliveryZoneName
        ? d.deliveryZoneName
        : undefined,
    totalPriceUsd: Number(d.totalPriceUsd) || 0,
    sourceFileName: String(d.sourceFileName || ''),
    sourceImageUrl:
      typeof d.sourceImageUrl === 'string' ? d.sourceImageUrl : '',
    imageWidthPx:
      typeof d.imageWidthPx === 'number' ? d.imageWidthPx : null,
    imageHeightPx:
      typeof d.imageHeightPx === 'number' ? d.imageHeightPx : null,
    fileSizeBytes:
      typeof d.fileSizeBytes === 'number' ? d.fileSizeBytes : null,
    requestedDeliveryDate:
      typeof d.requestedDeliveryDate === 'string'
        ? d.requestedDeliveryDate
        : undefined,
    status: (d.status as OrderStatus) || 'En attente',
    enRouteAt: typeof d.enRouteAt === 'string' ? d.enRouteAt : undefined,
    enRouteChannel:
      d.enRouteChannel === 'WhatsApp' || d.enRouteChannel === 'Telegram'
        ? d.enRouteChannel
        : undefined,
    enRouteMessage:
      typeof d.enRouteMessage === 'string' ? d.enRouteMessage : undefined,
    deliveryInvoice:
      d.deliveryInvoice && typeof d.deliveryInvoice === 'object'
        ? (d.deliveryInvoice as DeliveryInvoice)
        : undefined,
    updatedAt:
      typeof d.updatedAtLabel === 'string' ? d.updatedAtLabel : undefined,
    notes: typeof d.notes === 'string' ? d.notes : '',
  };
}

function sortDocsNewestFirst<
  T extends { id: string; data: () => Record<string, unknown> },
>(docs: T[]): ConfirmedOrder[] {
  return [...docs]
    .sort((a, b) => {
      const diff =
        extractCreatedAtMillis(b.data()) - extractCreatedAtMillis(a.data());
      if (diff !== 0) return diff;
      return b.id.localeCompare(a.id);
    })
    .map(mapOrderSnapshot);
}

export function subscribeClientOrders(
  userId: string,
  onData: (orders: ConfirmedOrder[]) => void
): Unsubscribe {
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeUserId) {
    onData([]);
    return () => {};
  }
  const path = `users/${safeUserId}/orders`;
  const q = query(collection(db, 'users', safeUserId, 'orders'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(sortDocsNewestFirst(snapshot.docs));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllOrdersForAdmin(
  onData: (orders: ConfirmedOrder[]) => void
): Unsubscribe {
  const path = 'orders (collectionGroup)';
  const q = query(collectionGroup(db, 'orders'), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(sortDocsNewestFirst(snapshot.docs));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createClientOrder(
  userId: string,
  order: ConfirmedOrder
): Promise<ConfirmedOrder> {
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const safeOrderNumber = order.orderNumber
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  const path = `users/${safeUserId}/orders/${safeOrderNumber}`;
  const compressedPreview = await compressDataUrlForFirestore(
    order.sourceImageUrl,
    560_000
  );

  const payload = stripUndefinedDeep({
    orderNumber: safeOrderNumber,
    ownerUid: safeUserId,
    createdAtLabel: (order.createdAt || new Date().toLocaleDateString('fr-FR')).slice(0, 60),
    estimatedDeliveryDate: (order.estimatedDeliveryDate || '').slice(0, 80),
    hdVerifiedStatus: order.hdVerifiedStatus,
    hdRecommendationNote: (order.hdRecommendationNote || '').slice(0, 400),
    user: stripUndefinedDeep({
      ...order.user,
      id: safeUserId,
      createdAt:
        (order.user.createdAt || new Date().toLocaleDateString('fr-FR')).slice(0, 60),
      uid: safeUserId,
    }),
    creationType: order.creationType,
    colorStyle: order.colorStyle,
    customColorNote: order.customColorNote?.trim().slice(0, 200) || undefined,
    sizeCode: order.sizeCode,
    customWidthMm: order.customWidthMm,
    customHeightMm: order.customHeightMm,
    dimensionsLabel: order.dimensionsLabel.slice(0, 140),
    frameId: order.frameId,
    frameName: order.frameName.slice(0, 120),
    quantity: Math.max(1, Math.min(500, Math.round(order.quantity || 1))),
    unitPriceUsd: Number(order.unitPriceUsd) || 0,
    deliveryFeeUsd:
      typeof order.deliveryFeeUsd === 'number'
        ? Math.max(0, Number(order.deliveryFeeUsd))
        : 0,
    deliveryZoneName:
      order.deliveryZoneName?.trim().slice(0, 120) || undefined,
    totalPriceUsd: Number(order.totalPriceUsd) || 0,
    sourceFileName: (order.sourceFileName || 'photo_client.jpg').slice(0, 200),
    sourceImageUrl: compressedPreview || undefined,
    imageWidthPx:
      typeof order.imageWidthPx === 'number' ? order.imageWidthPx : undefined,
    imageHeightPx:
      typeof order.imageHeightPx === 'number' ? order.imageHeightPx : undefined,
    fileSizeBytes:
      typeof order.fileSizeBytes === 'number' ? order.fileSizeBytes : undefined,
    requestedDeliveryDate:
      order.requestedDeliveryDate?.slice(0, 60) || undefined,
    status: 'En attente' as OrderStatus,
    notes: (order.notes || '').slice(0, 1000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await setDoc(
      doc(db, 'users', safeUserId, 'orders', safeOrderNumber),
      payload
    );
    return {
      ...order,
      orderNumber: safeOrderNumber,
      user: {
        ...order.user,
        id: safeUserId,
      },
      status: 'En attente',
      sourceImageUrl: compressedPreview || order.sourceImageUrl,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateClientOrder(
  userId: string,
  order: ConfirmedOrder
): Promise<ConfirmedOrder> {
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const safeOrderNumber = order.orderNumber
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  const path = `users/${safeUserId}/orders/${safeOrderNumber}`;
  const compressedPreview = await compressDataUrlForFirestore(
    order.sourceImageUrl,
    560_000
  );
  const updatedAtLabel = new Date().toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const patch = stripUndefinedDeep({
    creationType: order.creationType,
    colorStyle: order.colorStyle,
    customColorNote: order.customColorNote?.trim().slice(0, 200) || '',
    sizeCode: order.sizeCode,
    customWidthMm: order.customWidthMm,
    customHeightMm: order.customHeightMm,
    dimensionsLabel: order.dimensionsLabel.slice(0, 140),
    frameId: order.frameId,
    frameName: order.frameName.slice(0, 120),
    quantity: Math.max(1, Math.min(500, Math.round(order.quantity || 1))),
    unitPriceUsd: Number(order.unitPriceUsd) || 0,
    deliveryFeeUsd:
      typeof order.deliveryFeeUsd === 'number'
        ? Math.max(0, Number(order.deliveryFeeUsd))
        : 0,
    deliveryZoneName: order.deliveryZoneName?.trim().slice(0, 120) || '',
    totalPriceUsd: Number(order.totalPriceUsd) || 0,
    sourceFileName: (order.sourceFileName || 'photo_client.jpg').slice(0, 200),
    sourceImageUrl: compressedPreview || '',
    imageWidthPx:
      typeof order.imageWidthPx === 'number' ? order.imageWidthPx : undefined,
    imageHeightPx:
      typeof order.imageHeightPx === 'number' ? order.imageHeightPx : undefined,
    fileSizeBytes:
      typeof order.fileSizeBytes === 'number' ? order.fileSizeBytes : undefined,
    requestedDeliveryDate: order.requestedDeliveryDate?.slice(0, 60) || '',
    updatedAtLabel,
    notes: (order.notes || '').slice(0, 1000),
    updatedAt: serverTimestamp(),
  });

  try {
    await updateDoc(
      doc(db, 'users', safeUserId, 'orders', safeOrderNumber),
      patch
    );
    return {
      ...order,
      orderNumber: safeOrderNumber,
      sourceImageUrl: compressedPreview || order.sourceImageUrl,
      updatedAt: updatedAtLabel,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function adminUpdateOrderDoc(
  ownerUid: string,
  orderNumber: string,
  updates: {
    status: OrderStatus;
    deliveryInvoice?: DeliveryInvoice;
    enRouteAt?: string;
    enRouteChannel?: 'WhatsApp' | 'Telegram';
    enRouteMessage?: string;
  }
): Promise<void> {
  const safeOwnerUid = (ownerUid || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeOrderNumber = orderNumber.replace(/[^a-zA-Z0-9_-]/g, '');
  const payload = stripUndefinedDeep({
    ...updates,
    updatedAt: serverTimestamp(),
  });

  if (safeOwnerUid) {
    const nestedRef = doc(db, 'users', safeOwnerUid, 'orders', safeOrderNumber);
    const nestedPath = `users/${safeOwnerUid}/orders/${safeOrderNumber}`;
    try {
      const snap = await getDoc(nestedRef);
      if (snap.exists()) {
        await updateDoc(nestedRef, payload);
        return;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, nestedPath);
    }
  }

  const legacyPath = `orders/${safeOrderNumber}`;
  try {
    await updateDoc(doc(db, 'orders', safeOrderNumber), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, legacyPath);
  }
}

export async function deleteOrderDoc(
  ownerUid: string,
  orderNumber: string
): Promise<void> {
  const safeOwnerUid = (ownerUid || '').replace(/[^a-zA-Z0-9_-]/g, '');
  const safeOrderNumber = orderNumber.replace(/[^a-zA-Z0-9_-]/g, '');

  if (safeOwnerUid) {
    const nestedRef = doc(db, 'users', safeOwnerUid, 'orders', safeOrderNumber);
    const nestedPath = `users/${safeOwnerUid}/orders/${safeOrderNumber}`;
    try {
      const snap = await getDoc(nestedRef);
      if (snap.exists()) {
        await deleteDoc(nestedRef);
        return;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, nestedPath);
    }
  }

  const legacyPath = `orders/${safeOrderNumber}`;
  try {
    await deleteDoc(doc(db, 'orders', safeOrderNumber));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, legacyPath);
  }
}
