import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  DollarSign,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  FileText,
  Film,
  ImagePlus,
  Link2,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Monitor,
  Pencil,
  Play,
  PlusCircle,
  Printer,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  TrendingUp,
  Truck,
  Users,
  Video,
  X,
} from 'lucide-react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  formatColorStyleLabel,
  getOrderFinancials,
  PORTALAD_LOGO_PATH,
} from '../data/catalog';
import { ADMIN_EMAIL, auth, googleProvider } from '../firebase';
import {
  adminUpdateOrderDoc,
  cleanupDuplicateAndOwnerVisits,
  deleteAdminArtwork,
  deleteAdminVitrinePhoto,
  deleteOrderDoc,
  excludeOrDeleteAdminVisitDoc,
  fetchAdminVisitCounts,
  getLocalDayKey,
  getStoredVisitorKey,
  markOwnerDeviceExcluded,
  publishAdminArtwork,
  publishAdminVitrinePhoto,
  resetExternalAdminVisits,
  saveAdminContacts,
  saveAdminDelivery,
  saveAdminPricing,
  subscribeAllOrdersForAdmin,
  subscribeRecentVisitsForAdmin,
  updateAdminArtworkTestimonial,
  uploadAdminVitrineVideo,
} from '../services/portaladFirestore';
import {
  ArtworkCategory,
  ConfirmedOrder,
  DashboardContacts,
  DeliveryConfig,
  DeliveryZone,
  FrameTypeId,
  GalleryArtwork,
  OrderStatus,
  PlatformVisitRecord,
  PricingConfig,
  SizeCode,
  VitrinePortrait,
} from '../types/portalad';
import {
  buildFallbackDeliveryInvoice,
  generateDeliveryInvoicePdf,
} from '../utils/deliveryInvoicePdf';
import { generateOrderSlipPdf } from '../utils/orderSlipPdf';
import { ArtworkCanvas } from './ArtworkCanvas';
import { formatPhoneForSubmit, PhoneCountryInput } from './PhoneCountryInput';

interface AdminDashboardSectionProps {
  firebaseUser: User | null;
  authReady: boolean;
  contacts: DashboardContacts;
  onSaveContacts: (updated: DashboardContacts) => void;
  pricing: PricingConfig;
  onSavePricing: (updated: PricingConfig) => void;
  deliveryConfig: DeliveryConfig;
  onSaveDelivery: (updated: DeliveryConfig) => void;
  artworks: GalleryArtwork[];
  onPublishArtwork: (artwork: GalleryArtwork) => void;
  onUpdateArtworkTestimonial: (id: string, quote: string) => void;
  onDeleteArtwork: (id: string) => void;
  customVitrinePhotos: VitrinePortrait[];
  defaultVitrinePhotos: VitrinePortrait[];
  onPublishVitrinePhoto: (photo: VitrinePortrait) => void;
  onDeleteVitrinePhoto: (id: string) => void;
  orders: ConfirmedOrder[];
  onDeleteOrder?: (orderNumber: string) => void;
  onExitAdmin: () => void;
  onOwnerVerified: () => void;
  onHideAdminTab: () => void;
}

