import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  generateVAPIDKeys,
  sendNotification,
  setVapidDetails,
} from 'web-push';
import type {
  ConfirmedOrder,
  DashboardContacts,
  DeliveryInvoice,
  FrameTypeId,
  GalleryArtwork,
  OrderStatus,
  PricingConfig,
  SizeCode,
  UserProfile,
} from './src/types/portalad.ts';

const DEFAULT_SERVER_CONTACTS: DashboardContacts = {
  numero: '',
  email: '',
  siteInternet: '',
  groupeLien: '',
  groupePlateforme: 'WhatsApp',
  chaineWhatsapp: '',
  updatedAt: '',
};

const DEFAULT_SERVER_PRICING: PricingConfig = {
  dimensions: [
    {
      code: 'A1' as SizeCode,
      label: 'A1 — Format Monumental',
      dimensionsMm: '594 × 841 mm',
      widthMm: 594,
      heightMm: 841,
      basePriceUsd: 0,
      recommendedMinPx: '3508 × 4967 px (300 DPI)',
      leadDays: 6,
      usageNote: 'Idéal pour salon principal, hall d’entreprise ou grande œuvre murale.',
    },
    {
      code: 'A2' as SizeCode,
      label: 'A2 — Grand Format Exposition',
      dimensionsMm: '420 × 594 mm',
      widthMm: 420,
      heightMm: 594,
      basePriceUsd: 0,
      recommendedMinPx: '2480 × 3508 px (300 DPI)',
      leadDays: 5,
      usageNote: 'Format vedette des portraits royaux et affiches de prestige.',
    },
    {
      code: 'A3' as SizeCode,
      label: 'A3 — Format Galerie',
      dimensionsMm: '297 × 420 mm',
      widthMm: 297,
      heightMm: 420,
      basePriceUsd: 0,
      recommendedMinPx: '1754 × 2480 px (300 DPI)',
      leadDays: 4,
      usageNote: 'Parfait pour bureau, studio créatif ou composition murale.',
    },
    {
      code: 'A4' as SizeCode,
      label: 'A4 — Format Classique',
      dimensionsMm: '210 × 297 mm',
      widthMm: 210,
      heightMm: 297,
      basePriceUsd: 0,
      recommendedMinPx: '1240 × 1754 px (300 DPI)',
      leadDays: 3,
      usageNote: 'Format polyvalent pour portrait cadeau et encadrement de table.',
    },
    {
      code: 'A5' as SizeCode,
      label: 'A5 — Format Bureau',
      dimensionsMm: '148 × 210 mm',
      widthMm: 148,
      heightMm: 210,
      basePriceUsd: 0,
      recommendedMinPx: '874 × 1240 px (300 DPI)',
      leadDays: 3,
      usageNote: 'Élégant sur un bureau, une bibliothèque ou un chevet.',
    },
    {
      code: 'A6' as SizeCode,
      label: 'A6 — Format Carte d’Art',
      dimensionsMm: '105 × 148 mm',
      widthMm: 105,
      heightMm: 148,
      basePriceUsd: 0,
      recommendedMinPx: '620 × 874 px (300 DPI)',
      leadDays: 2,
      usageNote: 'Format compact pour coffret souvenir et tirage collection.',
    },
    {
      code: 'A7' as SizeCode,
      label: 'A7 — Format Poche & Souvenir',
      dimensionsMm: '74 × 105 mm',
      widthMm: 74,
      heightMm: 105,
      basePriceUsd: 0,
      recommendedMinPx: '437 × 620 px (300 DPI)',
      leadDays: 2,
      usageNote: 'Miniature de précision ou tirage portrait de poche.',
    },
    {
      code: 'CUSTOM' as SizeCode,
      label: 'Sur mesure — Dimensions personnalisées (etc.)',
      dimensionsMm: 'Largeur × Hauteur personnalisée',
      widthMm: 500,
      heightMm: 700,
      basePriceUsd: 0,
      recommendedMinPx: 'Minimum 300 DPI recommandé',
      leadDays: 7,
      usageNote: 'Définissez vos propres millimètres selon votre espace mural.',
    },
  ],
  frames: [
    {
      id: 'bois-noble' as FrameTypeId,
      name: 'Cadre Classique Bois Noble',
      subtitle: 'Noyer massif verni avec moulure biseautée',
      material: 'Bois de noyer traité',
      supplementUsd: 0,
      leadExtraDays: 1,
    },
    {
      id: 'alu-noir' as FrameTypeId,
      name: 'Cadre Galerie Aluminium Noir',
      subtitle: 'Profilé fin architectural anodisé mat',
      material: 'Aluminium brossé noir',
      supplementUsd: 0,
      leadExtraDays: 1,
    },
    {
      id: 'dore-royal' as FrameTypeId,
      name: 'Cadre Prestige Doré Royal',
      subtitle: 'Finition dorée satinée pour portraits d’apparat',
      material: 'Laiton & bois sculpté',
      supplementUsd: 0,
      leadExtraDays: 2,
    },
    {
      id: 'passe-partout' as FrameTypeId,
      name: 'Sous Verre & Passe-Partout',
      subtitle: 'Verre anti-reflet avec marie-louise musée blanche',
      material: 'Verre minéral + carton pH neutre',
      supplementUsd: 0,
      leadExtraDays: 1,
    },
    {
      id: 'toile-tendue' as FrameTypeId,
      name: 'Châssis Toile Tendue (Sans Cadre)',
      subtitle: 'Toile coton 380 g/m² tendue sur châssis bois 38 mm',
      material: 'Toile beaux-arts coton',
      supplementUsd: 0,
      leadExtraDays: 1,
    },
    {
      id: 'caisse-americaine' as FrameTypeId,
      name: 'Cadre Flottant Caisse Américaine',
      subtitle: 'Effet suspendu professionnel pour œuvres d’art',
      material: 'Chêne noirci & joint creux',
      supplementUsd: 0,
      leadExtraDays: 2,
    },
  ],
  customBaseUsd: 0,
  customPerM2Usd: 0,
  updatedAt: '',
};

interface StoredOrder extends ConfirmedOrder {
  storedPhotoFilename: string;
  storedPhotoMime: string;
}

interface StoredPushSubscription {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
  createdAt: string;
}

interface StoreState {
  adminPinHash: string | null;
  adminPinSalt: string | null;
  contacts: DashboardContacts;
  pricing: PricingConfig;
  artworks: GalleryArtwork[];
  users: UserProfile[];
  orders: StoredOrder[];
  vapidKeys?: {
    publicKey: string;
    privateKey: string;
  };
  pushSubscriptions: StoredPushSubscription[];
}