function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return 'Taille non mesurée';
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} Mo`;
}

function getGoogleMapsRouteUrl(address: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    (address || '').trim()
  )}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Lecture impossible'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Image vide'));
        return;
      }
      resolve(src);
    };
    reader.readAsDataURL(file);
  });
}

async function normalizeGalleryImageToJpeg(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () =>
        reject(
          new Error(
            'Format d’image non pris en charge par ce navigateur. Veuillez choisir une photo JPG, PNG ou WebP.'
          )
        );
      img.src = objectUrl;
    });

    const natW = img.naturalWidth || 1;
    const natH = img.naturalHeight || 1;
    const maxDim = 1080;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const width = Math.max(1, Math.round(natW * scale));
    const height = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return await readFileAsDataUrl(file);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function extractYouTubeVideoId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  const match =
    /(?:youtube\.com\/shorts\/|youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/i.exec(
      trimmed
    );
  return match ? match[1] : null;
}

async function captureVideoPosterDataUrl(
  file: File
): Promise<string | undefined> {
  const objectUrl = URL.createObjectURL(file);
  try {
    return await new Promise<string | undefined>((resolve) => {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';

      let settled = false;
      const finish = (result: string | undefined) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };

      const timer = window.setTimeout(() => finish(undefined), 6000);

      const grabFrame = () => {
        try {
          const vw = video.videoWidth || 720;
          const vh = video.videoHeight || 1280;
          const maxDim = 720;
          const scale = Math.min(1, maxDim / Math.max(vw, vh));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(vw * scale));
          canvas.height = Math.max(1, Math.round(vh * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            window.clearTimeout(timer);
            finish(undefined);
            return;
          }
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          window.clearTimeout(timer);
          finish(canvas.toDataURL('image/jpeg', 0.8));
        } catch {
          window.clearTimeout(timer);
          finish(undefined);
        }
      };

      video.onloadeddata = () => {
        if (video.duration && video.duration > 0.5) {
          video.currentTime = Math.min(0.4, video.duration / 3);
        } else {
          grabFrame();
        }
      };
      video.onseeked = grabFrame;
      video.onerror = () => {
        window.clearTimeout(timer);
        finish(undefined);
      };
      video.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const AdminDashboardSection: React.FC<AdminDashboardSectionProps> = ({
  firebaseUser,
  authReady,
  contacts,
  onSaveContacts,
  pricing,
  onSavePricing,
  deliveryConfig,
  onSaveDelivery,
  artworks,
  onPublishArtwork,
  onUpdateArtworkTestimonial,
  onDeleteArtwork,
  customVitrinePhotos,
  defaultVitrinePhotos,
  onPublishVitrinePhoto,
  onDeleteVitrinePhoto,
  orders: localOrders,
  onDeleteOrder,
  onExitAdmin,
  onOwnerVerified,
  onHideAdminTab,
}) => {
  const isAdminSignedIn = Boolean(
    firebaseUser &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL &&
      firebaseUser.emailVerified
  );
  const [adminLoginBusy, setAdminLoginBusy] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const [adminTab, setAdminTab] = useState<
    | 'orders'
    | 'pricing'
    | 'delivery'
    | 'vitrine'
    | 'gallery'
    | 'visits'
    | 'contacts'
  >('orders');

  // Server orders state
  const [serverOrders, setServerOrders] = useState<ConfirmedOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [previewOrder, setPreviewOrder] = useState<ConfirmedOrder | null>(null);
  const [printableOrder, setPrintableOrder] = useState<ConfirmedOrder | null>(null);
  const [printableInvoiceOrder, setPrintableInvoiceOrder] =
    useState<ConfirmedOrder | null>(null);
  const [autoGeneratedInvoiceBanner, setAutoGeneratedInvoiceBanner] = useState<
    string | null
  >(null);
  const [confirmDeleteOrderNumber, setConfirmDeleteOrderNumber] = useState<string | null>(null);
  const [deletingOrderNumber, setDeletingOrderNumber] = useState<string | null>(null);
  const [pdfGeneratingOrderNumber, setPdfGeneratingOrderNumber] = useState<string | null>(null);
  const [invoicePdfGeneratingOrderNumber, setInvoicePdfGeneratingOrderNumber] =
    useState<string | null>(null);

  // En-route delivery notification modal state
  const [enRouteOrder, setEnRouteOrder] = useState<ConfirmedOrder | null>(null);
  const [enRouteMessage, setEnRouteMessage] = useState('');
  const [enRouteSaving, setEnRouteSaving] = useState(false);
  const [enRouteStatusNote, setEnRouteStatusNote] = useState<string | null>(null);
  const [copiedMessage, setCopiedMessage] = useState(false);

  // Pricing editor state
  const [draftDimensions, setDraftDimensions] = useState(pricing.dimensions);
  const [draftFrames, setDraftFrames] = useState(pricing.frames);
  const [customBaseUsd, setCustomBaseUsd] = useState(pricing.customBaseUsd);
  const [customPerM2Usd, setCustomPerM2Usd] = useState(pricing.customPerM2Usd);
  const [pricingFeedback, setPricingFeedback] = useState<string | null>(null);
  const [pricingError, setPricingError] = useState<string | null>(null);
  const [pricingSaving, setPricingSaving] = useState(false);
  const pricingDirtyRef = useRef(false);
  const lastPricingJsonRef = useRef('');

  // Delivery fee configuration state
  const [defaultDeliveryFeeUsd, setDefaultDeliveryFeeUsd] = useState(
    deliveryConfig.defaultFeeUsd
  );
  const [freeOverUsd, setFreeOverUsd] = useState(deliveryConfig.freeOverUsd);
  const [draftDeliveryZones, setDraftDeliveryZones] = useState<DeliveryZone[]>(
    deliveryConfig.zones
  );
  const [deliveryNote, setDeliveryNote] = useState(deliveryConfig.note || '');
  const [deliveryFeedback, setDeliveryFeedback] = useState<string | null>(null);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  const [deliverySaving, setDeliverySaving] = useState(false);
  const deliveryDirtyRef = useRef(false);
  const lastDeliveryJsonRef = useRef('');

  // Contacts form state
  const [numero, setNumero] = useState(contacts.numero);
  const [email, setEmail] = useState(contacts.email);
  const [siteInternet, setSiteInternet] = useState(contacts.siteInternet);
  const [groupeLien, setGroupeLien] = useState(contacts.groupeLien);
  const [chaineWhatsapp, setChaineWhatsapp] = useState(
    contacts.chaineWhatsapp || ''
  );
  const [groupePlateforme, setGroupePlateforme] = useState<'WhatsApp' | 'Telegram'>(
    contacts.groupePlateforme
  );
  const [contactFeedback, setContactFeedback] = useState<string | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSaving, setContactSaving] = useState(false);
  const contactsDirtyRef = useRef(false);
  const lastContactsJsonRef = useRef('');

  // Gallery + paired Testimonial publisher state
  const [newTitle, setNewTitle] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newCategory, setNewCategory] = useState<ArtworkCategory>(
    ArtworkCategory.PORTRAITS
  );
  const [newFrame, setNewFrame] = useState<FrameTypeId>(FrameTypeId.BOIS_NOBLE);
  const [newDescription, setNewDescription] = useState('');
  const [newTestimonial, setNewTestimonial] = useState('');
  const [newImageUrl, setNewImageUrl] = useState<string | undefined>(undefined);
  const [galleryFeedback, setGalleryFeedback] = useState<string | null>(null);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [gallerySaving, setGallerySaving] = useState(false);

  // Inline testimonial edit state for already-posted portraits
  const [editingQuoteId, setEditingQuoteId] = useState<string | null>(null);
  const [editingQuoteText, setEditingQuoteText] = useState('');

  // Vitrine Atelier PortAlad publisher state (Photos & Shorts Vidéo)
  const [vitrineMediaMode, setVitrineMediaMode] = useState<'image' | 'video'>(
    'image'
  );
  const [vitrineImageUrl, setVitrineImageUrl] = useState<string | undefined>(
    undefined
  );
  const [vitrineVideoFile, setVitrineVideoFile] = useState<File | null>(null);
  const [vitrineVideoPreviewUrl, setVitrineVideoPreviewUrl] = useState<
    string | undefined
  >(undefined);
  const [vitrineVideoPosterUrl, setVitrineVideoPosterUrl] = useState<
    string | undefined
  >(undefined);
  const [vitrineVideoLink, setVitrineVideoLink] = useState('');
  const [vitrineTitle, setVitrineTitle] = useState('');
  const [vitrineSubtitle, setVitrineSubtitle] = useState('');
  const [vitrineSaving, setVitrineSaving] = useState(false);
  const [vitrineFeedback, setVitrineFeedback] = useState<string | null>(null);
  const [vitrineError, setVitrineError] = useState<string | null>(null);
  const [deletingVitrineId, setDeletingVitrineId] = useState<string | null>(
    null
  );

  // Platform visit analytics state
  const [visitCounts, setVisitCounts] = useState<{
    totalVisits: number;
    todayVisits: number;
    monthVisits: number;
  }>({ totalVisits: 0, todayVisits: 0, monthVisits: 0 });
  const [recentVisits, setRecentVisits] = useState<PlatformVisitRecord[]>([]);
  const [visitsLoading, setVisitsLoading] = useState(false);
  const [visitsError, setVisitsError] = useState<string | null>(null);
  const [deletingVisitId, setDeletingVisitId] = useState<string | null>(null);
  const [confirmResetVisits, setConfirmResetVisits] = useState(false);

  useEffect(() => {
    const serialized = JSON.stringify(pricing);
    if (pricingDirtyRef.current || serialized === lastPricingJsonRef.current) {
      return;
    }
    lastPricingJsonRef.current = serialized;
    setDraftDimensions(pricing.dimensions);
    setDraftFrames(pricing.frames);
    setCustomBaseUsd(pricing.customBaseUsd);
    setCustomPerM2Usd(pricing.customPerM2Usd);
  }, [pricing]);

  useEffect(() => {
    const serialized = JSON.stringify(deliveryConfig);
    if (deliveryDirtyRef.current || serialized === lastDeliveryJsonRef.current) {
      return;
    }
    lastDeliveryJsonRef.current = serialized;
    setDefaultDeliveryFeeUsd(deliveryConfig.defaultFeeUsd);
    setFreeOverUsd(deliveryConfig.freeOverUsd);
    setDraftDeliveryZones(deliveryConfig.zones);
    setDeliveryNote(deliveryConfig.note || '');
  }, [deliveryConfig]);

  useEffect(() => {
    const serialized = JSON.stringify(contacts);
    if (contactsDirtyRef.current || serialized === lastContactsJsonRef.current) {
      return;
    }
    lastContactsJsonRef.current = serialized;
    setNumero(contacts.numero);
    setEmail(contacts.email);
    setSiteInternet(contacts.siteInternet);
    setGroupeLien(contacts.groupeLien);
    setChaineWhatsapp(contacts.chaineWhatsapp || '');
    setGroupePlateforme(contacts.groupePlateforme);
  }, [contacts]);

  const syncAndCleanVisits = async () => {
    const ownerKey = await markOwnerDeviceExcluded().catch(() => null);
    await cleanupDuplicateAndOwnerVisits([ownerKey, getStoredVisitorKey()]).catch(
      () => undefined
    );
  };

  const refreshVisitCounts = async () => {
    if (!isAdminSignedIn) return;
    setVisitsLoading(true);
    setVisitsError(null);
    try {
      await syncAndCleanVisits();
      const counts = await fetchAdminVisitCounts();
      setVisitCounts(counts);
    } catch {
      setVisitsError('Impossible de charger les compteurs de visites.');
    } finally {
      setVisitsLoading(false);
    }
  };

  const handleDeleteVisitRow = async (visitId: string) => {
    if (!isAdminSignedIn) return;
    setDeletingVisitId(visitId);
    setVisitsError(null);
    try {
      await excludeOrDeleteAdminVisitDoc(visitId);
      setRecentVisits((prev) => prev.filter((v) => v.id !== visitId));
      const counts = await fetchAdminVisitCounts();
      setVisitCounts(counts);
    } catch {
      setVisitsError('Impossible de retirer cette entrée de visite.');
    } finally {
      setDeletingVisitId(null);
    }
  };

  const handleResetAllVisits = async () => {
    if (!isAdminSignedIn) return;
    setVisitsLoading(true);
    setVisitsError(null);
    try {
      await markOwnerDeviceExcluded().catch(() => null);
      await resetExternalAdminVisits();
      setConfirmResetVisits(false);
      const counts = await fetchAdminVisitCounts();
      setVisitCounts(counts);
    } catch {
      setVisitsError('Impossible de réinitialiser le journal des visites.');
    } finally {
      setVisitsLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdminSignedIn) {
      setServerOrders([]);
      setRecentVisits([]);
      setVisitCounts({ totalVisits: 0, todayVisits: 0, monthVisits: 0 });
      return;
    }
    onOwnerVerified();
    setOrdersLoading(true);
    setOrdersError(null);
    void syncAndCleanVisits().then(() =>
      fetchAdminVisitCounts()
        .then((counts) => setVisitCounts(counts))
        .catch(() => undefined)
    );
    const unsubscribeOrders = subscribeAllOrdersForAdmin((liveOrders) => {
      setServerOrders(liveOrders);
      setOrdersLoading(false);
    });
    const unsubscribeVisits = subscribeRecentVisitsForAdmin((visits) => {
      setRecentVisits(visits);
      void fetchAdminVisitCounts()
        .then((counts) => {
          setVisitCounts(counts);
        })
        .catch(() => {
          // Non-blocking fallback
        });
    });
    return () => {
      unsubscribeOrders();
      unsubscribeVisits();
    };
  }, [isAdminSignedIn, onOwnerVerified]);

  const handleGoogleAdminSignIn = async () => {
    setPinError(null);
    setAdminLoginBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const signedEmail = cred.user.email?.toLowerCase() || '';
      if (signedEmail !== ADMIN_EMAIL || !cred.user.emailVerified) {
        setPinError(
          `Le compte connecté (${cred.user.email || 'inconnu'}) n’est pas autorisé pour le Dashboard. Connectez-vous avec ${ADMIN_EMAIL}.`
        );
      } else {
        onOwnerVerified();
      }
    } catch {
      setPinError('Connexion Google annulée ou bloquée. Veuillez réessayer.');
    } finally {
      setAdminLoginBusy(false);
    }
  };

  const handleLogoutAdmin = async () => {
    try {
      await signOut(auth);
    } catch {
      // Ignore signOut error
    }
  };

  const handleOrderStatusChange = async (
    orderNumber: string,
    status: OrderStatus
  ) => {
    if (!isAdminSignedIn) return;
    setOrdersError(null);
    const existingOrder = serverOrders.find(
      (o) => o.orderNumber === orderNumber
    );
    try {
      const isDeliveryStatus =
        status === 'En cours de livraison' || status === 'En route pour livraison';
      const normalizedStatus: OrderStatus = isDeliveryStatus
        ? 'En cours de livraison'
        : status;
      const invoice =
        isDeliveryStatus && existingOrder
          ? existingOrder.deliveryInvoice ||
            buildFallbackDeliveryInvoice({
              ...existingOrder,
              status: normalizedStatus,
            })
          : existingOrder?.deliveryInvoice;

      await adminUpdateOrderDoc(existingOrder?.user?.id || '', orderNumber, {
        status: normalizedStatus,
        ...(invoice ? { deliveryInvoice: invoice } : {}),
      });

      if (isDeliveryStatus && existingOrder && invoice) {
        const enrichedOrder: ConfirmedOrder = {
          ...existingOrder,
          status: normalizedStatus,
          deliveryInvoice: invoice,
        };
        setAutoGeneratedInvoiceBanner(
          `Facture de livraison ${invoice.invoiceNumber} générée automatiquement pour accompagner la livraison.`
        );
        setPrintableInvoiceOrder(enrichedOrder);
      }
    } catch {
      setOrdersError('Impossible de mettre à jour le statut de la commande.');
    }
  };

  const buildDefaultEnRouteText = (order: ConfirmedOrder) =>
    `Bonjour ${order.user.prenom} ${order.user.nom}, votre commande PortAlad #${order.orderNumber} (${order.dimensionsLabel} · ${order.frameName} · Couleur : ${formatColorStyleLabel(order.colorStyle, order.customColorNote)}) est prête ! Je suis actuellement en route pour la livraison vers votre adresse (${order.user.adresseReelle}). Merci de rester joignable.`;

  const getClientWhatsAppEnRouteUrl = (order: ConfirmedOrder, text: string) => {
    const digits = (order.user.whatsapp || '').replace(/[^0-9]/g, '');
    const encoded = encodeURIComponent(text);
    return digits
      ? `https://wa.me/${digits}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
  };

  const getClientTelegramEnRouteUrl = (order: ConfirmedOrder, text: string) => {
    const encoded = encodeURIComponent(text);
    const handle = (order.user.telegramUsername || '')
      .trim()
      .replace(/^@+/, '')
      .replace(/[^a-zA-Z0-9_]/g, '');
    if (handle) {
      return `https://t.me/${handle}?text=${encoded}`;
    }
    const digits = (order.user.whatsapp || '').replace(/[^0-9]/g, '');
    if (digits) {
      return `https://t.me/+${digits}?text=${encoded}`;
    }
    return `https://t.me/share/url?url=${encodeURIComponent(window.location.origin)}&text=${encoded}`;
  };

  const openEnRouteModal = (order: ConfirmedOrder) => {
    setEnRouteOrder(order);
    setEnRouteMessage(order.enRouteMessage || buildDefaultEnRouteText(order));
    setEnRouteStatusNote(null);
    setCopiedMessage(false);
  };

  const handleConfirmEnRoute = async (channel: 'WhatsApp' | 'Telegram') => {
    if (!enRouteOrder || !isAdminSignedIn) return;
    const messageToSend =
      enRouteMessage.trim() || buildDefaultEnRouteText(enRouteOrder);
    const enRouteAt = new Date().toLocaleTimeString('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const invoice =
      enRouteOrder.deliveryInvoice ||
      buildFallbackDeliveryInvoice({
        ...enRouteOrder,
        status: 'En cours de livraison',
      });

    setEnRouteSaving(true);
    try {
      await adminUpdateOrderDoc(
        enRouteOrder.user?.id || '',
        enRouteOrder.orderNumber,
        {
          status: 'En cours de livraison',
          enRouteAt,
          enRouteChannel: channel,
          enRouteMessage: messageToSend,
          deliveryInvoice: invoice,
        }
      );
      const updated: ConfirmedOrder = {
        ...enRouteOrder,
        status: 'En cours de livraison',
        enRouteAt,
        enRouteChannel: channel,
        enRouteMessage: messageToSend,
        deliveryInvoice: invoice,
      };
      setEnRouteOrder(updated);
      setEnRouteStatusNote(
        `Commande passée « En cours de livraison » et facture ${invoice.invoiceNumber} enregistrée ! Ouvrez ${channel} ci-dessous pour envoyer le message au client.`
      );
    } catch {
      setEnRouteStatusNote('Impossible d’enregistrer le statut dans Firebase.');
    } finally {
      setEnRouteSaving(false);
    }
  };

  const handleCopyEnRouteMessage = async () => {
    try {
      await navigator.clipboard.writeText(enRouteMessage);
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 2500);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const formatFriendlyError = (err: unknown, fallback: string): string => {
    if (!(err instanceof Error)) return fallback;
    try {
      const parsed = JSON.parse(err.message) as { error?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'Accès refusé : vérifiez que vous êtes bien connecté avec votre compte Google propriétaire.';
        }
        return parsed.error;
      }
    } catch {
      // Plain error message
    }
    return err.message || fallback;
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminSignedIn) return;
    setPricingFeedback(null);
    setPricingError(null);
    setPricingSaving(true);
    const payload: PricingConfig = {
      dimensions: draftDimensions,
      frames: draftFrames,
      customBaseUsd: Math.max(0, Number(customBaseUsd) || 0),
      customPerM2Usd: Math.max(0, Number(customPerM2Usd) || 0),
      updatedAt: new Date().toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
    };

    try {
      const saved = await saveAdminPricing(payload);
      pricingDirtyRef.current = false;
      lastPricingJsonRef.current = JSON.stringify(saved);
      onSavePricing(saved);
      setPricingFeedback(
        'Tarifs enregistrés définitivement ! Les nouveaux prix sont actifs dans « Commander ».'
      );
    } catch (err) {
      setPricingError(
        formatFriendlyError(
          err,
          'Impossible d’enregistrer les tarifs pour le moment.'
        )
      );
    } finally {
      setPricingSaving(false);
    }
  };

  const handleAddDeliveryZone = () => {
    if (draftDeliveryZones.length >= 20) return;
    deliveryDirtyRef.current = true;
    setDeliveryError(null);
    setDeliveryFeedback(null);
    setDraftDeliveryZones((prev) => [
      ...prev,
      {
        id: `zone-${Date.now().toString(36)}-${prev.length + 1}`,
        name: '',
        feeUsd: Math.max(0, Number(defaultDeliveryFeeUsd) || 0),
        note: '',
      },
    ]);
  };

  const handleSaveDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminSignedIn) return;
    setDeliveryFeedback(null);
    setDeliveryError(null);

    const hasBlankZone = draftDeliveryZones.some((z) => !z.name.trim());
    if (hasBlankZone) {
      setDeliveryError(
        'Chaque zone ajoutée doit avoir un nom (ou supprimez les lignes vides).'
      );
      return;
    }

    setDeliverySaving(true);
    const payload: DeliveryConfig = {
      defaultFeeUsd: Math.max(0, Number(defaultDeliveryFeeUsd) || 0),
      freeOverUsd: Math.max(0, Number(freeOverUsd) || 0),
      zones: draftDeliveryZones.slice(0, 20).map((z, idx) => ({
        id: z.id || `zone-${idx + 1}`,
        name: z.name.trim(),
        feeUsd: Math.max(0, Number(z.feeUsd) || 0),
        note: (z.note || '').trim() || undefined,
      })),
      note: deliveryNote.trim(),
      updatedAt: new Date().toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
    };

    try {
      const saved = await saveAdminDelivery(payload);
      deliveryDirtyRef.current = false;
      lastDeliveryJsonRef.current = JSON.stringify(saved);
      onSaveDelivery(saved);
      setDeliveryFeedback(
        'Frais de livraison enregistrés ! Ils sont immédiatement appliqués dans l’onglet « Commander » et sur les factures.'
      );
    } catch (err) {
      setDeliveryError(
        formatFriendlyError(
          err,
          'Impossible d’enregistrer les frais de livraison pour le moment.'
        )
      );
    } finally {
      setDeliverySaving(false);
    }
  };

  const handleSaveContacts = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminSignedIn) return;
    setContactError(null);
    setContactFeedback(null);

    const cleanNumero = formatPhoneForSubmit(numero) || numero.trim();

    if (cleanNumero.replace(/[^0-9]/g, '').length < 4) {
      setContactError('Le champ Numéro * est obligatoire et doit être valide.');
      return;
    }
    if (!email.trim().includes('@')) {
      setContactError('Le champ E-mail * est obligatoire et doit être valide.');
      return;
    }

    setContactSaving(true);
    const payload: DashboardContacts = {
      numero: cleanNumero,
      email: email.trim(),
      siteInternet: siteInternet.trim(),
      groupeLien: groupeLien.trim(),
      chaineWhatsapp: chaineWhatsapp.trim(),
      groupePlateforme,
      updatedAt: new Date().toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
    };

    try {
      const saved = await saveAdminContacts(payload);
      contactsDirtyRef.current = false;
      lastContactsJsonRef.current = JSON.stringify(saved);
      onSaveContacts(saved);
      setContactFeedback(
        'Contacts enregistrés définitivement et publiés sur la plateforme.'
      );
    } catch (err) {
      setContactError(
        formatFriendlyError(err, 'Erreur lors de la sauvegarde des contacts.')
      );
    } finally {
      setContactSaving(false);
    }
  };

  const handleArtworkImageSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) {
      setGalleryError('Veuillez sélectionner un fichier image valide (JPG, PNG ou WebP).');
      return;
    }
    setGalleryError(null);
    try {
      const normalized = await normalizeGalleryImageToJpeg(file);
      setNewImageUrl(normalized);
    } catch (err) {
      setGalleryError(
        err instanceof Error
          ? err.message
          : 'Impossible de lire le fichier image sélectionné.'
      );
      setNewImageUrl(undefined);
    }
  };

  const handlePublishArtwork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminSignedIn) return;
    setGalleryFeedback(null);
    setGalleryError(null);
    if (!newTitle.trim()) return;
    if (!newImageUrl) {
      setGalleryError(
        'Veuillez importer la photo du portrait réalisé avant de publier.'
      );
      return;
    }

    const item: GalleryArtwork = {
      id: `art-${Date.now().toString(36)}`,
      title: newTitle.trim(),
      clientName: newClientName.trim() || undefined,
      clientCity: newCity.trim() || 'Kinshasa',
      category: newCategory,
      format: SizeCode.A2,
      frame: newFrame,
      dateLabel: new Date().toLocaleDateString('fr-FR', {
        month: 'long',
        year: 'numeric',
      }),
      visualStyle: 'atelier-flamme',
      customImageUrl: newImageUrl,
      description: newDescription.trim(),
      testimonialQuote: newTestimonial.trim() || undefined,
    };

    setGallerySaving(true);
    try {
      const saved = await publishAdminArtwork(item);
      onPublishArtwork(saved);
      setNewTitle('');
      setNewClientName('');
      setNewCity('');
      setNewDescription('');
      setNewTestimonial('');
      setNewImageUrl(undefined);
      setGalleryFeedback(
        'Photo du client et son témoignage publiés définitivement sur la vitrine !'
      );

      // Broadcast Web Push notification to subscribed client devices
      try {
        const idToken = await auth.currentUser?.getIdToken();
        if (idToken) {
          void fetch('/api/admin/push-artwork', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              artwork: { id: saved.id, title: saved.title },
            }),
          });
        }
      } catch {
        // Non-blocking push notification broadcast
      }
    } catch (err) {
      setGalleryError(
        formatFriendlyError(err, 'Erreur lors de la publication.')
      );
    } finally {
      setGallerySaving(false);
    }
  };

  const handleSaveTestimonialEdit = async (id: string, quote: string) => {
    if (!isAdminSignedIn) return;
    try {
      await updateAdminArtworkTestimonial(id, quote);
      onUpdateArtworkTestimonial(id, quote);
      setEditingQuoteId(null);
    } catch {
      // Handled by Firestore error logger
    }
  };

  const handleDeleteGalleryItem = async (id: string) => {
    if (!isAdminSignedIn) return;
    try {
      await deleteAdminArtwork(id);
      onDeleteArtwork(id);
    } catch {
      // Handled by Firestore error logger
    }
  };

  const handleVitrineImageSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) {
      setVitrineError(
        'Veuillez sélectionner un fichier image valide (JPG, PNG ou WebP).'
      );
      return;
    }
    setVitrineError(null);
    try {
      const normalized = await normalizeGalleryImageToJpeg(file);
      setVitrineImageUrl(normalized);
    } catch (err) {
      setVitrineError(
        err instanceof Error
          ? err.message
          : 'Impossible de lire le fichier image sélectionné.'
      );
      setVitrineImageUrl(undefined);
    }
  };

  const handleVitrineVideoSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lowerName = file.name.toLowerCase();
    const isVideoMime =
      file.type.startsWith('video/') ||
      /\.(mp4|webm|mov|m4v)$/.test(lowerName);
    if (!isVideoMime) {
      setVitrineError(
        'Format non pris en charge. Importez un Short vidéo MP4, WebM ou MOV.'
      );
      return;
    }
    if (file.size > 35 * 1024 * 1024) {
      setVitrineError(
        'Vidéo trop volumineuse (max 35 Mo). Raccourcissez votre Short ou collez un lien YouTube Shorts.'
      );
      return;
    }

    setVitrineError(null);
    setVitrineFeedback(null);
    if (vitrineVideoPreviewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(vitrineVideoPreviewUrl);
    }
    const previewObjUrl = URL.createObjectURL(file);
    setVitrineVideoFile(file);
    setVitrineVideoPreviewUrl(previewObjUrl);
    setVitrineVideoLink('');
    setVitrineVideoPosterUrl(undefined);

    const poster = await captureVideoPosterDataUrl(file);
    if (poster) {
      setVitrineVideoPosterUrl(poster);
    }
  };

  const handlePublishVitrinePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdminSignedIn) return;
    setVitrineFeedback(null);
    setVitrineError(null);

    const cleanTitle = vitrineTitle.trim();
    if (!cleanTitle) {
      setVitrineError(
        vitrineMediaMode === 'video'
          ? 'Veuillez saisir un titre court pour ce Short vidéo.'
          : 'Veuillez saisir un titre court pour ce portrait.'
      );
      return;
    }

    if (vitrineMediaMode === 'image' && !vitrineImageUrl) {
      setVitrineError(
        'Veuillez importer une photo pour la Vitrine Atelier PortAlad.'
      );
      return;
    }

    const trimmedVideoLink = vitrineVideoLink.trim();
    if (
      vitrineMediaMode === 'video' &&
      !vitrineVideoFile &&
      !trimmedVideoLink
    ) {
      setVitrineError(
        'Veuillez importer un fichier Short vidéo (MP4/WebM/MOV) ou coller un lien YouTube Shorts.'
      );
      return;
    }

    if (
      vitrineMediaMode === 'video' &&
      !vitrineVideoFile &&
      trimmedVideoLink &&
      !trimmedVideoLink.startsWith('https://') &&
      !trimmedVideoLink.startsWith('http://')
    ) {
      setVitrineError(
        'Le lien vidéo doit commencer par https:// (ex. https://youtube.com/shorts/...).'
      );
      return;
    }

    setVitrineSaving(true);
    try {
      let finalSrc = vitrineImageUrl || '';
      if (vitrineMediaMode === 'video') {
        finalSrc = vitrineVideoFile
          ? await uploadAdminVitrineVideo(vitrineVideoFile)
          : trimmedVideoLink;
      }

      const newItem: VitrinePortrait = {
        id: `vit-${Date.now().toString(36)}`,
        src: finalSrc,
        title: cleanTitle,
        subtitle:
          vitrineSubtitle.trim() ||
          (vitrineMediaMode === 'video'
            ? 'Short vidéo promo Atelier PortAlad'
            : 'Réalisation authentique Atelier PortAlad'),
        alt: `${cleanTitle} — Atelier PortAlad`,
        mediaType: vitrineMediaMode,
        posterUrl:
          vitrineMediaMode === 'video' ? vitrineVideoPosterUrl : undefined,
        isDefault: false,
      };

      const saved = await publishAdminVitrinePhoto(newItem);
      onPublishVitrinePhoto(saved);

      if (vitrineVideoPreviewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(vitrineVideoPreviewUrl);
      }
      setVitrineImageUrl(undefined);
      setVitrineVideoFile(null);
      setVitrineVideoPreviewUrl(undefined);
      setVitrineVideoPosterUrl(undefined);
      setVitrineVideoLink('');
      setVitrineTitle('');
      setVitrineSubtitle('');
      setVitrineFeedback(
        vitrineMediaMode === 'video'
          ? 'Short vidéo ajouté définitivement à la Vitrine Atelier PortAlad sur la page d’accueil !'
          : 'Photo ajoutée définitivement à la Vitrine Atelier PortAlad sur la page d’accueil !'
      );
    } catch (err) {
      setVitrineError(
        formatFriendlyError(
          err,
          vitrineMediaMode === 'video'
            ? 'Impossible d’ajouter ce Short vidéo sur la Vitrine.'
            : 'Impossible d’ajouter cette photo sur la Vitrine.'
        )
      );
    } finally {
      setVitrineSaving(false);
    }
  };

  const handleRemoveVitrinePhoto = async (item: VitrinePortrait) => {
    if (!isAdminSignedIn) return;
    setVitrineError(null);
    setVitrineFeedback(null);
    setDeletingVitrineId(item.id);
    try {
      await deleteAdminVitrinePhoto(item.id, item.src);
      onDeleteVitrinePhoto(item.id);
      setVitrineFeedback(
        item.mediaType === 'video'
          ? 'Short vidéo retiré de la Vitrine Atelier PortAlad.'
          : 'Photo retirée de la Vitrine Atelier PortAlad.'
      );
    } catch (err) {
      setVitrineError(
        formatFriendlyError(err, 'Erreur lors de la suppression de l’élément.')
      );
    } finally {
      setDeletingVitrineId(null);
    }
  };

  // Merge Firestore orders with any legacy local-only orders
  const serverNumbers = new Set(serverOrders.map((o) => o.orderNumber));
  const combinedOrders: ConfirmedOrder[] = [
    ...serverOrders,
    ...localOrders.filter((o) => !serverNumbers.has(o.orderNumber)),
  ];

  const getOrderPhotoUrl = (order: ConfirmedOrder) => {
    return order.sourceImageUrl || '';
  };

  const handleDeleteAdminOrder = async (order: ConfirmedOrder) => {
    setOrdersError(null);
    setDeletingOrderNumber(order.orderNumber);
    try {
      await deleteOrderDoc(order.user?.id || '', order.orderNumber);
      setServerOrders((prev) =>
        prev.filter((o) => o.orderNumber !== order.orderNumber)
      );
      onDeleteOrder?.(order.orderNumber);
      if (previewOrder?.orderNumber === order.orderNumber) {
        setPreviewOrder(null);
      }
      if (printableOrder?.orderNumber === order.orderNumber) {
        setPrintableOrder(null);
      }
      if (printableInvoiceOrder?.orderNumber === order.orderNumber) {
        setPrintableInvoiceOrder(null);
      }
      if (enRouteOrder?.orderNumber === order.orderNumber) {
        setEnRouteOrder(null);
      }
      setConfirmDeleteOrderNumber(null);
    } catch (err) {
      setOrdersError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la suppression de la commande.'
      );
    } finally {
      setDeletingOrderNumber(null);
    }
  };

  const handleDownloadOrderPdf = async (order: ConfirmedOrder) => {
    setOrdersError(null);
    setPdfGeneratingOrderNumber(order.orderNumber);
    try {
      await generateOrderSlipPdf(
        order,
        contacts,
        getOrderPhotoUrl(order)
      );
    } catch {
      setOrdersError(
        'Impossible de générer le PDF du bon de commande pour le moment.'
      );
    } finally {
      setPdfGeneratingOrderNumber(null);
    }
  };

  const handleDownloadDeliveryInvoicePdf = async (order: ConfirmedOrder) => {
    setOrdersError(null);
    setInvoicePdfGeneratingOrderNumber(order.orderNumber);
    try {
      await generateDeliveryInvoicePdf(
        order,
        contacts,
        getOrderPhotoUrl(order)
      );
    } catch {
      setOrdersError(
        'Impossible de générer le PDF de la facture de livraison pour le moment.'
      );
    } finally {
      setInvoicePdfGeneratingOrderNumber(null);
    }
  };

  if (!isAdminSignedIn) {
    return (
      <section className="mx-auto max-w-md px-4 py-14 sm:px-6">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-[#111629]">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0b3fd6]/10 text-[#0b3fd6] dark:bg-[#3b72ff]/15 dark:text-[#7aa2ff]">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#0b3fd6] uppercase dark:text-[#6696ff]">
                Espace Privé Propriétaire
              </p>
              <h1 className="font-display text-xl font-bold text-[#0b1538] dark:text-white">
                Dashboard PortAlad
              </h1>
            </div>
          </div>

          {!authReady ? (
            <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Vérification de l’accès administrateur...
            </p>
          ) : (
            <>
              <p className="mb-5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Connectez-vous avec votre compte Google propriétaire (
                <strong className="text-[#0b1538] dark:text-white">
                  {ADMIN_EMAIL}
                </strong>
                ) pour gérer vos publications, prix, contacts et commandes avec
                sauvegarde permanente dans le cloud.
              </p>

              {firebaseUser &&
                firebaseUser.email?.toLowerCase() !== ADMIN_EMAIL && (
                  <p
                    role="alert"
                    className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-200"
                  >
                    Connecté actuellement avec {firebaseUser.email}. Veuillez
                    sélectionner {ADMIN_EMAIL}.
                  </p>
                )}

              {pinError && (
                <p
                  role="alert"
                  className="mb-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-200"
                >
                  {pinError}
                </p>
              )}

              <button
                type="button"
                disabled={adminLoginBusy}
                onClick={() => void handleGoogleAdminSignIn()}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0b3fd6] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0832ad] disabled:opacity-70"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {adminLoginBusy
                    ? 'Connexion en cours...'
                    : 'Connexion Propriétaire avec Google'}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onExitAdmin}
            className="mt-4 w-full text-center text-xs font-medium text-slate-500 hover:text-[#0b1538] dark:text-slate-400 dark:hover:text-white"
          >
            ← Retourner à l’Accueil
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      className={
        printableOrder || printableInvoiceOrder
          ? 'mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 print:hidden'
          : 'mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 print:max-w-none print:p-0'
      }
    >
      <div
        className={
          printableOrder || printableInvoiceOrder
            ? 'space-y-8 print:hidden'
            : 'space-y-8'
        }
      >
      {/* Owner Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#111629]">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            <span>
              Dashboard Propriétaire · Onglet visible uniquement sur vos appareils
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#0b1538] dark:text-white">
            Gestion PortAlad
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Accès rapide privé : 5 appuis sur le logo PortAlad ou lien direct{' '}
            <span className="font-mono-tabular font-semibold">/#admin</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={async () => {
              await handleLogoutAdmin();
              onHideAdminTab();
              onExitAdmin();
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <EyeOff className="h-3.5 w-3.5" />
            <span>Masquer l’onglet sur cet appareil</span>
          </button>

          <button
            type="button"
            onClick={handleLogoutAdmin}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Verrouiller le Dashboard</span>
          </button>
        </div>
      </div>

      {/* Dashboard Navigation */}
      <div
        role="tablist"
        aria-label="Outils du Dashboard Propriétaire"
        className="flex flex-wrap gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-[#141a30]"
      >
        {[
          { id: 'orders', label: `Commandes reçues (${combinedOrders.length})` },
          { id: 'pricing', label: 'Chargement des Prix' },
          { id: 'delivery', label: 'Frais de livraison' },
          {
            id: 'vitrine',
            label: `Vitrine Atelier (${customVitrinePhotos.length + defaultVitrinePhotos.length})`,
          },
          {
            id: 'gallery',
            label: `Portraits & Témoignages (${artworks.length})`,
          },
          {
            id: 'visits',
            label: `Visites (${visitCounts.todayVisits} auj.)`,
          },
          { id: 'contacts', label: 'Contacts' },
        ].map((tab) => {
          const active = adminTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() =>
                setAdminTab(
                  tab.id as
                    | 'orders'
                    | 'pricing'
                    | 'delivery'
                    | 'vitrine'
                    | 'gallery'
                    | 'visits'
                    | 'contacts'
                )
              }
              className={`rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'bg-white text-[#0b1538] shadow-sm dark:bg-[#2457e8] dark:text-white'
                  : 'text-slate-600 hover:text-[#0b1538] dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. Orders Management & HD Photo Download Tab */}
      {adminTab === 'orders' && (
        <div className="space-y-6 rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#111629]">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
                Commandes clients validées &amp; Photos HD à imprimer
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Dès qu’un client valide sa commande, elle apparaît ici avec sa photo HD originale prête au téléchargement sans perte de qualité.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOrdersLoading(true);
                window.setTimeout(() => setOrdersLoading(false), 450);
              }}
              disabled={ordersLoading}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${ordersLoading ? 'animate-spin' : ''}`}
              />
              <span>Synchronisé</span>
            </button>
          </div>

          {ordersError && (
            <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-200">
              {ordersError}
            </p>
          )}

          {combinedOrders.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-600 dark:bg-[#0d1222] dark:text-slate-400">
              Aucune commande client validée pour le moment.
            </p>
          ) : (
            <div className="space-y-4">
              {combinedOrders.map((order) => {
                const viewUrl = getOrderPhotoUrl(order);
                const downloadUrl = getOrderPhotoUrl(order);
                const isInDelivery =
                  order.status === 'En cours de livraison' ||
                  order.status === 'En route pour livraison';
                const displayStatus = isInDelivery
                  ? 'En cours de livraison'
                  : order.status || 'En attente';
                const hasDeliveryInvoice = Boolean(
                  order.deliveryInvoice || isInDelivery || order.status === 'Livré'
                );

                return (
                  <article
                    key={order.orderNumber}
                    className="flex flex-col gap-5 rounded-xl border border-slate-200 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between dark:border-slate-800"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      {/* Client HD photo thumbnail */}
                      <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-[#0d1222]">
                        {viewUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewOrder(order)}
                            className="group relative h-full w-full"
                            title="Agrandir la photo envoyée par le client"
                          >
                            <img
                              src={viewUrl}
                              alt={`Photo commande ${order.orderNumber}`}
                              className="h-full w-full object-cover"
                            />
                            <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
                              <Eye className="h-5 w-5 text-white" />
                            </span>
                          </button>
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[11px] text-slate-400">
                            Aperçu indisponible
                          </div>
                        )}
                      </div>

                      {/* Order metadata */}
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tabular text-sm font-bold text-[#0b3fd6] dark:text-[#7aa2ff]">
                            #{order.orderNumber}
                          </span>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            · {order.createdAt}
                          </span>
                          <span className="font-mono-tabular text-sm font-bold text-[#0b1538] dark:text-white">
                            · {order.totalPriceUsd.toFixed(2).replace('.', ',')} $
                          </span>
                          {(typeof order.deliveryFeeUsd === 'number' || order.deliveryZoneName) && (
                            <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              (livraison :{' '}
                              {(order.deliveryFeeUsd || 0) > 0
                                ? `+${(order.deliveryFeeUsd || 0).toFixed(2).replace('.', ',')} $`
                                : 'Offerte'}
                              {order.deliveryZoneName ? ` · ${order.deliveryZoneName}` : ''})
                            </span>
                          )}
                          <span
                            className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              isInDelivery
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                : order.status === 'Livré'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : order.status === 'En impression HD'
                                ? 'bg-blue-100 text-[#0b3fd6] dark:bg-blue-500/20 dark:text-[#7aa2ff]'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {displayStatus}
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-[#0b1538] dark:text-white">
                          {order.user.prenom} {order.user.nom}{' '}
                          <span className="font-mono-tabular text-xs font-normal text-slate-500 dark:text-slate-400">
                            ({order.user.whatsapp}
                            {order.user.telegramUsername
                              ? ` · Telegram: ${order.user.telegramUsername}`
                              : ''}
                            )
                          </span>
                        </p>

                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Livraison :{' '}
                          <a
                            href={getGoogleMapsRouteUrl(order.user.adresseReelle)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Cliquer pour voir l’itinéraire sur Google Maps"
                            className="inline-flex items-center gap-1 font-semibold text-[#0b3fd6] underline decoration-[#0b3fd6]/40 underline-offset-2 hover:decoration-[#0b3fd6] dark:text-[#7aa2ff] dark:decoration-[#7aa2ff]/40"
                          >
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#e82412] dark:text-[#ff7854]" />
                            <span>{order.user.adresseReelle}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 opacity-75" />
                          </a>{' '}
                          · Date souhaitée par le client :{' '}
                          <span className="font-semibold capitalize text-[#e82412] dark:text-amber-300">
                            {order.estimatedDeliveryDate}
                          </span>
                        </p>

                        <p className="text-xs text-slate-700 dark:text-slate-200">
                          {order.creationType} ·{' '}
                          <span className="font-mono-tabular font-semibold">
                            {order.dimensionsLabel}
                          </span>{' '}
                          · {order.frameName} (×{order.quantity}) ·{' '}
                          <span className="font-semibold text-[#0b3fd6] dark:text-[#7aa2ff]">
                            {formatColorStyleLabel(
                              order.colorStyle,
                              order.customColorNote
                            )}
                          </span>
                        </p>

                        <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                          Fichier HD : {order.sourceFileName}
                          {order.imageWidthPx && order.imageHeightPx
                            ? ` · ${order.imageWidthPx} × ${order.imageHeightPx} px`
                            : ''}
                          {order.fileSizeBytes
                            ? ` · ${formatBytes(order.fileSizeBytes)}`
                            : ''}
                        </p>

                        {isInDelivery && order.enRouteAt && (
                          <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                            Livraison en cours signalée ({order.enRouteChannel || 'Dashboard'}) le {order.enRouteAt}
                          </p>
                        )}

                        {order.deliveryInvoice && (
                          <p className="font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            Facture de livraison : {order.deliveryInvoice.invoiceNumber} · générée le {order.deliveryInvoice.generatedAt}
                          </p>
                        )}

                        {order.notes && (
                          <p className="rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 dark:bg-[#0d1222] dark:text-slate-300">
                            Note client : {order.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Actions: Status + Print Slip + Delivery Invoice + En route + Download HD Photo */}
                    <div className="flex flex-wrap items-center gap-2.5 lg:flex-col lg:items-end">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`status-${order.orderNumber}`}
                          className="text-[11px] font-medium text-slate-500 dark:text-slate-400"
                        >
                          Statut :
                        </label>
                        <select
                          id={`status-${order.orderNumber}`}
                          value={
                            order.status === 'En route pour livraison'
                              ? 'En cours de livraison'
                              : order.status || 'En attente'
                          }
                          onChange={(e) =>
                            void handleOrderStatusChange(
                              order.orderNumber,
                              e.target.value as OrderStatus
                            )
                          }
                          className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                        >
                          <option value="En attente">En attente</option>
                          <option value="En impression HD">En impression HD</option>
                          <option value="En cours de livraison">
                            En cours de livraison
                          </option>
                          <option value="Livré">Livré</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                        {downloadUrl && (
                          <a
                            href={downloadUrl}
                            download={`${order.orderNumber}_${order.sourceFileName}`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0b3fd6] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0832ad] whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Télécharger photo HD</span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => setPrintableOrder(order)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0b1538] transition-colors hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-[#0d1222] dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          <span>Imprimer bon de commande</span>
                        </button>

                        <button
                          type="button"
                          disabled={pdfGeneratingOrderNumber === order.orderNumber}
                          onClick={() => void handleDownloadOrderPdf(order)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0b3fd6]/35 bg-[#0b3fd6]/5 px-3.5 py-2 text-xs font-semibold text-[#0b3fd6] transition-colors hover:bg-[#0b3fd6]/10 disabled:opacity-60 whitespace-nowrap dark:border-[#6696ff]/40 dark:text-[#7aa2ff]"
                        >
                          <FileDown className="h-3.5 w-3.5" />
                          <span>
                            {pdfGeneratingOrderNumber === order.orderNumber
                              ? 'PDF...'
                              : 'Bon PDF'}
                          </span>
                        </button>

                        {hasDeliveryInvoice && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setAutoGeneratedInvoiceBanner(null);
                                setPrintableInvoiceOrder(order);
                              }}
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-600/10 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-600/20 whitespace-nowrap dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              <span>Facture de livraison</span>
                            </button>

                            <button
                              type="button"
                              disabled={
                                invoicePdfGeneratingOrderNumber === order.orderNumber
                              }
                              onClick={() =>
                                void handleDownloadDeliveryInvoicePdf(order)
                              }
                              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-600/35 bg-white px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 disabled:opacity-60 whitespace-nowrap dark:border-emerald-500/35 dark:bg-[#0d1222] dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                            >
                              <FileDown className="h-3.5 w-3.5" />
                              <span>
                                {invoicePdfGeneratingOrderNumber === order.orderNumber
                                  ? 'PDF...'
                                  : 'Facture PDF'}
                              </span>
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => openEnRouteModal(order)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700 whitespace-nowrap"
                        >
                          <Truck className="h-3.5 w-3.5" />
                          <span>Je suis en route</span>
                        </button>

                        {confirmDeleteOrderNumber !== order.orderNumber ? (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteOrderNumber(order.orderNumber)
                            }
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-[#e82412] transition-colors hover:bg-red-50 whitespace-nowrap dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Supprimer</span>
                          </button>
                        ) : (
                          <div className="flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 dark:border-red-500/40 dark:bg-red-950/30">
                            <span className="text-[11px] font-semibold text-red-800 dark:text-red-200">
                              Supprimer ?
                            </span>
                            <button
                              type="button"
                              disabled={deletingOrderNumber === order.orderNumber}
                              onClick={() => void handleDeleteAdminOrder(order)}
                              className="rounded bg-[#e82412] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#c81d0d] disabled:opacity-60"
                            >
                              {deletingOrderNumber === order.orderNumber
                                ? '...'
                                : 'Confirmer'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingOrderNumber === order.orderNumber}
                              onClick={() => setConfirmDeleteOrderNumber(null)}
                              className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#111629] dark:text-slate-200"
                            >
                              Annuler
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. Pricing Loader Tab */}
      {adminTab === 'pricing' && (
        <form
          onSubmit={handleSavePricing}
          className="space-y-8 rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-[#111629]"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
                Chargement des tarifs (Dimensions &amp; Cadres)
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Modifiez vos prix en dollars ($) : les calculs de l’onglet « Commander »
                se mettent à jour automatiquement.
              </p>
            </div>
            <button
              type="submit"
              disabled={pricingSaving}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0b3fd6] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0832ad] disabled:opacity-70 whitespace-nowrap shrink-0"
            >
              <DollarSign className="h-4 w-4" />
              <span>
                {pricingSaving ? 'Enregistrement...' : 'Enregistrer tous les prix'}
              </span>
            </button>
          </div>

          {pricingError && (
            <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-200">
              {pricingError}
            </p>
          )}

          {pricingFeedback && (
            <p className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{pricingFeedback}</span>
            </p>
          )}

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-6">
              <h3 className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                Prix par format (A1 à A7)
              </h3>
              <div className="space-y-2.5">
                {draftDimensions
                  .filter((d) => d.code !== SizeCode.CUSTOM)
                  .map((dim) => (
                    <div
                      key={dim.code}
                      className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#0b1538] dark:text-white">
                          {dim.code}
                        </p>
                        <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                          {dim.dimensionsMm}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          step="1"
                          placeholder="0"
                          value={dim.basePriceUsd === 0 ? '' : dim.basePriceUsd}
                          aria-label={`Prix format ${dim.code}`}
                          onChange={(e) => {
                            pricingDirtyRef.current = true;
                            const raw = e.target.value;
                            const val =
                              raw === '' ? 0 : Math.max(0, Number(raw) || 0);
                            setDraftDimensions((prev) =>
                              prev.map((item) =>
                                item.code === dim.code
                                  ? { ...item, basePriceUsd: val }
                                  : item
                              )
                            );
                          }}
                          className="font-mono-tabular min-h-[40px] w-24 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-right text-sm font-semibold text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                        />
                        <span className="text-xs font-semibold text-slate-500">$</span>
                      </div>
                    </div>
                  ))}
              </div>

              <div className="rounded-xl bg-slate-50 p-4 space-y-3 dark:bg-[#0d1222]">
                <p className="text-xs font-bold text-[#0b1538] dark:text-white">
                  Formule format Sur mesure
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="custom-base-usd"
                      className="mb-1 block text-[11px] text-slate-600 dark:text-slate-400"
                    >
                      Frais fixes ($)
                    </label>
                    <input
                      id="custom-base-usd"
                      type="number"
                      min={0}
                      placeholder="0"
                      value={customBaseUsd === 0 ? '' : customBaseUsd}
                      onChange={(e) => {
                        pricingDirtyRef.current = true;
                        const raw = e.target.value;
                        setCustomBaseUsd(
                          raw === '' ? 0 : Math.max(0, Number(raw) || 0)
                        );
                      }}
                      className="font-mono-tabular min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#111629] dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="custom-m2-usd"
                      className="mb-1 block text-[11px] text-slate-600 dark:text-slate-400"
                    >
                      Tarif par m² ($)
                    </label>
                    <input
                      id="custom-m2-usd"
                      type="number"
                      min={0}
                      placeholder="0"
                      value={customPerM2Usd === 0 ? '' : customPerM2Usd}
                      onChange={(e) => {
                        pricingDirtyRef.current = true;
                        const raw = e.target.value;
                        setCustomPerM2Usd(
                          raw === '' ? 0 : Math.max(0, Number(raw) || 0)
                        );
                      }}
                      className="font-mono-tabular min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#111629] dark:text-white"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4 lg:col-span-6">
              <h3 className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                Suppléments par type de cadre
              </h3>
              <div className="space-y-2.5">
                {draftFrames.map((frame) => (
                  <div
                    key={frame.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#0b1538] dark:text-white">
                        {frame.name}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {frame.material}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-slate-500">+</span>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        placeholder="0"
                        value={frame.supplementUsd === 0 ? '' : frame.supplementUsd}
                        aria-label={`Supplément ${frame.name}`}
                        onChange={(e) => {
                          pricingDirtyRef.current = true;
                          const raw = e.target.value;
                          const val =
                            raw === '' ? 0 : Math.max(0, Number(raw) || 0);
                          setDraftFrames((prev) =>
                            prev.map((item) =>
                              item.id === frame.id
                                ? { ...item, supplementUsd: val }
                                : item
                            )
                          );
                        }}
                        className="font-mono-tabular min-h-[40px] w-24 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-right text-sm font-semibold text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                      />
                      <span className="text-xs font-semibold text-slate-500">$</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </form>
      )}

      {/* 2b. Delivery Fee Configuration Tab */}
      {adminTab === 'delivery' && (
        <form
          onSubmit={handleSaveDelivery}
          className="space-y-8 rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-[#111629]"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center dark:border-slate-800">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b3fd6] dark:text-[#7aa2ff]">
                <Truck className="h-4 w-4" />
                <span>Paramètres d’expédition &amp; Livraison</span>
              </div>
              <h2 className="mt-1 font-display text-lg font-bold text-[#0b1538] dark:text-white">
                Préciser les frais de livraison
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Définissez votre tarif de livraison standard, un éventuel seuil de gratuité et des tarifs par zone ou commune. Ces frais s’ajoutent automatiquement au devis et aux factures clients.
              </p>
            </div>
            <button
              type="submit"
              disabled={deliverySaving}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0b3fd6] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0832ad] disabled:opacity-70 whitespace-nowrap shrink-0"
            >
              <Save className="h-4 w-4" />
              <span>
                {deliverySaving
                  ? 'Enregistrement...'
                  : 'Enregistrer les frais de livraison'}
              </span>
            </button>
          </div>

          {deliveryError && (
            <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-200">
              {deliveryError}
            </p>
          )}

          {deliveryFeedback && (
            <p className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{deliveryFeedback}</span>
            </p>
          )}

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left Column: Standard Fee, Free Threshold & Note */}
            <div className="space-y-5 lg:col-span-5">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2 dark:border-slate-800">
                <label
                  htmlFor="adm-delivery-default-fee"
                  className="block text-xs font-bold text-[#0b1538] dark:text-white"
                >
                  Frais de livraison standard ($)
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Montant appliqué par défaut (laisser 0 pour une livraison standard offerte).
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    id="adm-delivery-default-fee"
                    type="number"
                    min={0}
                    step="0.5"
                    placeholder="0"
                    value={defaultDeliveryFeeUsd === 0 ? '' : defaultDeliveryFeeUsd}
                    onChange={(e) => {
                      deliveryDirtyRef.current = true;
                      const raw = e.target.value;
                      setDefaultDeliveryFeeUsd(
                        raw === '' ? 0 : Math.max(0, Number(raw) || 0)
                      );
                    }}
                    className="font-mono-tabular min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-[#0b1538] focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                  />
                  <span className="text-sm font-bold text-slate-500">$</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2 dark:border-slate-800">
                <label
                  htmlFor="adm-delivery-free-over"
                  className="block text-xs font-bold text-[#0b1538] dark:text-white"
                >
                  Livraison gratuite à partir de ($)
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Offre automatiquement la livraison si le sous-total des articles atteint ce montant (laisser 0 pour désactiver).
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <input
                    id="adm-delivery-free-over"
                    type="number"
                    min={0}
                    step="1"
                    placeholder="0 (désactivé)"
                    value={freeOverUsd === 0 ? '' : freeOverUsd}
                    onChange={(e) => {
                      deliveryDirtyRef.current = true;
                      const raw = e.target.value;
                      setFreeOverUsd(
                        raw === '' ? 0 : Math.max(0, Number(raw) || 0)
                      );
                    }}
                    className="font-mono-tabular min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-[#0b1538] focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                  />
                  <span className="text-sm font-bold text-slate-500">$</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2 dark:border-slate-800">
                <label
                  htmlFor="adm-delivery-note"
                  className="block text-xs font-bold text-[#0b1538] dark:text-white"
                >
                  Précision sur la livraison (affichée au client)
                </label>
                <textarea
                  id="adm-delivery-note"
                  rows={3}
                  maxLength={500}
                  value={deliveryNote}
                  onChange={(e) => {
                    deliveryDirtyRef.current = true;
                    setDeliveryNote(e.target.value);
                  }}
                  placeholder="Ex. : Livraison à domicile le jour même à Kinshasa, paiement des frais à la réception ou inclus sur facture."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs leading-relaxed text-[#0b1538] placeholder:text-slate-400 focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                />
              </div>
            </div>

            {/* Right Column: Zones / Quartiers */}
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                    Tarifs par zone / commune (facultatif)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Si vous ajoutez des zones, le client pourra choisir la sienne dans « Commander » ({draftDeliveryZones.length}/20).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={draftDeliveryZones.length >= 20}
                  onClick={handleAddDeliveryZone}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0b3fd6]/35 bg-[#0b3fd6]/5 px-3.5 py-2 text-xs font-semibold text-[#0b3fd6] transition-colors hover:bg-[#0b3fd6]/10 disabled:opacity-50 whitespace-nowrap shrink-0 dark:border-[#6696ff]/40 dark:bg-[#2457e8]/15 dark:text-[#7aa2ff]"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>Ajouter une zone</span>
                </button>
              </div>

              {draftDeliveryZones.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center dark:border-slate-700 dark:bg-[#0d1222]">
                  <p className="text-xs font-medium text-[#0b1538] dark:text-slate-200">
                    Aucune zone spécifique configurée.
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Le tarif standard ({defaultDeliveryFeeUsd.toFixed(2).replace('.', ',')} $) s’applique partout. Cliquez sur « Ajouter une zone » pour différencier vos tarifs par commune ou ville.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {draftDeliveryZones.map((zone, idx) => (
                    <div
                      key={zone.id}
                      className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 dark:border-slate-800"
                    >
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                        <div className="flex-1">
                          <label
                            htmlFor={`zone-name-${zone.id}`}
                            className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                          >
                            Zone / Commune #{idx + 1}
                          </label>
                          <input
                            id={`zone-name-${zone.id}`}
                            type="text"
                            maxLength={100}
                            value={zone.name}
                            onChange={(e) => {
                              deliveryDirtyRef.current = true;
                              const val = e.target.value;
                              setDraftDeliveryZones((prev) =>
                                prev.map((z) =>
                                  z.id === zone.id ? { ...z, name: val } : z
                                )
                              );
                            }}
                            placeholder="Ex. : Gombe / Centre-ville"
                            className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                          />
                        </div>

                        <div className="flex items-end gap-2 shrink-0">
                          <div>
                            <label
                              htmlFor={`zone-fee-${zone.id}`}
                              className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
                            >
                              Frais ($)
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                id={`zone-fee-${zone.id}`}
                                type="number"
                                min={0}
                                step="0.5"
                                placeholder="0"
                                value={zone.feeUsd === 0 ? '' : zone.feeUsd}
                                onChange={(e) => {
                                  deliveryDirtyRef.current = true;
                                  const raw = e.target.value;
                                  const val =
                                    raw === '' ? 0 : Math.max(0, Number(raw) || 0);
                                  setDraftDeliveryZones((prev) =>
                                    prev.map((z) =>
                                      z.id === zone.id ? { ...z, feeUsd: val } : z
                                    )
                                  );
                                }}
                                className="font-mono-tabular min-h-[40px] w-24 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-right text-sm font-semibold text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                              />
                              <span className="text-xs font-semibold text-slate-500">$</span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              deliveryDirtyRef.current = true;
                              setDraftDeliveryZones((prev) =>
                                prev.filter((z) => z.id !== zone.id)
                              );
                            }}
                            aria-label={`Supprimer la zone ${zone.name || idx + 1}`}
                            className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-lg border border-red-200 text-[#e82412] transition-colors hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <input
                          type="text"
                          maxLength={160}
                          value={zone.note || ''}
                          onChange={(e) => {
                            deliveryDirtyRef.current = true;
                            const val = e.target.value;
                            setDraftDeliveryZones((prev) =>
                              prev.map((z) =>
                                z.id === zone.id ? { ...z, note: val } : z
                              )
                            );
                          }}
                          placeholder="Détail facultatif (ex. : Express 24h ou point de relais)"
                          aria-label={`Précision pour la zone ${zone.name || idx + 1}`}
                          className="min-h-[36px] w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-[#0b3fd6] focus:outline-none dark:border-slate-800 dark:bg-[#0c101d] dark:text-slate-200"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Live client summary preview */}
              <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-700 dark:bg-[#0d1222] dark:text-slate-300">
                <p className="font-bold text-[#0b1538] dark:text-white">
                  Aperçu de la règle active pour vos clients :
                </p>
                <p className="mt-1">
                  Tarif standard :{' '}
                  <span className="font-mono-tabular font-semibold text-[#0b3fd6] dark:text-[#7aa2ff]">
                    {defaultDeliveryFeeUsd === 0
                      ? 'Offerte (0,00 $)'
                      : `${defaultDeliveryFeeUsd.toFixed(2).replace('.', ',')} $`}
                  </span>
                  {freeOverUsd > 0 && (
                    <>
                      {' '}
                      · Gratuite dès{' '}
                      <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                        {freeOverUsd.toFixed(2).replace('.', ',')} $
                      </span>{' '}
                      de commande
                    </>
                  )}
                  {draftDeliveryZones.length > 0 &&
                    ` · ${draftDeliveryZones.length} zone(s) tarifaire(s)`}
                </p>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* 3. Served Clients Portraits + Paired Testimonial Tab */}
      {adminTab === 'gallery' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handlePublishArtwork}
            className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#111629]"
          >
            <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
              Poster une réalisation &amp; son témoignage
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              La photo s’affiche uniquement dans la Vitrine (sans apparaître sur le cadran d’accueil ni en double), et le témoignage s’affiche seul dans la section Témoignages.
            </p>

            {galleryError && (
              <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-200">
                {galleryError}
              </p>
            )}

            {galleryFeedback && (
              <p className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200">
                {galleryFeedback}
              </p>
            )}

            <div>
              <label
                htmlFor="adm-art-img"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Photo du portrait réalisé
              </label>
              <label
                htmlFor="adm-art-img"
                className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-semibold text-[#0b1538] hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0d1222] dark:text-white dark:hover:bg-[#161e38]"
              >
                <ImagePlus className="h-4 w-4 text-[#0b3fd6]" />
                <span>
                  {newImageUrl
                    ? 'Photo chargée et prête ✓'
                    : 'Importer la photo du portrait réalisé'}
                </span>
              </label>
              <input
                id="adm-art-img"
                type="file"
                accept="image/*"
                onChange={handleArtworkImageSelect}
                className="sr-only"
              />
              {newImageUrl && (
                <div className="mx-auto mt-3 w-32">
                  <ArtworkCanvas
                    imageUrl={newImageUrl}
                    frameId={newFrame}
                    title={newTitle || 'Aperçu vitrine'}
                    aspectClass="aspect-[3/4]"
                  />
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="adm-art-title"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Titre du portrait <span className="text-[#e82412]">*</span>
              </label>
              <input
                id="adm-art-title"
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Ex. Portrait Famille Mbuyi"
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="adm-art-client"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Nom du client servi
                </label>
                <input
                  id="adm-art-client"
                  type="text"
                  value={newClientName}
                  onChange={(e) => setNewClientName(e.target.value)}
                  placeholder="Ex. Patrick Mbuyi"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="adm-art-city"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Ville
                </label>
                <input
                  id="adm-art-city"
                  type="text"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="Kinshasa"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="adm-art-cat"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Catégorie
                </label>
                <select
                  id="adm-art-cat"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as ArtworkCategory)}
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                >
                  <option value={ArtworkCategory.PORTRAITS}>Portraits</option>
                  <option value={ArtworkCategory.AFFICHES}>Affiches &amp; Design</option>
                  <option value={ArtworkCategory.ENCADREMENTS}>Tableaux Encadrés</option>
                  <option value={ArtworkCategory.FUSAIN}>Art &amp; Fusain</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="adm-art-frame"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Cadre utilisé
                </label>
                <select
                  id="adm-art-frame"
                  value={newFrame}
                  onChange={(e) => setNewFrame(e.target.value as FrameTypeId)}
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                >
                  <option value={FrameTypeId.BOIS_NOBLE}>Bois Noble</option>
                  <option value={FrameTypeId.DORE_ROYAL}>Doré Royal</option>
                  <option value={FrameTypeId.ALU_NOIR}>Alu Noir</option>
                  <option value={FrameTypeId.PASSE_PARTOUT}>Sous Verre</option>
                  <option value={FrameTypeId.TOILE_TENDUE}>Toile Tendue</option>
                  <option value={FrameTypeId.CAISSE_AMERICAINE}>Caisse Américaine</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="adm-art-desc"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Description courte
              </label>
              <input
                id="adm-art-desc"
                type="text"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Ex. Portrait livré et encadré au domicile du client"
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="adm-art-quote"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Témoignage du client (affiché en bas de son portrait)
              </label>
              <textarea
                id="adm-art-quote"
                rows={3}
                value={newTestimonial}
                onChange={(e) => setNewTestimonial(e.target.value)}
                placeholder="Ex. Très satisfait de la netteté et de la finition du cadre..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={gallerySaving}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#e82412] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#c81d0d] disabled:opacity-70"
            >
              <PlusCircle className="h-4 w-4" />
              <span>
                {gallerySaving ? 'Publication...' : 'Publier sur la page Accueil'}
              </span>
            </button>
          </form>

          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#111629]">
            <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
              Portraits publiés &amp; leurs témoignages associés
            </h2>
            {artworks.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500 dark:bg-[#0d1222] dark:text-slate-400">
                Aucun portrait publié pour le moment. Importez la photo d’un client servi
                et son témoignage dans le formulaire ci-contre.
              </p>
            ) : (
              <div className="space-y-4">
                {artworks.map((art) => {
                  const isEditing = editingQuoteId === art.id;
                  return (
                    <div
                      key={art.id}
                      className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-16 shrink-0">
                          <ArtworkCanvas
                            styleType={art.visualStyle}
                            imageUrl={art.customImageUrl}
                            fallbackImageUrl={art.fallbackImageUrl}
                            frameId={art.frame}
                            title={art.title}
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="truncate text-sm font-bold text-[#0b1538] dark:text-white">
                            {art.title}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {art.clientName ? `${art.clientName} · ` : ''}
                            {art.clientCity} · {art.category}
                          </p>

                          {!isEditing ? (
                            <div className="pt-1">
                              {art.testimonialQuote ? (
                                <p className="text-xs italic text-slate-600 dark:text-slate-300">
                                  « {art.testimonialQuote} »
                                </p>
                              ) : (
                                <p className="text-xs text-slate-400">
                                  Aucun témoignage associé.
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="mt-2 space-y-2">
                              <textarea
                                rows={2}
                                value={editingQuoteText}
                                onChange={(e) => setEditingQuoteText(e.target.value)}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleSaveTestimonialEdit(
                                      art.id,
                                      editingQuoteText.trim()
                                    )
                                  }
                                  className="rounded-md bg-[#0b3fd6] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0832ad]"
                                >
                                  Enregistrer
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingQuoteId(null)}
                                  className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
                                >
                                  Annuler
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingQuoteId(art.id);
                              setEditingQuoteText(art.testimonialQuote || '');
                            }}
                            aria-label={`Modifier le témoignage de ${art.title}`}
                            title="Modifier le témoignage sous ce portrait"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-[#0b3fd6] dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteGalleryItem(art.id)}
                            aria-label={`Supprimer ${art.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-[#e82412] dark:hover:bg-red-950/40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Contacts Configuration Tab */}
      {adminTab === 'contacts' && (
        <form
          onSubmit={handleSaveContacts}
          className="max-w-2xl space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-[#111629]"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
              Configurer les contacts de PortAlad
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Ces coordonnées s’affichent dans l’onglet « Lisez-nous », dans le pied de page
              et servent à la confirmation WhatsApp.
            </p>
          </div>

          {contactError && (
            <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-200">
              {contactError}
            </p>
          )}

          {contactFeedback && (
            <p className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{contactFeedback}</span>
            </p>
          )}

          <div className="space-y-4">
            <div>
              <label
                htmlFor="adm-numero"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Numéro <span className="text-[#e82412]">*</span>
              </label>
              <PhoneCountryInput
                id="adm-numero"
                selectId="adm-numero-country"
                required
                value={numero}
                onChange={(val) => {
                  contactsDirtyRef.current = true;
                  setNumero(val);
                }}
                ariaLabelSelect="Indice de pays pour le numéro PortAlad"
              />
            </div>

            <div>
              <label
                htmlFor="adm-email"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                E-mail <span className="text-[#e82412]">*</span>
              </label>
              <input
                id="adm-email"
                type="email"
                required
                value={email}
                onChange={(e) => {
                  contactsDirtyRef.current = true;
                  setEmail(e.target.value);
                }}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="adm-site"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Site internet (facultatif)
            </label>
            <input
              id="adm-site"
              type="url"
              value={siteInternet}
              onChange={(e) => {
                contactsDirtyRef.current = true;
                setSiteInternet(e.target.value);
              }}
              placeholder="https://www.portalad.art"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="adm-platform"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Groupe
              </label>
              <select
                id="adm-platform"
                value={groupePlateforme}
                onChange={(e) => {
                  contactsDirtyRef.current = true;
                  setGroupePlateforme(e.target.value as 'WhatsApp' | 'Telegram');
                }}
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="Telegram">Telegram</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="adm-group-link"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Lien Groupe WhatsApp ou Telegram
              </label>
              <input
                id="adm-group-link"
                type="url"
                value={groupeLien}
                onChange={(e) => {
                  contactsDirtyRef.current = true;
                  setGroupeLien(e.target.value);
                }}
                placeholder="https://chat.whatsapp.com/..."
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="adm-whatsapp-channel"
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Lien de chaîne WhatsApp (facultatif)
            </label>
            <input
              id="adm-whatsapp-channel"
              type="url"
              value={chaineWhatsapp}
              onChange={(e) => {
                contactsDirtyRef.current = true;
                setChaineWhatsapp(e.target.value);
              }}
              placeholder="https://whatsapp.com/channel/..."
              className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={contactSaving}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0b3fd6] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0832ad] disabled:opacity-70"
          >
            <Save className="h-4 w-4" />
            <span>
              {contactSaving ? 'Enregistrement...' : 'Enregistrer les contacts'}
            </span>
          </button>
        </form>
      )}

      {/* 5. Hero Vitrine Atelier PortAlad Manager Tab (Photos & Shorts Vidéo) */}
      {adminTab === 'vitrine' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handlePublishVitrinePhoto}
            className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#111629]"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#0b3fd6] dark:text-[#7aa2ff]" />
              <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
                Publier sur la Vitrine Atelier PortAlad
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ajoutez des photos encadrées ou des Shorts vidéo promotionnels en
              haut de la page d’accueil pour présenter vos œuvres en mouvement.
            </p>

            {/* Mode Switcher: Photo vs Short Vidéo */}
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-[#0d1222]">
              <button
                type="button"
                onClick={() => {
                  setVitrineMediaMode('image');
                  setVitrineError(null);
                }}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  vitrineMediaMode === 'image'
                    ? 'bg-white text-[#0b3fd6] shadow-sm dark:bg-[#161e38] dark:text-[#7aa2ff]'
                    : 'text-slate-600 hover:text-[#0b1538] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Photo encadrée</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setVitrineMediaMode('video');
                  setVitrineError(null);
                }}
                className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors ${
                  vitrineMediaMode === 'video'
                    ? 'bg-white text-[#e82412] shadow-sm dark:bg-[#161e38] dark:text-[#ff7854]'
                    : 'text-slate-600 hover:text-[#0b1538] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                <span>Short Vidéo</span>
              </button>
            </div>

            {vitrineError && (
              <p className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-200">
                {vitrineError}
              </p>
            )}

            {vitrineFeedback && (
              <p className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{vitrineFeedback}</span>
              </p>
            )}

            {vitrineMediaMode === 'image' ? (
              <div>
                <label
                  htmlFor="adm-vitrine-img"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Photo pour la Vitrine d’accueil{' '}
                  <span className="text-[#e82412]">*</span>
                </label>
                <label
                  htmlFor="adm-vitrine-img"
                  className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-semibold text-[#0b1538] hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0d1222] dark:text-white dark:hover:bg-[#161e38]"
                >
                  <ImagePlus className="h-4 w-4 text-[#0b3fd6]" />
                  <span>
                    {vitrineImageUrl
                      ? 'Photo chargée et prête ✓'
                      : 'Importer une photo de portrait encadré'}
                  </span>
                </label>
                <input
                  id="adm-vitrine-img"
                  type="file"
                  accept="image/*"
                  onChange={handleVitrineImageSelect}
                  className="sr-only"
                />
                {vitrineImageUrl && (
                  <div className="mx-auto mt-3 aspect-[4/5] w-36 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-[#0b0f1d]">
                    <img
                      src={vitrineImageUrl}
                      alt="Aperçu Vitrine Atelier PortAlad"
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="adm-vitrine-video"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Importer un Short Vidéo (MP4, WebM, MOV · max 35 Mo)
                  </label>
                  <label
                    htmlFor="adm-vitrine-video"
                    className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs font-semibold text-[#0b1538] hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0d1222] dark:text-white dark:hover:bg-[#161e38]"
                  >
                    <Video className="h-4 w-4 text-[#e82412]" />
                    <span className="truncate">
                      {vitrineVideoFile
                        ? `${vitrineVideoFile.name} (${(
                            vitrineVideoFile.size /
                            (1024 * 1024)
                          ).toFixed(1)} Mo) ✓`
                        : 'Choisir une vidéo Short depuis téléphone / PC'}
                    </span>
                  </label>
                  <input
                    id="adm-vitrine-video"
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
                    onChange={handleVitrineVideoSelect}
                    className="sr-only"
                  />
                </div>

                <div>
                  <label
                    htmlFor="adm-vitrine-video-link"
                    className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    <Link2 className="h-3.5 w-3.5 text-[#0b3fd6]" />
                    <span>Ou coller un lien YouTube Shorts / MP4</span>
                  </label>
                  <input
                    id="adm-vitrine-video-link"
                    type="url"
                    value={vitrineVideoLink}
                    onChange={(e) => {
                      const val = e.target.value;
                      setVitrineVideoLink(val);
                      if (val.trim()) {
                        if (vitrineVideoPreviewUrl?.startsWith('blob:')) {
                          URL.revokeObjectURL(vitrineVideoPreviewUrl);
                        }
                        setVitrineVideoFile(null);
                        setVitrineVideoPreviewUrl(undefined);
                        setVitrineVideoPosterUrl(undefined);
                      }
                    }}
                    placeholder="https://youtube.com/shorts/..."
                    className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                  />
                </div>

                {vitrineVideoPreviewUrl && (
                  <div className="mx-auto mt-2 aspect-[9/16] w-36 overflow-hidden rounded-xl border border-slate-200 bg-black dark:border-slate-700">
                    <video
                      src={vitrineVideoPreviewUrl}
                      poster={vitrineVideoPosterUrl}
                      controls
                      muted
                      loop
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                {!vitrineVideoPreviewUrl &&
                  extractYouTubeVideoId(vitrineVideoLink) && (
                    <div className="mx-auto mt-2 aspect-[9/16] w-36 overflow-hidden rounded-xl border border-slate-200 bg-black dark:border-slate-700">
                      <iframe
                        src={`https://www.youtube.com/embed/${extractYouTubeVideoId(
                          vitrineVideoLink
                        )}?rel=0&playsinline=1`}
                        title="Aperçu Short YouTube"
                        allow="autoplay; encrypted-media; picture-in-picture"
                        className="h-full w-full border-0"
                      />
                    </div>
                  )}
              </div>
            )}

            <div>
              <label
                htmlFor="adm-vitrine-title"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Titre affiché sur la vitrine{' '}
                <span className="text-[#e82412]">*</span>
              </label>
              <input
                id="adm-vitrine-title"
                type="text"
                required
                value={vitrineTitle}
                onChange={(e) => setVitrineTitle(e.target.value)}
                placeholder={
                  vitrineMediaMode === 'video'
                    ? 'Ex. Coulisses encadrement bois noble en 30s'
                    : 'Ex. Portrait royal au crayon & cadre doré'
                }
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="adm-vitrine-subtitle"
                className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Sous-titre / description courte (facultatif)
              </label>
              <input
                id="adm-vitrine-subtitle"
                type="text"
                value={vitrineSubtitle}
                onChange={(e) => setVitrineSubtitle(e.target.value)}
                placeholder={
                  vitrineMediaMode === 'video'
                    ? 'Ex. Promo A2 encadré · Livraison rapide Kinshasa'
                    : 'Ex. Tirage haute définition & cadre bois noble'
                }
                className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={vitrineSaving}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0b3fd6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0832ad] disabled:opacity-70"
            >
              <PlusCircle className="h-4 w-4" />
              <span>
                {vitrineSaving
                  ? vitrineMediaMode === 'video'
                    ? 'Téléversement du Short en cours...'
                    : 'Enregistrement en cours...'
                  : vitrineMediaMode === 'video'
                    ? 'Publier ce Short sur la Vitrine'
                    : 'Ajouter à la Vitrine Atelier'}
              </span>
            </button>
          </form>

          <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#111629]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
                Médias affichés sur la Vitrine (
                {customVitrinePhotos.length + defaultVitrinePhotos.length})
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {customVitrinePhotos.length} ajouté(s) par vous (
                {
                  customVitrinePhotos.filter((v) => v.mediaType === 'video')
                    .length
                }{' '}
                short(s))
              </span>
            </div>

            <div className="space-y-3">
              {[...customVitrinePhotos, ...defaultVitrinePhotos].map((item) => {
                const isVideo = item.mediaType === 'video';
                const ytId = isVideo ? extractYouTubeVideoId(item.src) : null;
                const thumbSrc = isVideo
                  ? item.posterUrl ||
                    (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : '')
                  : item.src;

                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-900 dark:bg-[#0b0f1d]">
                      {thumbSrc ? (
                        <img
                          src={thumbSrc}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : isVideo ? (
                        <video
                          src={item.src}
                          muted
                          playsInline
                          preload="metadata"
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                      {isVideo && (
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#0b1538] shadow-sm">
                            <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-[#0b1538] dark:text-white">
                          {item.title}
                        </p>
                        {isVideo && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#e82412]/10 px-2 py-0.5 text-[10px] font-bold text-[#e82412] dark:bg-[#ff7854]/20 dark:text-[#ff7854]">
                            <Film className="h-2.5 w-2.5" />
                            <span>SHORT VIDÉO</span>
                          </span>
                        )}
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            item.isDefault
                              ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              : 'bg-[#0b3fd6]/10 text-[#0b3fd6] dark:bg-[#2457e8]/20 dark:text-[#7aa2ff]'
                          }`}
                        >
                          {item.isDefault ? 'Vitrine de base' : 'Ajouté par vous'}
                        </span>
                      </div>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.subtitle}
                      </p>
                    </div>
                    {!item.isDefault && (
                      <button
                        type="button"
                        disabled={deletingVitrineId === item.id}
                        onClick={() => void handleRemoveVitrinePhoto(item)}
                        aria-label={`Retirer ${item.title} de la vitrine`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 text-[#e82412] transition-colors hover:bg-red-50 disabled:opacity-60 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 6. Platform Visits Analytics Tab */}
      {adminTab === 'visits' && (() => {
        const ownerVisitorKey = getStoredVisitorKey();
        const seenKeys = new Set<string>();
        const uniqueVisits = recentVisits.filter((v) => {
          if (v.isOwnerDevice) return false;
          if (ownerVisitorKey && v.visitorKey === ownerVisitorKey) return false;
          if (!v.visitorKey) return true;
          if (seenKeys.has(v.visitorKey)) return false;
          seenKeys.add(v.visitorKey);
          return true;
        });

        const last7Days = Array.from({ length: 7 }, (_, offset) => {
          const d = new Date();
          d.setDate(d.getDate() - (6 - offset));
          const key = getLocalDayKey(d);
          const label = d.toLocaleDateString('fr-FR', {
            weekday: 'short',
            day: '2-digit',
          });
          const count = uniqueVisits.filter((v) => v.dayKey === key).length;
          return { key, label, count };
        });
        const maxDayCount = Math.max(1, ...last7Days.map((d) => d.count));

        const uniqueRecentVisitors = uniqueVisits.length;
        const mobileCount = uniqueVisits.filter(
          (v) => v.deviceType === 'Mobile'
        ).length;
        const desktopCount = uniqueVisits.filter(
          (v) => v.deviceType === 'Ordinateur'
        ).length;
        const tabletCount = uniqueVisits.filter(
          (v) => v.deviceType === 'Tablette'
        ).length;

        return (
          <div className="space-y-6">
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#111629]">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b3fd6] dark:text-[#7aa2ff]">
                  <BarChart3 className="h-4 w-4" />
                  <span>Statistiques d’audience PortAlad (appareil unique)</span>
                </div>
                <h2 className="mt-1 font-display text-lg font-bold text-[#0b1538] dark:text-white">
                  Suivi des visites de la plateforme
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Comptage par téléphone/appareil unique, indépendant du nombre de reconnexions. Votre appareil administrateur est automatiquement exclu.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={visitsLoading}
                  onClick={() => void refreshVisitCounts()}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#0b1538] hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${visitsLoading ? 'animate-spin' : ''}`}
                  />
                  <span>Rafraîchir</span>
                </button>

                {uniqueVisits.length > 0 && !confirmResetVisits && (
                  <button
                    type="button"
                    disabled={visitsLoading}
                    onClick={() => setConfirmResetVisits(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 px-3.5 py-2 text-xs font-semibold text-[#e82412] hover:bg-red-50 disabled:opacity-60 whitespace-nowrap dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Vider anciens tests</span>
                  </button>
                )}

                {confirmResetVisits && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={visitsLoading}
                      onClick={() => void handleResetAllVisits()}
                      className="inline-flex min-h-[40px] items-center rounded-lg bg-[#e82412] px-3 py-2 text-xs font-semibold text-white hover:bg-[#c81d0d] disabled:opacity-60 whitespace-nowrap"
                    >
                      Confirmer la remise à zéro
                    </button>
                    <button
                      type="button"
                      disabled={visitsLoading}
                      onClick={() => setConfirmResetVisits(false)}
                      className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      Annuler
                    </button>
                  </div>
                )}
              </div>
            </div>

            {visitsError && (
              <p className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-200">
                {visitsError}
              </p>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111629]">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>Visites aujourd’hui</span>
                  <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#0b1538] dark:text-white">
                  {visitCounts.todayVisits}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111629]">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>Visites ce mois</span>
                  <Calendar className="h-4 w-4 text-[#0b3fd6] dark:text-[#7aa2ff]" />
                </div>
                <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#0b1538] dark:text-white">
                  {visitCounts.monthVisits}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111629]">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>Total des visites</span>
                  <BarChart3 className="h-4 w-4 text-[#e82412] dark:text-[#ff7854]" />
                </div>
                <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#0b1538] dark:text-white">
                  {visitCounts.totalVisits}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 dark:border-slate-800 dark:bg-[#111629]">
                <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>Visiteurs uniques (récents)</span>
                  <Users className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                </div>
                <p className="font-mono-tabular mt-2 text-3xl font-bold text-[#0b1538] dark:text-white">
                  {uniqueRecentVisitors}
                </p>
              </div>
            </div>

            {/* 7-day trend + Device & Audience breakdown */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#111629]">
                <h3 className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                  Activité des 7 derniers jours
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Nombre d’appareils uniques enregistrés par jour
                </p>
                <div className="mt-6 grid h-40 grid-cols-7 items-end gap-2.5 border-b border-slate-200 pb-2 dark:border-slate-800">
                  {last7Days.map((day) => {
                    const heightPct = Math.max(
                      day.count > 0 ? 12 : 4,
                      Math.round((day.count / maxDayCount) * 100)
                    );
                    return (
                      <div
                        key={day.key}
                        className="flex h-full flex-col items-center justify-end gap-1.5"
                      >
                        <span className="font-mono-tabular text-[11px] font-semibold text-[#0b1538] dark:text-slate-200">
                          {day.count}
                        </span>
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full max-w-[36px] rounded-t-lg transition-all ${
                            day.count > 0
                              ? 'bg-[#0b3fd6] dark:bg-[#2457e8]'
                              : 'bg-slate-200 dark:bg-slate-800'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 grid grid-cols-7 gap-2.5 text-center text-[11px] text-slate-500 dark:text-slate-400">
                  {last7Days.map((day) => (
                    <span key={`lbl-${day.key}`} className="truncate capitalize">
                      {day.label}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#111629]">
                <h3 className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                  Répartition par type d’appareil (visiteurs uniques)
                </h3>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-[#0d1222]">
                    <span className="inline-flex items-center gap-2 font-medium text-[#0b1538] dark:text-slate-200">
                      <Smartphone className="h-4 w-4 text-[#0b3fd6]" />
                      Téléphone (Mobile)
                    </span>
                    <span className="font-mono-tabular font-bold text-[#0b1538] dark:text-white">
                      {mobileCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-[#0d1222]">
                    <span className="inline-flex items-center gap-2 font-medium text-[#0b1538] dark:text-slate-200">
                      <Monitor className="h-4 w-4 text-emerald-600" />
                      Ordinateur
                    </span>
                    <span className="font-mono-tabular font-bold text-[#0b1538] dark:text-white">
                      {desktopCount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 dark:bg-[#0d1222]">
                    <span className="inline-flex items-center gap-2 font-medium text-[#0b1538] dark:text-slate-200">
                      <Tablet className="h-4 w-4 text-amber-600" />
                      Tablette
                    </span>
                    <span className="font-mono-tabular font-bold text-[#0b1538] dark:text-white">
                      {tabletCount}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
                  <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <p className="text-slate-500 dark:text-slate-400">
                      Appareils uniques
                    </p>
                    <p className="font-mono-tabular mt-1 text-lg font-bold text-[#0b3fd6] dark:text-[#7aa2ff]">
                      {uniqueRecentVisitors}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                    <p className="text-slate-500 dark:text-slate-400">
                      Votre appareil admin
                    </p>
                    <p className="mt-1 text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      Non compté
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Recent visits log */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#111629]">
              <h3 className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                Derniers appareils enregistrés ({uniqueVisits.length})
              </h3>
              {uniqueVisits.length === 0 ? (
                <p className="mt-4 rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500 dark:bg-[#0d1222] dark:text-slate-400">
                  Aucune visite externe enregistrée pour le moment. Les nouveaux appareils
                  s’afficheront une seule fois ici.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="py-2.5 pr-4 font-semibold">Date &amp; heure</th>
                        <th className="py-2.5 pr-4 font-semibold">Appareil</th>
                        <th className="py-2.5 pr-4 font-semibold">Provenance</th>
                        <th className="py-2.5 pr-4 font-semibold">Page d’entrée</th>
                        <th className="py-2.5 pr-4 font-semibold">Statut</th>
                        <th className="py-2.5 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {uniqueVisits.slice(0, 35).map((visit) => (
                        <tr key={visit.id}>
                          <td className="font-mono-tabular py-2.5 pr-4 text-[#0b1538] dark:text-slate-200">
                            {visit.createdAtLabel}
                          </td>
                          <td className="py-2.5 pr-4 font-medium text-slate-700 dark:text-slate-300">
                            {visit.deviceType}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                            {visit.sourceLabel}
                          </td>
                          <td className="py-2.5 pr-4 capitalize text-slate-600 dark:text-slate-300">
                            {visit.landingTab}
                          </td>
                          <td className="py-2.5 pr-4">
                            <span
                              className="inline-flex rounded bg-[#0b3fd6]/10 px-2 py-0.5 text-[10px] font-semibold text-[#0b3fd6] dark:bg-[#2457e8]/20 dark:text-[#7aa2ff]"
                            >
                              Appareil unique
                            </span>
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              disabled={deletingVisitId === visit.id}
                              onClick={() => void handleDeleteVisitRow(visit.id)}
                              title={
                                visit.id.startsWith('DEV_')
                                  ? 'Exclure définitivement cet appareil des statistiques'
                                  : 'Supprimer cette ancienne entrée'
                              }
                              aria-label={
                                visit.id.startsWith('DEV_')
                                  ? 'Exclure cet appareil'
                                  : 'Supprimer cette visite'
                              }
                              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50 dark:hover:bg-red-950/30 dark:hover:text-red-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* HD Order Photo Lightbox Preview Modal */}
            {previewOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Photo HD de la commande ${previewOrder.orderNumber}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm print:hidden"
          onClick={() => setPreviewOrder(null)}
        >
          <div
            className="relative w-full max-w-2xl overflow-hidden rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#111629]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-mono-tabular text-xs font-bold text-[#0b3fd6] dark:text-[#7aa2ff]">
                  Commande #{previewOrder.orderNumber}
                </p>
                <p className="text-sm font-semibold text-[#0b1538] dark:text-white">
                  {previewOrder.user.prenom} {previewOrder.user.nom} —{' '}
                  {previewOrder.sourceFileName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOrder(null)}
                aria-label="Fermer l’aperçu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-auto rounded-xl bg-slate-100 p-2 dark:bg-[#0d1222]">
              <img
                src={getOrderPhotoUrl(previewOrder)}
                alt={previewOrder.sourceFileName}
                className="mx-auto max-h-[60vh] w-auto rounded-lg object-contain"
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                {previewOrder.imageWidthPx && previewOrder.imageHeightPx
                  ? `${previewOrder.imageWidthPx} × ${previewOrder.imageHeightPx} px · `
                  : ''}
                {formatBytes(previewOrder.fileSizeBytes)}
              </p>
              <a
                href={getOrderPhotoUrl(previewOrder)}
                download={`${previewOrder.orderNumber}_${previewOrder.sourceFileName}`}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0b3fd6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0832ad]"
              >
                <Download className="h-4 w-4" />
                <span>Télécharger la photo HD</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Printable Official Order Slip (Bon de Commande) */}
      {printableOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Bon de commande ${printableOrder.orderNumber}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm print:static print:block print:bg-transparent print:p-0"
          onClick={() => setPrintableOrder(null)}
        >
          <div
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 text-[#0b1538] shadow-2xl sm:p-8 print:max-h-none print:overflow-visible print:rounded-none print:p-0 print:shadow-none"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Screen-only toolbar */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 print:hidden">
              <p className="text-xs font-semibold text-slate-600">
                Aperçu avant impression ou export PDF — Bon de commande officiel PortAlad
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0b3fd6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0832ad]"
                >
                  <Printer className="h-4 w-4" />
                  <span>Imprimer maintenant</span>
                </button>
                <button
                  type="button"
                  disabled={pdfGeneratingOrderNumber === printableOrder.orderNumber}
                  onClick={() => void handleDownloadOrderPdf(printableOrder)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#e82412] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c81d0d] disabled:opacity-60"
                >
                  <FileDown className="h-4 w-4" />
                  <span>
                    {pdfGeneratingOrderNumber === printableOrder.orderNumber
                      ? 'Génération PDF...'
                      : 'Télécharger en PDF'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintableOrder(null)}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                  <span>Fermer</span>
                </button>
              </div>
            </div>

            {/* Clean Printable A4 Slip */}
            <div className="space-y-6">
              <div className="flex items-start justify-between gap-4 border-b-2 border-[#0b1538] pb-4">
                <div className="flex items-center gap-3">
                  <img
                    src={PORTALAD_LOGO_PATH}
                    alt="PortAlad"
                    className="h-12 w-12 object-contain"
                  />
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0b1538]">
                      PortAlad — Bon de Commande &amp; Livraison
                    </h2>
                    <p className="text-xs text-slate-600">
                      Plateforme de Portrait, Cadres &amp; Design HD
                      {contacts.numero ? ` · ${contacts.numero}` : ''}
                      {contacts.email ? ` · ${contacts.email}` : ''}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-mono-tabular text-base font-bold text-[#0b3fd6]">
                    #{printableOrder.orderNumber}
                  </p>
                  <p className="text-xs text-slate-600">
                    Date : {printableOrder.createdAt}
                  </p>
                  <p className="text-xs font-semibold text-[#e82412]">
                    Date de livraison client : {printableOrder.estimatedDeliveryDate}
                  </p>
                </div>
              </div>

              {/* Client & Order Details Grid */}
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 print:grid-cols-2">
                <div className="rounded-xl border border-slate-300 p-4">
                  <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                    Informations Client &amp; Livraison
                  </h3>
                  <dl className="space-y-1.5 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Client</dt>
                      <dd className="font-bold text-[#0b1538]">
                        {printableOrder.user.prenom} {printableOrder.user.nom}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Adresse réelle</dt>
                      <dd className="font-medium text-[#0b1538]">
                        <a
                          href={getGoogleMapsRouteUrl(
                            printableOrder.user.adresseReelle
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Voir l’itinéraire sur Google Maps"
                          className="inline-flex items-center gap-1 text-[#0b3fd6] underline decoration-[#0b3fd6]/40 underline-offset-2 hover:decoration-[#0b3fd6] print:text-[#0b1538] print:no-underline"
                        >
                          <MapPin className="h-3.5 w-3.5 shrink-0 print:hidden" />
                          <span>{printableOrder.user.adresseReelle}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 print:hidden" />
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">WhatsApp</dt>
                      <dd className="font-mono-tabular font-semibold text-[#0b1538]">
                        {printableOrder.user.whatsapp}
                      </dd>
                    </div>
                    {printableOrder.user.telegramUsername && (
                      <div>
                        <dt className="text-xs text-slate-500">Telegram</dt>
                        <dd className="font-medium text-[#0b1538]">
                          {printableOrder.user.telegramUsername}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-300 p-4">
                  <div className="space-y-1.5 text-sm">
                    <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Référence Visuelle HD
                    </h3>
                    <p className="text-xs text-slate-700">
                      Fichier :{' '}
                      <span className="font-mono-tabular font-semibold">
                        {printableOrder.sourceFileName}
                      </span>
                    </p>
                    {printableOrder.imageWidthPx && printableOrder.imageHeightPx && (
                      <p className="font-mono-tabular text-xs text-slate-600">
                        Résolution : {printableOrder.imageWidthPx} ×{' '}
                        {printableOrder.imageHeightPx} px
                      </p>
                    )}
                    <p className="text-xs font-semibold text-[#0b3fd6]">
                      Impression HD (300 DPI)
                    </p>
                  </div>
                  {getOrderPhotoUrl(printableOrder) && (
                    <img
                      src={getOrderPhotoUrl(printableOrder)}
                      alt={printableOrder.sourceFileName}
                      className="h-24 w-20 shrink-0 rounded-lg border border-slate-300 object-cover"
                    />
                  )}
                </div>
              </div>

              {/* Specifications Table */}
              {(() => {
                const fin = getOrderFinancials(printableOrder);
                return (
                  <table className="w-full border-collapse border border-slate-300 text-left text-sm">
                    <thead>
                      <tr className="bg-slate-100 text-xs font-bold text-[#0b1538] uppercase">
                        <th className="border border-slate-300 px-3 py-2">Description</th>
                        <th className="border border-slate-300 px-3 py-2">Dimensions</th>
                        <th className="border border-slate-300 px-3 py-2">Cadre</th>
                        <th className="border border-slate-300 px-3 py-2 text-center">Qté</th>
                        <th className="border border-slate-300 px-3 py-2 text-right">Montant</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-slate-300 px-3 py-3 font-medium">
                          <p>{printableOrder.creationType}</p>
                          <p className="mt-0.5 text-xs font-normal text-slate-600">
                            Couleur / Rendu :{' '}
                            {formatColorStyleLabel(
                              printableOrder.colorStyle,
                              printableOrder.customColorNote
                            )}
                          </p>
                        </td>
                        <td className="border border-slate-300 px-3 py-3 font-mono-tabular">
                          {printableOrder.dimensionsLabel}
                        </td>
                        <td className="border border-slate-300 px-3 py-3">
                          {printableOrder.frameName}
                        </td>
                        <td className="border border-slate-300 px-3 py-3 text-center font-mono-tabular">
                          {printableOrder.quantity}
                        </td>
                        <td className="border border-slate-300 px-3 py-3 text-right font-mono-tabular font-semibold">
                          {fin.itemsSubtotalUsd.toFixed(2).replace('.', ',')} $
                        </td>
                      </tr>
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-50 text-xs">
                        <td
                          colSpan={4}
                          className="border border-slate-300 px-3 py-2 text-right font-medium text-slate-600"
                        >
                          Frais de livraison
                          {fin.deliveryZoneName ? ` (${fin.deliveryZoneName})` : ''}
                        </td>
                        <td className="border border-slate-300 px-3 py-2 text-right font-mono-tabular font-semibold text-[#0b1538]">
                          {fin.deliveryFeeUsd > 0
                            ? `+${fin.deliveryFeeUsd.toFixed(2).replace('.', ',')} $`
                            : 'Offerte (0,00 $)'}
                        </td>
                      </tr>
                      <tr className="bg-slate-100 text-sm font-bold text-[#0b1538]">
                        <td
                          colSpan={4}
                          className="border border-slate-300 px-3 py-2.5 text-right uppercase"
                        >
                          Total à payer
                        </td>
                        <td className="border border-slate-300 px-3 py-2.5 text-right font-mono-tabular text-[#0b3fd6]">
                          {fin.totalPriceUsd.toFixed(2).replace('.', ',')} $
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                );
              })()}

              {printableOrder.notes && (
                <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-xs">
                  <span className="font-bold">Instructions client :</span>{' '}
                  {printableOrder.notes}
                </div>
              )}

              {/* Delivery Receipt & Signature Box */}
              <div className="grid grid-cols-2 gap-6 pt-2 text-xs">
                <div className="rounded-xl border border-slate-300 p-4">
                  <p className="font-bold text-[#0b1538]">
                    Visa Atelier / Livreur PortAlad
                  </p>
                  <p className="mt-8 border-t border-dashed border-slate-400 pt-1 text-slate-500">
                    Date &amp; signature au départ
                  </p>
                </div>
                <div className="rounded-xl border border-slate-300 p-4">
                  <p className="font-bold text-[#0b1538]">
                    Accusé de réception Client
                  </p>
                  <p className="mt-8 border-t border-dashed border-slate-400 pt-1 text-slate-500">
                    Reçu conforme le ____ / ____ / ________ · Signature
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Official Delivery Invoice Modal (Facture de Livraison) */}
      {printableInvoiceOrder && (() => {
        const inv = buildFallbackDeliveryInvoice(printableInvoiceOrder);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Facture de livraison ${inv.invoiceNumber}`}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm print:static print:block print:bg-transparent print:p-0"
            onClick={() => {
              setPrintableInvoiceOrder(null);
              setAutoGeneratedInvoiceBanner(null);
            }}
          >
            <div
              className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 text-[#0b1538] shadow-2xl sm:p-8 print:max-h-none print:overflow-visible print:rounded-none print:p-0 print:shadow-none"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Screen-only toolbar */}
              <div className="mb-5 space-y-3 border-b border-slate-200 pb-4 print:hidden">
                {autoGeneratedInvoiceBanner && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{autoGeneratedInvoiceBanner}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-slate-600">
                    Facture de livraison officielle — Prête pour impression ou export PDF
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#0b3fd6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0832ad]"
                    >
                      <Printer className="h-4 w-4" />
                      <span>Imprimer la facture</span>
                    </button>
                    <button
                      type="button"
                      disabled={
                        invoicePdfGeneratingOrderNumber ===
                        printableInvoiceOrder.orderNumber
                      }
                      onClick={() =>
                        void handleDownloadDeliveryInvoicePdf(
                          printableInvoiceOrder
                        )
                      }
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#e82412] px-4 py-2 text-xs font-semibold text-white hover:bg-[#c81d0d] disabled:opacity-60"
                    >
                      <FileDown className="h-4 w-4" />
                      <span>
                        {invoicePdfGeneratingOrderNumber ===
                        printableInvoiceOrder.orderNumber
                          ? 'Génération PDF...'
                          : 'Télécharger Facture PDF'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPrintableInvoiceOrder(null);
                        setAutoGeneratedInvoiceBanner(null);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                      <span>Fermer</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Clean Printable A4 Delivery Invoice */}
              <div className="space-y-6">
                <div className="h-1.5 w-full portalad-accent-bar print:hidden" />
                <div className="flex items-start justify-between gap-4 border-b-2 border-[#0b1538] pb-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={PORTALAD_LOGO_PATH}
                      alt="PortAlad"
                      className="h-12 w-12 object-contain"
                    />
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#0b1538]">
                        PortAlad — FACTURE DE LIVRAISON
                      </h2>
                      <p className="text-xs text-slate-600">
                        Atelier de Portraits, Cadres &amp; Design HD
                        {contacts.numero ? ` · ${contacts.numero}` : ''}
                        {contacts.email ? ` · ${contacts.email}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono-tabular text-base font-bold text-[#0b3fd6]">
                      N° {inv.invoiceNumber}
                    </p>
                    <p className="font-mono-tabular text-xs text-slate-600">
                      Commande : #{inv.orderNumber}
                    </p>
                    <p className="text-xs text-slate-600">
                      Émise le : {inv.generatedAt}
                    </p>
                    <p className="text-xs font-semibold text-amber-700">
                      Statut : En cours de livraison
                    </p>
                  </div>
                </div>

                {/* Recipient & Delivery Info */}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 print:grid-cols-2">
                  <div className="rounded-xl border border-slate-300 p-4">
                    <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                      Facturé &amp; Livré à
                    </h3>
                    <dl className="space-y-1.5 text-sm">
                      <div>
                        <dt className="text-xs text-slate-500">Client</dt>
                        <dd className="font-bold text-[#0b1538]">
                          {inv.clientFullName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">
                          Adresse de livraison
                        </dt>
                        <dd className="font-medium text-[#0b1538]">
                          <a
                            href={getGoogleMapsRouteUrl(inv.clientAddress)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Voir l’itinéraire sur Google Maps"
                            className="inline-flex items-center gap-1 text-[#0b3fd6] underline decoration-[#0b3fd6]/40 underline-offset-2 hover:decoration-[#0b3fd6] print:text-[#0b1538] print:no-underline"
                          >
                            <MapPin className="h-3.5 w-3.5 shrink-0 print:hidden" />
                            <span>{inv.clientAddress}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 print:hidden" />
                          </a>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate-500">WhatsApp</dt>
                        <dd className="font-mono-tabular font-semibold text-[#0b1538]">
                          {inv.clientWhatsapp}
                        </dd>
                      </div>
                      {inv.clientTelegram && (
                        <div>
                          <dt className="text-xs text-slate-500">Telegram</dt>
                          <dd className="font-medium text-[#0b1538]">
                            {inv.clientTelegram}
                          </dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-xs text-slate-500">
                          Date de livraison client
                        </dt>
                        <dd className="font-semibold capitalize text-[#e82412]">
                          {inv.deliveryDate}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-300 p-4">
                    <div className="space-y-1.5 text-sm">
                      <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                        Détails du Colis
                      </h3>
                      <p className="text-xs text-slate-700">
                        Fichier :{' '}
                        <span className="font-mono-tabular font-semibold">
                          {printableInvoiceOrder.sourceFileName}
                        </span>
                      </p>
                      {printableInvoiceOrder.imageWidthPx &&
                        printableInvoiceOrder.imageHeightPx && (
                          <p className="font-mono-tabular text-xs text-slate-600">
                            Résolution : {printableInvoiceOrder.imageWidthPx} ×{' '}
                            {printableInvoiceOrder.imageHeightPx} px
                          </p>
                        )}
                      <p className="text-xs font-semibold text-[#0b3fd6]">
                        Tirage HD (300 DPI)
                      </p>
                      <p className="text-xs text-slate-600">
                        Commandé le : {printableInvoiceOrder.createdAt}
                      </p>
                    </div>
                    {getOrderPhotoUrl(printableInvoiceOrder) && (
                      <img
                        src={getOrderPhotoUrl(printableInvoiceOrder)}
                        alt={printableInvoiceOrder.sourceFileName}
                        className="h-24 w-20 shrink-0 rounded-lg border border-slate-300 object-cover"
                      />
                    )}
                  </div>
                </div>

                {/* Financial Table */}
                {(() => {
                  const invFin = getOrderFinancials({
                    quantity: inv.quantity,
                    unitPriceUsd: inv.unitPriceUsd,
                    totalPriceUsd: inv.totalPriceUsd,
                    deliveryFeeUsd:
                      inv.deliveryFeeUsd ?? printableInvoiceOrder.deliveryFeeUsd,
                    deliveryZoneName:
                      inv.deliveryZoneName ??
                      printableInvoiceOrder.deliveryZoneName,
                  });
                  return (
                    <>
                      <table className="w-full border-collapse border border-slate-300 text-left text-sm">
                        <thead>
                          <tr className="bg-[#0b1538] text-xs font-bold text-white uppercase">
                            <th className="border border-slate-300 px-3 py-2.5">
                              Désignation &amp; Cadre
                            </th>
                            <th className="border border-slate-300 px-3 py-2.5">
                              Format / Dimensions
                            </th>
                            <th className="border border-slate-300 px-3 py-2.5 text-center">
                              Qté
                            </th>
                            <th className="border border-slate-300 px-3 py-2.5 text-right">
                              Prix Unit.
                            </th>
                            <th className="border border-slate-300 px-3 py-2.5 text-right">
                              Montant
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="border border-slate-300 px-3 py-3">
                              <p className="font-bold text-[#0b1538]">
                                {inv.creationType}
                              </p>
                              <p className="text-xs text-slate-600">
                                Cadre : {inv.frameName}
                              </p>
                              <p className="text-xs text-slate-600">
                                Couleur / Rendu :{' '}
                                {formatColorStyleLabel(
                                  inv.colorStyle ?? printableInvoiceOrder.colorStyle,
                                  inv.customColorNote ??
                                    printableInvoiceOrder.customColorNote
                                )}
                              </p>
                            </td>
                            <td className="border border-slate-300 px-3 py-3 font-mono-tabular">
                              {inv.dimensionsLabel}
                            </td>
                            <td className="border border-slate-300 px-3 py-3 text-center font-mono-tabular">
                              {inv.quantity}
                            </td>
                            <td className="border border-slate-300 px-3 py-3 text-right font-mono-tabular">
                              {inv.unitPriceUsd.toFixed(2).replace('.', ',')} $
                            </td>
                            <td className="border border-slate-300 px-3 py-3 text-right font-mono-tabular font-bold">
                              {invFin.itemsSubtotalUsd.toFixed(2).replace('.', ',')} $
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      {/* Notes + Totals Row */}
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div className="flex-1">
                          {inv.notes && (
                            <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-xs">
                              <span className="font-bold">
                                Instructions de livraison :
                              </span>{' '}
                              {inv.notes}
                            </div>
                          )}
                        </div>
                        <div className="w-full rounded-xl border border-slate-300 bg-slate-50 p-4 text-sm sm:w-80">
                          <div className="flex justify-between gap-3 text-xs text-slate-600">
                            <span>Sous-total articles</span>
                            <span className="font-mono-tabular font-medium">
                              {invFin.itemsSubtotalUsd.toFixed(2).replace('.', ',')} $
                            </span>
                          </div>
                          <div className="mt-1.5 flex justify-between gap-3 text-xs text-slate-600">
                            <span>
                              Frais de livraison
                              {invFin.deliveryZoneName
                                ? ` (${invFin.deliveryZoneName})`
                                : ''}
                            </span>
                            <span className="font-mono-tabular font-medium">
                              {invFin.deliveryFeeUsd > 0
                                ? `+${invFin.deliveryFeeUsd.toFixed(2).replace('.', ',')} $`
                                : 'Offerte (0,00 $)'}
                            </span>
                          </div>
                          <div className="mt-2.5 flex justify-between border-t border-slate-300 pt-2.5 text-base font-bold text-[#0b3fd6]">
                            <span>TOTAL FACTURE</span>
                            <span className="font-mono-tabular">
                              {invFin.totalPriceUsd.toFixed(2).replace('.', ',')} $
                            </span>
                          </div>
                        </div>
                      </div>
                    </>
                  );
                })()}

                {/* Delivery Handoff Signatures */}
                <div className="grid grid-cols-2 gap-6 pt-2 text-xs">
                  <div className="rounded-xl border border-slate-300 p-4">
                    <p className="font-bold text-[#0b1538]">
                      Visa Livreur / Atelier PortAlad
                    </p>
                    <p className="mt-8 border-t border-dashed border-slate-400 pt-1 text-slate-500">
                      Remis en main propre pour livraison
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-300 p-4">
                    <p className="font-bold text-[#0b1538]">
                      Bon pour réception &amp; Paiement Client
                    </p>
                    <p className="mt-8 border-t border-dashed border-slate-400 pt-1 text-slate-500">
                      Livré le ____ / ____ / ________ · Signature client
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* En-Route WhatsApp / Telegram Delivery Signal Modal */}
      {enRouteOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Signaler livraison en route pour ${enRouteOrder.orderNumber}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm print:hidden"
          onClick={() => setEnRouteOrder(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#111629]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <Truck className="h-4 w-4" />
                  <span>Signalement Livraison en Cours</span>
                </div>
                <h2 className="mt-1 font-display text-lg font-bold text-[#0b1538] dark:text-white">
                  Commande #{enRouteOrder.orderNumber} — {enRouteOrder.user.prenom}{' '}
                  {enRouteOrder.user.nom}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Adresse :{' '}
                  <a
                    href={getGoogleMapsRouteUrl(enRouteOrder.user.adresseReelle)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Ouvrir l’itinéraire dans Google Maps"
                    className="inline-flex items-center gap-1 font-semibold text-[#0b3fd6] underline decoration-[#0b3fd6]/40 underline-offset-2 hover:decoration-[#0b3fd6] dark:text-[#7aa2ff]"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#e82412] dark:text-[#ff7854]" />
                    <span>{enRouteOrder.user.adresseReelle}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                </p>
                <a
                  href={getGoogleMapsRouteUrl(enRouteOrder.user.adresseReelle)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#0b3fd6]/30 bg-[#0b3fd6]/5 px-3 py-1.5 text-xs font-semibold text-[#0b3fd6] transition-colors hover:bg-[#0b3fd6]/10 dark:border-[#6696ff]/40 dark:bg-[#2457e8]/15 dark:text-[#7aa2ff]"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Voir l’itinéraire sur Google Maps</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <button
                type="button"
                onClick={() => setEnRouteOrder(null)}
                aria-label="Fermer"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="enroute-message-box"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Message envoyé au client (modifiable)
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleCopyEnRouteMessage()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0b3fd6] hover:underline dark:text-[#7aa2ff]"
                  >
                    {copiedMessage ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copié</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copier</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  id="enroute-message-box"
                  rows={4}
                  value={enRouteMessage}
                  onChange={(e) => setEnRouteMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#0b1538] focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                />
              </div>

              {enRouteStatusNote && (
                <div className="space-y-2.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-950/30 dark:text-emerald-200">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{enRouteStatusNote}</span>
                  </div>
                  {enRouteOrder.deliveryInvoice && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const target = enRouteOrder;
                          setEnRouteOrder(null);
                          setAutoGeneratedInvoiceBanner(
                            `Facture de livraison ${target.deliveryInvoice!.invoiceNumber} générée automatiquement pour accompagner la livraison.`
                          );
                          setPrintableInvoiceOrder(target);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>Imprimer Facture de livraison</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleDownloadDeliveryInvoicePdf(enRouteOrder)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        <span>Facture PDF</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <a
                  href={getClientWhatsAppEnRouteUrl(enRouteOrder, enRouteMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleConfirmEnRoute('WhatsApp')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Signaler &amp; Envoyer WhatsApp</span>
                </a>

                <a
                  href={getClientTelegramEnRouteUrl(enRouteOrder, enRouteMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleConfirmEnRoute('Telegram')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0088cc] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0073ad]"
                >
                  <Send className="h-4 w-4" />
                  <span>Signaler &amp; Envoyer Telegram</span>
                </a>
              </div>

              <button
                type="button"
                disabled={enRouteSaving}
                onClick={() => void handleConfirmEnRoute('WhatsApp')}
                className="w-full rounded-lg border border-slate-300 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {enRouteSaving
                  ? 'Mise à jour en cours...'
                  : 'Enregistrer « En cours de livraison » & générer la facture'}
              </button>
            </div>
          </div>
        </div>
      )}
          </>,
          document.getElementById('portalad-modal-root') ?? document.body
        )}
    </section>
  );
};