function resolveWritableDataDir(): string {
  const candidates = [
    path.resolve(process.cwd(), '.portalad-data'),
    path.join(os.tmpdir(), 'portalad-data'),
  ];
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try next writable directory
    }
  }
  return path.join(os.tmpdir(), 'portalad-data');
}

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = resolveWritableDataDir();
const ORDER_UPLOADS_DIR = path.join(DATA_DIR, 'order-photos');
const GALLERY_UPLOADS_DIR = path.join(DATA_DIR, 'gallery-photos');
const VITRINE_VIDEOS_DIR = path.join(DATA_DIR, 'vitrine-videos');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

try {
  fs.mkdirSync(ORDER_UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(GALLERY_UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(VITRINE_VIDEOS_DIR, { recursive: true });
} catch (err) {
  console.warn('PortAlad data directory creation warning:', err);
}

function loadStore(): StoreState {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreState>;
      return {
        adminPinHash: parsed.adminPinHash ?? null,
        adminPinSalt: parsed.adminPinSalt ?? null,
        contacts: parsed.contacts ?? DEFAULT_SERVER_CONTACTS,
        pricing: parsed.pricing ?? DEFAULT_SERVER_PRICING,
        artworks: Array.isArray(parsed.artworks) ? parsed.artworks : [],
        users: Array.isArray(parsed.users) ? parsed.users : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        vapidKeys:
          parsed.vapidKeys &&
          typeof parsed.vapidKeys.publicKey === 'string' &&
          typeof parsed.vapidKeys.privateKey === 'string'
            ? parsed.vapidKeys
            : undefined,
        pushSubscriptions: Array.isArray(parsed.pushSubscriptions)
          ? parsed.pushSubscriptions
          : [],
      };
    }
  } catch (err) {
    console.error('Failed to load PortAlad store:', err);
  }
  return {
    adminPinHash: null,
    adminPinSalt: null,
    contacts: DEFAULT_SERVER_CONTACTS,
    pricing: DEFAULT_SERVER_PRICING,
    artworks: [],
    users: [],
    orders: [],
    pushSubscriptions: [],
  };
}

let store: StoreState = loadStore();

function saveStore(): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.warn('Failed to persist PortAlad store:', err);
  }
}

function ensureVapidKeys(): { publicKey: string; privateKey: string } {
  if (!store.vapidKeys?.publicKey || !store.vapidKeys?.privateKey) {
    store.vapidKeys = generateVAPIDKeys();
    saveStore();
  }
  setVapidDetails(
    'mailto:contact@portalad.art',
    store.vapidKeys.publicKey,
    store.vapidKeys.privateKey
  );
  return store.vapidKeys;
}

async function broadcastNewArtworkPush(artwork: GalleryArtwork): Promise<void> {
  if (store.pushSubscriptions.length === 0) return;
  try {
    ensureVapidKeys();
  } catch (err) {
    console.error('Failed to initialize VAPID keys:', err);
    return;
  }

  const payload = JSON.stringify({
    title: 'Nouvelle réalisation PortAlad',
    body: `« ${artwork.title} » vient d’être publiée sur la vitrine. Voulez-vous voir la nouvelle publication ?`,
    url: '/#clients-servis',
    artworkId: artwork.id,
  });

  const expiredEndpoints = new Set<string>();
  await Promise.allSettled(
    store.pushSubscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            expirationTime: sub.expirationTime ?? null,
            keys: sub.keys,
          },
          payload
        );
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' &&
          err !== null &&
          'statusCode' in err &&
          typeof (err as { statusCode?: number }).statusCode === 'number'
            ? (err as { statusCode: number }).statusCode
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredEndpoints.add(sub.endpoint);
        }
      }
    })
  );

  if (expiredEndpoints.size > 0) {
    store.pushSubscriptions = store.pushSubscriptions.filter(
      (sub) => !expiredEndpoints.has(sub.endpoint)
    );
    saveStore();
  }
}

const activeAdminTokens = new Map<string, number>();
const TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

function issueAdminToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  activeAdminTokens.set(token, Date.now() + TOKEN_TTL_MS);
  return token;
}

function isTokenValid(token: string | undefined): boolean {
  if (!token) return false;
  const expires = activeAdminTokens.get(token);
  if (!expires) return false;
  if (Date.now() > expires) {
    activeAdminTokens.delete(token);
    return false;
  }
  return true;
}

function hashPin(pin: string, salt: string): string {
  return crypto.scryptSync(pin, salt, 64).toString('hex');
}

function verifyPin(pin: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPin(pin, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function verifyEnvPasscode(pin: string, expectedPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(pin, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expectedPasscode, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

function extractAdminToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.length > 0) {
    return queryToken;
  }
  return undefined;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractAdminToken(req);
  if (!isTokenValid(token)) {
    res.status(401).json({ error: 'Accès administrateur requis.' });
    return;
  }
  next();
}

function sanitizeFilename(name: string): string {
  const base = path.basename(name || 'photo_hd.png');
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100) || 'photo_hd.png';
}

async function verifyFirebaseAdminBearer(
  req: Request,
  res: Response
): Promise<boolean> {
  const authHeader = req.headers.authorization || '';
  const idToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : '';
  if (!idToken) {
    res.status(401).json({ error: 'Jeton Firebase requis.' });
    return false;
  }

  try {
    const fbConfigPath = path.resolve(
      process.cwd(),
      'firebase-applet-config.json'
    );
    const fbConfig = JSON.parse(fs.readFileSync(fbConfigPath, 'utf8')) as {
      apiKey?: string;
    };
    if (!fbConfig.apiKey) {
      res.status(500).json({ error: 'Configuration Firebase introuvable.' });
      return false;
    }

    const verifyResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        fbConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!verifyResp.ok) {
      res.status(401).json({ error: 'Session Firebase invalide.' });
      return false;
    }

    const verifyData = (await verifyResp.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const verifiedUser = verifyData.users?.[0];
    if (
      !verifiedUser ||
      verifiedUser.email?.toLowerCase() !== 'aladrinnkashama9@gmail.com' ||
      verifiedUser.emailVerified !== true
    ) {
      res.status(403).json({ error: 'Accès réservé au propriétaire PortAlad.' });
      return false;
    }

    return true;
  } catch {
    res.status(500).json({ error: 'Erreur lors de la vérification Firebase.' });
    return false;
  }
}

function parseDataUrlImage(dataUrl: string): { mime: string; buffer: Buffer; ext: string } | null {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+)(?:;[^,]*)?;base64,([A-Za-z0-9+/=\s]+)$/.exec(
    dataUrl.trim()
  );
  if (!match) return null;
  const mime = match[1].toLowerCase();
  const allowed: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/tiff': 'tiff',
  };
  const ext = allowed[mime];
  if (!ext) return null;
  const buffer = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (buffer.length === 0 || buffer.length > 35 * 1024 * 1024) {
    return null;
  }
  return { mime, buffer, ext };
}

function serializeOrderForAdmin(order: StoredOrder): ConfirmedOrder {
  const { storedPhotoFilename: _f, storedPhotoMime: _m, ...rest } = order;
  return {
    ...rest,
    sourceImageUrl: '',
    hasServerFile: true,
  };
}

function normalizePhoneDigits(phone: string): string {
  return (phone || '').replace(/[^0-9]/g, '');
}

function phonesMatch(a: string, b: string): boolean {
  const da = normalizePhoneDigits(a);
  const db = normalizePhoneDigits(b);
  if (!da || !db) return false;
  if (da === db) return true;
  // Also match if one has a local leading zero after country code or last 9 digits match when >= 9 digits
  if (da.length >= 9 && db.length >= 9 && da.slice(-9) === db.slice(-9)) {
    return true;
  }
  return false;
}

function normalizeNameText(value: string): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function findClientAccountByWhatsapp(whatsapp: string): UserProfile | null {
  const direct = store.users.find((u) => phonesMatch(u.whatsapp, whatsapp));
  if (direct) return direct;

  // Fallback: check historical orders if user ordered before user registry existed
  const fromOrder = store.orders.find((o) => phonesMatch(o.user.whatsapp, whatsapp));
  if (fromOrder) {
    store.users = [fromOrder.user, ...store.users];
    saveStore();
    return fromOrder.user;
  }
  return null;
}

function upsertClientAccount(profile: UserProfile): UserProfile {
  const existing = store.users.find(
    (u) => u.id === profile.id || phonesMatch(u.whatsapp, profile.whatsapp)
  );
  if (existing) {
    const updated: UserProfile = {
      ...existing,
      nom: profile.nom || existing.nom,
      prenom: profile.prenom || existing.prenom,
      adresseReelle: profile.adresseReelle || existing.adresseReelle,
      whatsapp: profile.whatsapp || existing.whatsapp,
      telegramUsername: profile.telegramUsername ?? existing.telegramUsername,
    };
    store.users = store.users.map((u) => (u.id === existing.id ? updated : u));
    return updated;
  }
  store.users = [profile, ...store.users];
  return profile;
}

function getClientOrdersForProfile(user: UserProfile): ConfirmedOrder[] {
  return store.orders
    .filter(
      (o) => o.user.id === user.id || phonesMatch(o.user.whatsapp, user.whatsapp)
    )
    .map(serializeOrderForAdmin);
}

function isInDeliveryStatus(status?: string): boolean {
  return status === 'En cours de livraison' || status === 'En route pour livraison';
}

function buildInvoiceNumber(orderNumber: string): string {
  const clean = (orderNumber || '').trim();
  if (clean.startsWith('PA-')) {
    return `FL-${clean.slice(3)}`;
  }
  return `FL-${clean || Date.now().toString(36).toUpperCase()}`;
}

function ensureDeliveryInvoice(order: StoredOrder): DeliveryInvoice {
  if (order.deliveryInvoice) {
    return {
      ...order.deliveryInvoice,
      clientFullName: `${order.user.prenom} ${order.user.nom}`.trim(),
      clientAddress: order.user.adresseReelle,
      clientWhatsapp: order.user.whatsapp,
      clientTelegram: order.user.telegramUsername,
      creationType: order.creationType,
      colorStyle: order.colorStyle,
      customColorNote: order.customColorNote,
      dimensionsLabel: order.dimensionsLabel,
      frameName: order.frameName,
      quantity: order.quantity,
      unitPriceUsd: order.unitPriceUsd,
      totalPriceUsd: order.totalPriceUsd,
      deliveryDate:
        order.estimatedDeliveryDate || order.requestedDeliveryDate || 'À convenir',
      notes: order.notes || undefined,
    };
  }

  const now = new Date();
  return {
    invoiceNumber: buildInvoiceNumber(order.orderNumber),
    generatedAt: now.toLocaleString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    generatedAtIso: now.toISOString(),
    orderNumber: order.orderNumber,
    clientFullName: `${order.user.prenom} ${order.user.nom}`.trim(),
    clientAddress: order.user.adresseReelle,
    clientWhatsapp: order.user.whatsapp,
    clientTelegram: order.user.telegramUsername,
    creationType: order.creationType,
    colorStyle: order.colorStyle,
    customColorNote: order.customColorNote,
    dimensionsLabel: order.dimensionsLabel,
    frameName: order.frameName,
    quantity: order.quantity,
    unitPriceUsd: order.unitPriceUsd,
    totalPriceUsd: order.totalPriceUsd,
    deliveryDate:
      order.estimatedDeliveryDate || order.requestedDeliveryDate || 'À convenir',
    notes: order.notes || undefined,
  };
}

function buildEnRouteMessage(order: StoredOrder, customMessage?: string): string {
  if (customMessage && customMessage.trim().length > 0) {
    return customMessage.trim();
  }
  return (
    `Bonjour ${order.user.prenom} ${order.user.nom}, ` +
    `votre commande PortAlad #${order.orderNumber} (${order.dimensionsLabel} · ${order.frameName}) est prête ! ` +
    `Je suis actuellement en route pour la livraison vers votre adresse (${order.user.adresseReelle}). ` +
    `Merci de rester joignable.`
  );
}

function buildNotificationLinks(order: StoredOrder, messageText: string) {
  const waDigits = normalizePhoneDigits(order.user.whatsapp);
  const encodedMsg = encodeURIComponent(messageText);
  const whatsappUrl = waDigits
    ? `https://wa.me/${waDigits}?text=${encodedMsg}`
    : `https://wa.me/?text=${encodedMsg}`;

  const rawHandle = (order.user.telegramUsername || '')
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9_]/g, '');

  let telegramUrl = '';
  if (rawHandle) {
    telegramUrl = `https://t.me/${rawHandle}?text=${encodedMsg}`;
  } else if (waDigits) {
    telegramUrl = `https://t.me/+${waDigits}?text=${encodedMsg}`;
  } else {
    const shareOrigin = process.env.APP_URL || 'https://portalad.art';
    telegramUrl = `https://t.me/share/url?url=${encodeURIComponent(shareOrigin)}&text=${encodedMsg}`;
  }

  return { whatsappUrl, telegramUrl };
}

async function tryAutoSendViaEnv(
  channel: 'WhatsApp' | 'Telegram',
  order: StoredOrder,
  messageText: string
): Promise<{ whatsapp: boolean; telegram: boolean }> {
  const result = { whatsapp: false, telegram: false };

  if (channel === 'WhatsApp') {
    const token = process.env.WHATSAPP_CLOUD_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const recipient = normalizePhoneDigits(order.user.whatsapp);
    if (token && phoneId && recipient) {
      try {
        const resp = await fetch(
          `https://graph.facebook.com/v20.0/${encodeURIComponent(phoneId)}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: recipient,
              type: 'text',
              text: { body: messageText },
            }),
          }
        );
        result.whatsapp = resp.ok;
      } catch {
        result.whatsapp = false;
      }
    }
  }

  if (channel === 'Telegram') {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const rawChat = (order.user.telegramUsername || '').trim();
    const numericChat = /^-?[0-9]{5,}$/.test(rawChat) ? rawChat : '';
    if (botToken && numericChat) {
      try {
        const resp = await fetch(
          `https://api.telegram.org/bot${botToken}/sendMessage`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: numericChat,
              text: messageText,
            }),
          }
        );
        result.telegram = resp.ok;
      } catch {
        result.telegram = false;
      }
    }
  }

  return result;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '45mb' }));

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ ok: true });
  });

  // Public configuration: contacts, pricing, and owner-posted gallery portraits
  app.get('/api/public/config', (_req, res) => {
    res.json({
      contacts: store.contacts,
      pricing: store.pricing,
      artworks: store.artworks,
    });
  });

  // Public Web Push VAPID key
  app.get('/api/public/push-key', (_req, res) => {
    try {
      const keys = ensureVapidKeys();
      res.json({ publicKey: keys.publicKey });
    } catch {
      res.status(500).json({ error: 'Clé de notification indisponible.' });
    }
  });

  // Public Web Push subscription registration for client devices
  app.post('/api/public/push-subscribe', (req, res) => {
    const body = req.body as {
      endpoint?: unknown;
      expirationTime?: unknown;
      keys?: { p256dh?: unknown; auth?: unknown };
    };

    const endpoint = typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
    const p256dh =
      typeof body?.keys?.p256dh === 'string' ? body.keys.p256dh.trim() : '';
    const auth =
      typeof body?.keys?.auth === 'string' ? body.keys.auth.trim() : '';

    if (
      !endpoint ||
      !endpoint.startsWith('https://') ||
      endpoint.length > 2048 ||
      !p256dh ||
      p256dh.length > 512 ||
      !auth ||
      auth.length > 512
    ) {
      res.status(400).json({ error: 'Abonnement de notification invalide.' });
      return;
    }

    const nextSub: StoredPushSubscription = {
      endpoint,
      expirationTime:
        typeof body.expirationTime === 'number' ? body.expirationTime : null,
      keys: { p256dh, auth },
      createdAt: new Date().toISOString(),
    };

    store.pushSubscriptions = [
      nextSub,
      ...store.pushSubscriptions.filter((s) => s.endpoint !== endpoint),
    ].slice(0, 500);
    saveStore();
    res.status(201).json({ ok: true });
  });

  // Public gallery image files (only owner-published gallery portraits)
  app.get('/api/public/gallery/:filename', (req, res) => {
    const safeName = sanitizeFilename(req.params.filename);
    const filePath = path.join(GALLERY_UPLOADS_DIR, safeName);
    if (filePath.startsWith(GALLERY_UPLOADS_DIR) && fs.existsSync(filePath)) {
      res.sendFile(filePath);
      return;
    }

    // Self-heal from embedded fallbackImageUrl if container filesystem restarted
    const matchingArtwork = store.artworks.find(
      (art) =>
        art.customImageUrl?.endsWith(`/${safeName}`) &&
        typeof art.fallbackImageUrl === 'string' &&
        art.fallbackImageUrl.startsWith('data:image/')
    );
    if (matchingArtwork?.fallbackImageUrl) {
      const parsed = parseDataUrlImage(matchingArtwork.fallbackImageUrl);
      if (parsed) {
        try {
          fs.mkdirSync(GALLERY_UPLOADS_DIR, { recursive: true });
          fs.writeFileSync(filePath, parsed.buffer);
        } catch {
          // Ignore disk write failure on read-only paths
        }
        res.setHeader('Content-Type', parsed.mime);
        res.send(parsed.buffer);
        return;
      }
    }

    res.status(404).end();
  });

  // Public Vitrine Shorts video streaming with HTTP Range support (mobile/Safari compatible)
  app.get('/api/public/vitrine-videos/:filename', (req, res) => {
    const safeName = sanitizeFilename(req.params.filename);
    const filePath = path.join(VITRINE_VIDEOS_DIR, safeName);
    if (
      !filePath.startsWith(VITRINE_VIDEOS_DIR + path.sep) ||
      !fs.existsSync(filePath)
    ) {
      res.status(404).end();
      return;
    }

    const ext = path.extname(safeName).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.mp4': 'video/mp4',
      '.m4v': 'video/mp4',
      '.webm': 'video/webm',
      '.mov': 'video/quicktime',
    };
    const contentType = mimeMap[ext] || 'video/mp4';

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const rangeHeader = req.headers.range;

    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const start = match[1] ? Number(match[1]) : 0;
      const requestedEnd = match[2] ? Number(match[2]) : fileSize - 1;
      const end = Math.min(requestedEnd, fileSize - 1);

      if (
        Number.isNaN(start) ||
        Number.isNaN(end) ||
        start < 0 ||
        start >= fileSize ||
        end < start
      ) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Length': fileSize,
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400',
    });
    fs.createReadStream(filePath).pipe(res);
  });

  // Client order submission (saves untouched original HD file to disk)
  app.post('/api/orders', (req, res) => {
    const body = req.body as Partial<ConfirmedOrder>;
    if (
      !body ||
      !body.orderNumber ||
      !body.user ||
      !body.user.nom ||
      !body.user.prenom ||
      !body.user.adresseReelle ||
      !body.user.whatsapp ||
      !body.sourceImageUrl
    ) {
      res.status(400).json({ error: 'Données de commande incomplètes.' });
      return;
    }

    const parsedImage = parseDataUrlImage(body.sourceImageUrl);
    if (!parsedImage) {
      res.status(400).json({
        error: 'Image HD invalide ou trop volumineuse (max 35 Mo, JPG/PNG/WEBP/TIFF).',
      });
      return;
    }

    const safeOrderNumber = sanitizeFilename(body.orderNumber);
    const originalSafeName = sanitizeFilename(
      body.sourceFileName || `photo_${safeOrderNumber}.${parsedImage.ext}`
    );
    const storedFileName = `${safeOrderNumber}_${Date.now()}_${originalSafeName}`;
    const destPath = path.join(ORDER_UPLOADS_DIR, storedFileName);

    fs.writeFileSync(destPath, parsedImage.buffer);

    const persistedUser = upsertClientAccount(body.user);

    const newOrder: StoredOrder = {
      orderNumber: safeOrderNumber,
      createdAt:
        body.createdAt ||
        new Date().toLocaleDateString('fr-FR', {
          day: '2-digit',
          month: 'long',
          year: 'numeric',
        }),
      estimatedDeliveryDate: body.estimatedDeliveryDate || '',
      requestedDeliveryDate:
        typeof body.requestedDeliveryDate === 'string'
          ? body.requestedDeliveryDate
          : '',
      hdVerifiedStatus: body.hdVerifiedStatus || 'optimal',
      hdRecommendationNote: body.hdRecommendationNote || '',
      user: persistedUser,
      creationType: body.creationType!,
      colorStyle:
        typeof body.colorStyle === 'string' && body.colorStyle.trim()
          ? body.colorStyle.trim()
          : 'Normal',
      customColorNote:
        typeof body.customColorNote === 'string' && body.customColorNote.trim()
          ? body.customColorNote.trim()
          : undefined,
      sizeCode: body.sizeCode!,
      customWidthMm:
        typeof body.customWidthMm === 'number' ? body.customWidthMm : undefined,
      customHeightMm:
        typeof body.customHeightMm === 'number'
          ? body.customHeightMm
          : undefined,
      dimensionsLabel: body.dimensionsLabel || '',
      frameId: body.frameId!,
      frameName: body.frameName || '',
      quantity: Math.max(1, Number(body.quantity) || 1),
      unitPriceUsd: Number(body.unitPriceUsd) || 0,
      totalPriceUsd: Number(body.totalPriceUsd) || 0,
      sourceFileName: originalSafeName,
      sourceImageUrl: '',
      imageWidthPx: body.imageWidthPx ?? null,
      imageHeightPx: body.imageHeightPx ?? null,
      fileSizeBytes: parsedImage.buffer.length,
      status: 'En attente',
      hasServerFile: true,
      notes: typeof body.notes === 'string' ? body.notes : '',
      storedPhotoFilename: storedFileName,
      storedPhotoMime: parsedImage.mime,
    };

    store.orders = [newOrder, ...store.orders];
    saveStore();

    res.status(201).json({
      order: {
        ...serializeOrderForAdmin(newOrder),
        sourceImageUrl: body.sourceImageUrl,
      },
    });
  });

  // Client: preview their own order photo when editing
  app.get('/api/clients/orders/:orderNumber/photo', (req, res) => {
    const order = store.orders.find((o) => o.orderNumber === req.params.orderNumber);
    if (!order) {
      res.status(404).end();
      return;
    }
    const whatsapp =
      typeof req.query.whatsapp === 'string' ? req.query.whatsapp : '';
    const userId = typeof req.query.userId === 'string' ? req.query.userId : '';
    const owns =
      (userId && order.user.id === userId) ||
      (whatsapp && phonesMatch(order.user.whatsapp, whatsapp));
    if (!owns) {
      res.status(403).end();
      return;
    }
    const filePath = path.join(ORDER_UPLOADS_DIR, order.storedPhotoFilename);
    if (!filePath.startsWith(ORDER_UPLOADS_DIR) || !fs.existsSync(filePath)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', order.storedPhotoMime || 'application/octet-stream');
    res.sendFile(filePath);
  });

  // Client: modify an existing order (settings, client delivery date, and/or replacement HD photo)
  app.put('/api/orders/:orderNumber', (req, res) => {
    const orderNumber = req.params.orderNumber;
    const found = store.orders.find((o) => o.orderNumber === orderNumber);
    if (!found) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }

    const body = req.body as Partial<ConfirmedOrder>;
    if (!body?.user) {
      res.status(400).json({ error: 'Identification client requise.' });
      return;
    }

    const owns =
      (body.user.id && found.user.id === body.user.id) ||
      (body.user.whatsapp && phonesMatch(found.user.whatsapp, body.user.whatsapp));
    if (!owns) {
      res.status(403).json({ error: 'Accès refusé à cette commande.' });
      return;
    }

    if (isInDeliveryStatus(found.status) || found.status === 'Livré') {
      res.status(409).json({
        error:
          'Cette commande est déjà en cours de livraison ou livrée et ne peut plus être modifiée.',
      });
      return;
    }

    let nextStoredFilename = found.storedPhotoFilename;
    let nextStoredMime = found.storedPhotoMime;
    let nextSourceFileName = found.sourceFileName;
    let nextWidth = found.imageWidthPx ?? null;
    let nextHeight = found.imageHeightPx ?? null;
    let nextFileSize = found.fileSizeBytes ?? null;

    if (body.sourceImageUrl && body.sourceImageUrl.startsWith('data:image/')) {
      const parsedImage = parseDataUrlImage(body.sourceImageUrl);
      if (!parsedImage) {
        res.status(400).json({
          error:
            'Image HD invalide ou trop volumineuse (max 35 Mo, JPG/PNG/WEBP/TIFF).',
        });
        return;
      }
      const originalSafeName = sanitizeFilename(
        body.sourceFileName || `photo_${found.orderNumber}.${parsedImage.ext}`
      );
      const newStoredFileName = `${found.orderNumber}_${Date.now()}_${originalSafeName}`;
      const destPath = path.join(ORDER_UPLOADS_DIR, newStoredFileName);
      fs.writeFileSync(destPath, parsedImage.buffer);

      // Remove previous file cleanly
      const oldPath = path.join(ORDER_UPLOADS_DIR, found.storedPhotoFilename);
      if (oldPath.startsWith(ORDER_UPLOADS_DIR) && fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch {
          // Ignore file unlink failure
        }
      }

      nextStoredFilename = newStoredFileName;
      nextStoredMime = parsedImage.mime;
      nextSourceFileName = originalSafeName;
      nextWidth = body.imageWidthPx ?? null;
      nextHeight = body.imageHeightPx ?? null;
      nextFileSize = parsedImage.buffer.length;
    }

    const updatedUser = upsertClientAccount(body.user);

    found.user = updatedUser;
    if (body.creationType) found.creationType = body.creationType;
    if (typeof body.colorStyle === 'string' && body.colorStyle.trim()) {
      found.colorStyle = body.colorStyle.trim();
    }
    found.customColorNote =
      typeof body.customColorNote === 'string' && body.customColorNote.trim()
        ? body.customColorNote.trim()
        : undefined;
    if (body.sizeCode) found.sizeCode = body.sizeCode;
    found.customWidthMm =
      typeof body.customWidthMm === 'number'
        ? body.customWidthMm
        : found.customWidthMm;
    found.customHeightMm =
      typeof body.customHeightMm === 'number'
        ? body.customHeightMm
        : found.customHeightMm;
    if (typeof body.dimensionsLabel === 'string') {
      found.dimensionsLabel = body.dimensionsLabel;
    }
    if (body.frameId) found.frameId = body.frameId;
    if (typeof body.frameName === 'string') found.frameName = body.frameName;
    if (typeof body.quantity === 'number') {
      found.quantity = Math.max(1, body.quantity);
    }
    if (typeof body.unitPriceUsd === 'number') {
      found.unitPriceUsd = body.unitPriceUsd;
    }
    if (typeof body.totalPriceUsd === 'number') {
      found.totalPriceUsd = body.totalPriceUsd;
    }
    if (typeof body.requestedDeliveryDate === 'string') {
      found.requestedDeliveryDate = body.requestedDeliveryDate;
    }
    if (typeof body.estimatedDeliveryDate === 'string') {
      found.estimatedDeliveryDate = body.estimatedDeliveryDate;
    }
    if (body.hdVerifiedStatus) found.hdVerifiedStatus = body.hdVerifiedStatus;
    if (typeof body.notes === 'string') found.notes = body.notes;
    found.storedPhotoFilename = nextStoredFilename;
    found.storedPhotoMime = nextStoredMime;
    found.sourceFileName = nextSourceFileName;
    found.imageWidthPx = nextWidth;
    found.imageHeightPx = nextHeight;
    found.fileSizeBytes = nextFileSize;
    found.updatedAt = new Date().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

    saveStore();

    res.json({
      order: {
        ...serializeOrderForAdmin(found),
        sourceImageUrl:
          body.sourceImageUrl && body.sourceImageUrl.startsWith('data:image/')
            ? body.sourceImageUrl
            : '',
      },
    });
  });

  // Client: delete an order
  app.delete('/api/orders/:orderNumber', (req, res) => {
    const orderNumber = req.params.orderNumber;
    const found = store.orders.find((o) => o.orderNumber === orderNumber);
    if (!found) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }

    const whatsapp =
      typeof req.query.whatsapp === 'string' ? req.query.whatsapp : '';
    const userId = typeof req.query.userId === 'string' ? req.query.userId : '';
    const owns =
      (userId && found.user.id === userId) ||
      (whatsapp && phonesMatch(found.user.whatsapp, whatsapp));
    if (!owns) {
      res.status(403).json({ error: 'Accès refusé à cette commande.' });
      return;
    }

    if (isInDeliveryStatus(found.status) || found.status === 'Livré') {
      res.status(409).json({
        error:
          'Cette commande est déjà en cours de livraison ou livrée et ne peut plus être supprimée.',
      });
      return;
    }

    const photoPath = path.join(ORDER_UPLOADS_DIR, found.storedPhotoFilename);
    if (photoPath.startsWith(ORDER_UPLOADS_DIR) && fs.existsSync(photoPath)) {
      try {
        fs.unlinkSync(photoPath);
      } catch {
        // Ignore file unlink failure
      }
    }

    store.orders = store.orders.filter((o) => o.orderNumber !== orderNumber);
    saveStore();
    res.json({ ok: true, orderNumber });
  });

  // Client registration & persistent account creation
  app.post('/api/clients/register', (req, res) => {
    const body = req.body as Partial<UserProfile>;
    const nom = typeof body?.nom === 'string' ? body.nom.trim() : '';
    const prenom = typeof body?.prenom === 'string' ? body.prenom.trim() : '';
    const adresseReelle =
      typeof body?.adresseReelle === 'string' ? body.adresseReelle.trim() : '';
    const whatsapp = typeof body?.whatsapp === 'string' ? body.whatsapp.trim() : '';
    const telegramUsername =
      typeof body?.telegramUsername === 'string' && body.telegramUsername.trim()
        ? body.telegramUsername.trim()
        : undefined;

    if (nom.length < 2 || prenom.length < 2 || adresseReelle.length < 8) {
      res.status(400).json({
        error: 'Nom, Prénom et Adresse réelle complète sont obligatoires.',
      });
      return;
    }

    if (normalizePhoneDigits(whatsapp).length < 8) {
      res.status(400).json({
        error: 'Numéro opérationnel WhatsApp invalide.',
      });
      return;
    }

    const existing = findClientAccountByWhatsapp(whatsapp);
    if (existing) {
      res.status(409).json({
        error: `Compte reconnu pour ${existing.prenom} ${existing.nom} : ce numéro WhatsApp est déjà enregistré. Connectez-vous via l’onglet « Connexion ».`,
        existingHint: { prenom: existing.prenom, nom: existing.nom },
      });
      return;
    }

    const created: UserProfile = {
      id:
        typeof body?.id === 'string' && body.id.trim()
          ? body.id.trim()
          : `USR-${Date.now().toString(36).toUpperCase()}`,
      nom,
      prenom,
      adresseReelle,
      whatsapp,
      telegramUsername,
      createdAt:
        typeof body?.createdAt === 'string' && body.createdAt.trim()
          ? body.createdAt.trim()
          : new Date().toLocaleDateString('fr-FR'),
    };

    store.users = [created, ...store.users];
    saveStore();
    res.status(201).json({ user: created });
  });

  // Client account recognition / login across devices
  app.post('/api/clients/login', (req, res) => {
    const whatsapp =
      typeof req.body?.whatsapp === 'string' ? req.body.whatsapp.trim() : '';
    const nom = typeof req.body?.nom === 'string' ? req.body.nom.trim() : '';

    if (normalizePhoneDigits(whatsapp).length < 8) {
      res.status(400).json({
        error: 'Veuillez saisir un numéro WhatsApp valide avec son indice de pays.',
      });
      return;
    }

    const account = findClientAccountByWhatsapp(whatsapp);
    if (!account) {
      res.status(404).json({
        error:
          'Aucun compte client reconnu avec ce numéro WhatsApp. Veuillez vous inscrire d’abord.',
      });
      return;
    }

    if (nom) {
      const inputNorm = normalizeNameText(nom);
      const nomNorm = normalizeNameText(account.nom);
      const fullNorm = normalizeNameText(`${account.prenom} ${account.nom}`);
      if (inputNorm !== nomNorm && inputNorm !== fullNorm) {
        res.status(401).json({
          error:
            'Le numéro WhatsApp est reconnu mais le Nom de famille saisi ne correspond pas.',
        });
        return;
      }
    }

    const orders = getClientOrdersForProfile(account);
    res.json({ user: account, orders });
  });

  // Client session recognition & order history refresh
  app.get('/api/clients/session', (req, res) => {
    const whatsapp =
      typeof req.query.whatsapp === 'string' ? req.query.whatsapp.trim() : '';
    const id = typeof req.query.id === 'string' ? req.query.id.trim() : '';

    let account: UserProfile | null = null;
    if (whatsapp) {
      account = findClientAccountByWhatsapp(whatsapp);
    }
    if (!account && id) {
      account = store.users.find((u) => u.id === id) ?? null;
    }

    if (!account) {
      res.json({ user: null, orders: [] });
      return;
    }

    res.json({
      user: account,
      orders: getClientOrdersForProfile(account),
    });
  });

  // Admin auth status
  app.get('/api/admin/status', (_req, res) => {
    const envPasscode = getEnvAdminPasscode();
    res.json({
      hasPin: Boolean(envPasscode || store.adminPinHash),
    });
  });

  // First-time Admin PIN setup
  app.post('/api/admin/setup', (req, res) => {
    if (getEnvAdminPasscode() || store.adminPinHash) {
      res.status(409).json({ error: 'Code administrateur déjà configuré.' });
      return;
    }
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    if (pin.length < 4) {
      res.status(400).json({
        error: 'Le code administrateur doit contenir au moins 4 caractères.',
      });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    store.adminPinSalt = salt;
    store.adminPinHash = hashPin(pin, salt);
    saveStore();

    const token = issueAdminToken();
    res.json({ token });
  });

  // Admin PIN login
  app.post('/api/admin/login', (req, res) => {
    const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
    const envPasscode = getEnvAdminPasscode();

    if (envPasscode) {
      if (!verifyEnvPasscode(pin, envPasscode)) {
        res.status(401).json({ error: 'Code administrateur incorrect.' });
        return;
      }
      const token = issueAdminToken();
      res.json({ token });
      return;
    }

    if (!store.adminPinHash || !store.adminPinSalt) {
      res.status(400).json({ error: 'Aucun code administrateur configuré.' });
      return;
    }
    if (!verifyPin(pin, store.adminPinSalt, store.adminPinHash)) {
      res.status(401).json({ error: 'Code administrateur incorrect.' });
      return;
    }
    const token = issueAdminToken();
    res.json({ token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractAdminToken(req);
    if (token) activeAdminTokens.delete(token);
    res.json({ ok: true });
  });

  // Admin: List all validated client orders
  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    res.json({
      orders: store.orders.map(serializeOrderForAdmin),
    });
  });

  // Public lightweight status check for a client's own orders by WhatsApp number
  app.get('/api/public/orders/status', (req, res) => {
    const waDigits = normalizePhoneDigits(
      typeof req.query.whatsapp === 'string' ? req.query.whatsapp : ''
    );
    if (waDigits.length < 7) {
      res.json({ statuses: [] });
      return;
    }
    const statuses = store.orders
      .filter((o) => normalizePhoneDigits(o.user.whatsapp) === waDigits)
      .map((o) => ({
        orderNumber: o.orderNumber,
        status: o.status || 'En attente',
        enRouteAt: o.enRouteAt,
        enRouteChannel: o.enRouteChannel,
        estimatedDeliveryDate: o.estimatedDeliveryDate,
        deliveryInvoice: o.deliveryInvoice,
      }));
    res.json({ statuses });
  });

  // Admin: Update order status (automatically generates delivery invoice when in delivery)
  app.patch('/api/admin/orders/:orderNumber/status', requireAdmin, (req, res) => {
    const orderNumber = req.params.orderNumber;
    const rawStatus = req.body?.status as OrderStatus | undefined;
    if (
      rawStatus !== 'En attente' &&
      rawStatus !== 'En impression HD' &&
      rawStatus !== 'En cours de livraison' &&
      rawStatus !== 'En route pour livraison' &&
      rawStatus !== 'Livré'
    ) {
      res.status(400).json({ error: 'Statut invalide.' });
      return;
    }
    const found = store.orders.find((o) => o.orderNumber === orderNumber);
    if (!found) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }

    const normalizedStatus: OrderStatus =
      rawStatus === 'En route pour livraison'
        ? 'En cours de livraison'
        : rawStatus;

    found.status = normalizedStatus;
    if (isInDeliveryStatus(normalizedStatus)) {
      if (!found.enRouteAt) {
        found.enRouteAt = new Date().toLocaleString('fr-FR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      }
      found.deliveryInvoice = ensureDeliveryInvoice(found);
    }
    saveStore();
    res.json({
      order: serializeOrderForAdmin(found),
      deliveryInvoice: found.deliveryInvoice ?? null,
    });
  });

  // Admin: Signal "En cours de livraison" and generate WhatsApp / Telegram notification + delivery invoice
  app.post('/api/admin/orders/:orderNumber/notify-en-route', requireAdmin, async (req, res) => {
    const orderNumber = req.params.orderNumber;
    const found = store.orders.find((o) => o.orderNumber === orderNumber);
    if (!found) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }

    const channel: 'WhatsApp' | 'Telegram' =
      req.body?.channel === 'Telegram' ? 'Telegram' : 'WhatsApp';
    const customMessage =
      typeof req.body?.customMessage === 'string' ? req.body.customMessage : undefined;

    const messageText = buildEnRouteMessage(found, customMessage);
    const { whatsappUrl, telegramUrl } = buildNotificationLinks(found, messageText);
    const autoSent = await tryAutoSendViaEnv(channel, found, messageText);

    found.status = 'En cours de livraison';
    found.enRouteChannel = channel;
    found.enRouteMessage = messageText;
    found.enRouteAt = new Date().toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    found.deliveryInvoice = ensureDeliveryInvoice(found);
    saveStore();

    res.json({
      order: serializeOrderForAdmin(found),
      deliveryInvoice: found.deliveryInvoice,
      messageText,
      whatsappUrl,
      telegramUrl,
      autoSent,
    });
  });

  // Admin: View or Download exact original HD photo sent by the client
  app.get('/api/admin/orders/:orderNumber/photo', requireAdmin, (req, res) => {
    const order = store.orders.find((o) => o.orderNumber === req.params.orderNumber);
    if (!order) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }
    const filePath = path.join(ORDER_UPLOADS_DIR, order.storedPhotoFilename);
    if (!filePath.startsWith(ORDER_UPLOADS_DIR) || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Fichier photo introuvable.' });
      return;
    }

    res.setHeader('Content-Type', order.storedPhotoMime || 'application/octet-stream');
    if (req.query.download === '1') {
      const downloadName = sanitizeFilename(
        `${order.orderNumber}_${order.sourceFileName}`
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${downloadName}"`
      );
    }
    res.sendFile(filePath);
  });

  // Admin: Delete any order and remove its stored HD photo cleanly
  app.delete('/api/admin/orders/:orderNumber', requireAdmin, (req, res) => {
    const orderNumber = req.params.orderNumber;
    const idx = store.orders.findIndex((o) => o.orderNumber === orderNumber);
    if (idx === -1) {
      res.status(404).json({ error: 'Commande introuvable.' });
      return;
    }

    const [removed] = store.orders.splice(idx, 1);
    if (removed?.storedPhotoFilename) {
      const uploadsRoot = path.resolve(ORDER_UPLOADS_DIR);
      const photoPath = path.resolve(
        uploadsRoot,
        path.basename(removed.storedPhotoFilename)
      );
      if (
        photoPath.startsWith(uploadsRoot + path.sep) &&
        fs.existsSync(photoPath)
      ) {
        try {
          fs.unlinkSync(photoPath);
        } catch {
          // Ignore file unlink failure
        }
      }
    }

    saveStore();
    res.json({ ok: true, orderNumber });
  });

  // Admin: Save pricing config
  app.put('/api/admin/pricing', requireAdmin, (req, res) => {
    const body = req.body as PricingConfig;
    if (!body || !Array.isArray(body.dimensions) || !Array.isArray(body.frames)) {
      res.status(400).json({ error: 'Configuration tarifaire invalide.' });
      return;
    }
    store.pricing = body;
    saveStore();
    res.json({ pricing: store.pricing });
  });

  // Admin: Save contacts config
  app.put('/api/admin/contacts', requireAdmin, (req, res) => {
    const body = req.body as DashboardContacts;
    if (!body || !body.numero || !body.email) {
      res.status(400).json({ error: 'Numéro et E-mail obligatoires.' });
      return;
    }
    store.contacts = {
      ...body,
      chaineWhatsapp:
        typeof body.chaineWhatsapp === 'string'
          ? body.chaineWhatsapp.trim()
          : '',
    };
    saveStore();
    res.json({ contacts: store.contacts });
  });

  // Admin: Publish served-client portrait + testimonial to Accueil
  app.post('/api/admin/artworks', requireAdmin, (req, res) => {
    const body = req.body as GalleryArtwork;
    if (!body || !body.title || !body.customImageUrl) {
      res.status(400).json({ error: 'Titre et photo obligatoires.' });
      return;
    }

    let publicImageUrl = body.customImageUrl;
    const rawInlineSource =
      typeof body.fallbackImageUrl === 'string' &&
      body.fallbackImageUrl.startsWith('data:image/')
        ? body.fallbackImageUrl
        : body.customImageUrl.startsWith('data:image/')
        ? body.customImageUrl
        : undefined;

    const parsedImage = parseDataUrlImage(body.customImageUrl);
    if (parsedImage) {
      const filename = `gallery_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${parsedImage.ext}`;
      fs.writeFileSync(path.join(GALLERY_UPLOADS_DIR, filename), parsedImage.buffer);
      publicImageUrl = `/api/public/gallery/${filename}`;
    }

    const safeInlineFallback =
      rawInlineSource && rawInlineSource.length <= 750_000
        ? rawInlineSource
        : undefined;

    const artwork: GalleryArtwork = {
      ...body,
      customImageUrl: publicImageUrl,
      fallbackImageUrl: safeInlineFallback,
    };
    store.artworks = [artwork, ...store.artworks];
    saveStore();
    void broadcastNewArtworkPush(artwork);
    res.status(201).json({ artwork });
  });

  // Admin (Firebase Auth verified): Upload a Vitrine Short video (MP4/WebM/MOV, up to 35 MB)
  app.post(
    '/api/admin/vitrine-videos',
    express.raw({
      type: ['video/*', 'application/octet-stream'],
      limit: '35mb',
    }),
    async (req, res) => {
      const authorized = await verifyFirebaseAdminBearer(req, res);
      if (!authorized) return;

      const rawBody = req.body;
      if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
        res.status(400).json({
          error: 'Fichier vidéo vide ou manquant (taille max : 35 Mo).',
        });
        return;
      }

      const rawMime = String(
        req.headers['x-video-mime'] || req.headers['content-type'] || 'video/mp4'
      )
        .split(';')[0]
        .trim()
        .toLowerCase();
      const allowedVideoMimes: Record<string, string> = {
        'video/mp4': 'mp4',
        'video/webm': 'webm',
        'video/quicktime': 'mov',
        'video/x-m4v': 'm4v',
      };
      const ext = allowedVideoMimes[rawMime];
      if (!ext) {
        res.status(400).json({
          error:
            'Format vidéo non pris en charge. Importez un Short MP4, WebM ou MOV (max 35 Mo).',
        });
        return;
      }

      const filename = sanitizeFilename(
        `vitrine_short_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`
      );
      const destPath = path.join(VITRINE_VIDEOS_DIR, filename);
      fs.writeFileSync(destPath, rawBody);
      res.status(201).json({
        videoUrl: `/api/public/vitrine-videos/${filename}`,
      });
    }
  );

  // Admin (Firebase Auth verified): Delete an uploaded Vitrine Short video file from disk
  app.delete('/api/admin/vitrine-videos/:filename', async (req, res) => {
    const authorized = await verifyFirebaseAdminBearer(req, res);
    if (!authorized) return;

    const safeName = sanitizeFilename(req.params.filename);
    const filePath = path.join(VITRINE_VIDEOS_DIR, safeName);
    if (
      filePath.startsWith(VITRINE_VIDEOS_DIR + path.sep) &&
      fs.existsSync(filePath)
    ) {
      try {
        fs.unlinkSync(filePath);
      } catch {
        // Non-blocking cleanup
      }
    }
    res.json({ ok: true });
  });

  // Admin (Firebase Auth verified): Trigger Web Push notification after Firestore artwork publish
  app.post('/api/admin/push-artwork', async (req, res) => {
    const authorized = await verifyFirebaseAdminBearer(req, res);
    if (!authorized) return;

    try {
      const body = req.body as { artwork?: GalleryArtwork };
      if (!body?.artwork?.title || !body.artwork.id) {
        res.status(400).json({ error: 'Données de publication manquantes.' });
        return;
      }

      void broadcastNewArtworkPush(body.artwork);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Impossible de diffuser la notification.' });
    }
  });

  // Admin: Update testimonial on existing portrait
  app.patch('/api/admin/artworks/:id', requireAdmin, (req, res) => {
    const artwork = store.artworks.find((a) => a.id === req.params.id);
    if (!artwork) {
      res.status(404).json({ error: 'Portrait introuvable.' });
      return;
    }
    const quote = typeof req.body?.testimonialQuote === 'string'
      ? req.body.testimonialQuote.trim()
      : '';
    artwork.testimonialQuote = quote || undefined;
    saveStore();
    res.json({ artwork });
  });

  // Admin: Delete portrait from gallery
  app.delete('/api/admin/artworks/:id', requireAdmin, (req, res) => {
    store.artworks = store.artworks.filter((a) => a.id !== req.params.id);
    saveStore();
    res.json({ ok: true });
  });

  // Mount Vite middleware in development, or serve dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(isHmrDisabled
          ? { hmr: false, ws: false as const, forwardConsole: false }
          : { ws: { server: httpServer } }),
      },
      appType: 'spa',
    });
    if (isHmrDisabled) {
      app.get('/@vite/client', async (req, res, next) => {
        try {
          const transformed = await vite.transformRequest(req.originalUrl || '/@vite/client');
          if (!transformed) {
            next();
            return;
          }
          const patchedCode = transformed.code
            .replace(/transport\.connect\([^;]*\);/, '/* HMR WebSocket disabled (DISABLE_HMR=true) */')
            .replace(
              /throw new SendBeforeConnectError\((['"])send was called before connect\1\);/g,
              'return;',
            )
            .replace(
              /throw new SendBeforeConnectError\((['"])invoke was called before connect\1\);/g,
              'return;',
            )
            .replace('ws.send(JSON.stringify(data));', 'if (ws?.readyState === 1) ws.send(JSON.stringify(data));');
          res.status(200);
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache');
          res.end(patchedCode);
        } catch (err) {
          next(err);
        }
      });
      app.get('/@vite-plugin-pwa/pwa-entry-point-loaded', (_req, res) => {
        res.status(200);
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.end('export default function registerDevSW() {}\n');
      });
    }
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (
            filePath.endsWith('index.html') ||
            filePath.endsWith('sw.js') ||
            filePath.endsWith('manifest.webmanifest')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Endpoint introuvable.' });
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`PortAlad server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start PortAlad server:', err);
  process.exit(1);
});
