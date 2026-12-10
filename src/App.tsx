import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowLeft, Bell, ChevronRight, Eye, X } from 'lucide-react';
import { AboutSection } from './components/AboutSection';
import { AdminDashboardSection } from './components/AdminDashboardSection';
import { AuthSection } from './components/AuthSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeSection } from './components/HomeSection';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OrderSection } from './components/OrderSection';
import { ADMIN_EMAIL, auth } from './firebase';
import {
  sendArtworkBrowserNotification,
  useClientPermissions,
} from './hooks/useClientPermissions';
import {
  DEFAULT_DASHBOARD_CONTACTS,
  DEFAULT_DELIVERY_CONFIG,
  DEFAULT_PRICING_CONFIG,
  DEFAULT_VITRINE_PORTRAITS,
  INITIAL_GALLERY_ARTWORKS,
} from './data/catalog';
import {
  createClientOrder,
  deleteOrderDoc,
  fetchClientUserProfile,
  loginClientByPhoneAndName,
  recordPlatformVisit,
  registerOrRecognizeClientUser,
  subscribeClientOrders,
  subscribePublicArtworks,
  subscribePublicContacts,
  subscribePublicDelivery,
  subscribePublicPricing,
  subscribePublicVitrine,
  updateClientOrder,
} from './services/portaladFirestore';
import {
  ColorStyle,
  ConfirmedOrder,
  CreationType,
  DashboardContacts,
  DeliveryConfig,
  FrameTypeId,
  GalleryArtwork,
  OrderDraft,
  PricingConfig,
  SizeCode,
  TabId,
  UserProfile,
  VitrinePortrait,
} from './types/portalad';

function getTabFromHash(): TabId {
  const hash = window.location.hash.replace('#', '');
  const params = new URLSearchParams(window.location.search);
  if (params.get('admin') === '1') return TabId.ADMIN;
  if (hash === TabId.COMMANDER) return TabId.COMMANDER;
  if (hash === TabId.CONNEXION) return TabId.CONNEXION;
  if (hash === TabId.LISEZ_NOUS) return TabId.LISEZ_NOUS;
  if (hash === TabId.ADMIN || hash === 'dashboard') return TabId.ADMIN;
  return TabId.ACCUEIL;
}

const OWNER_DEVICE_UI_KEY = 'portalad_owner_device_ui';
const KNOWN_ARTWORK_IDS_KEY = 'portalad_known_artwork_ids';
const ORDER_DRAFT_STORAGE_KEY = 'portalad_order_draft_v1';
const CLIENT_SESSION_ID_KEY = 'portalad_client_uid_v1';

const DEFAULT_ORDER_DRAFT: OrderDraft = {
  sourceImageUrl: null,
  sourceFileName: null,
  imageWidthPx: null,
  imageHeightPx: null,
  fileSizeBytes: null,
  creationType: CreationType.PORTRAIT_ARTISTIQUE,
  colorStyle: ColorStyle.NORMAL,
  customColorNote: '',
  sizeCode: SizeCode.A3,
  customWidthMm: 500,
  customHeightMm: 700,
  frameId: FrameTypeId.BOIS_NOBLE,
  quantity: 1,
  deliveryZoneId: '',
  requestedDeliveryDate: '',
  notes: '',
  editingOrderNumber: null,
  duplicatedFromOrderNumber: null,
};

function loadStoredOrderDraft(): OrderDraft {
  try {
    const raw = window.localStorage.getItem(ORDER_DRAFT_STORAGE_KEY);
    if (!raw) return DEFAULT_ORDER_DRAFT;
    const parsed = JSON.parse(raw) as Partial<OrderDraft> | null;
    if (!parsed || typeof parsed !== 'object') {
      return DEFAULT_ORDER_DRAFT;
    }
    return {
      ...DEFAULT_ORDER_DRAFT,
      ...parsed,
    };
  } catch {
    return DEFAULT_ORDER_DRAFT;
  }
}

const TAB_LABELS: Record<TabId, string> = {
  [TabId.ACCUEIL]: 'Accueil',
  [TabId.COMMANDER]: 'Commander',
  [TabId.CONNEXION]: 'Connexion / Inscription',
  [TabId.LISEZ_NOUS]: 'Lisez-nous',
  [TabId.ADMIN]: 'Dashboard Propriétaire',
};

interface DisplayOverlayLayer {
  tab: TabId;
  isExiting: boolean;
}

export default function App() {
  const [overlayStack, setOverlayStack] = useState<TabId[]>(() => {
    const initial = getTabFromHash();
    return initial === TabId.ACCUEIL ? [] : [initial];
  });
  const [displayLayers, setDisplayLayers] = useState<DisplayOverlayLayer[]>(() =>
    overlayStack.map((tab) => ({ tab, isExiting: false }))
  );
  const activeTab: TabId =
    overlayStack.length > 0
      ? overlayStack[overlayStack.length - 1]
      : TabId.ACCUEIL;
  const [themePreference, setThemePreference] = useState<'light' | 'dark' | null>(() => {
    try {
      const saved = window.localStorage.getItem('portalad_theme');
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return null;
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    try {
      return Boolean(
        window.matchMedia &&
          window.matchMedia('(prefers-color-scheme: dark)').matches
      );
    } catch {
      return false;
    }
  });
  const isDark =
    themePreference !== null ? themePreference === 'dark' : systemPrefersDark;
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [clientUserId, setClientUserId] = useState<string | null>(() => {
    try {
      const savedId = window.localStorage.getItem(CLIENT_SESSION_ID_KEY);
      return savedId && /^[a-zA-Z0-9_-]{8,128}$/.test(savedId)
        ? savedId
        : null;
    } catch {
      return null;
    }
  });
  const [isOwnerDevice, setIsOwnerDevice] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(OWNER_DEVICE_UI_KEY) === '1';
    } catch {
      return false;
    }
  });

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [orders, setOrders] = useState<ConfirmedOrder[]>([]);
  const [contacts, setContacts] = useState<DashboardContacts>(
    DEFAULT_DASHBOARD_CONTACTS
  );
  const [pricing, setPricing] = useState<PricingConfig>(DEFAULT_PRICING_CONFIG);
  const [deliveryConfig, setDeliveryConfig] = useState<DeliveryConfig>(
    DEFAULT_DELIVERY_CONFIG
  );
  const [artworks, setArtworks] = useState<GalleryArtwork[]>(
    INITIAL_GALLERY_ARTWORKS
  );
  const [customVitrinePhotos, setCustomVitrinePhotos] = useState<
    VitrinePortrait[]
  >([]);

  const [orderDraft, setOrderDraft] = useState<OrderDraft>(loadStoredOrderDraft);

  const [latestOrder, setLatestOrder] = useState<ConfirmedOrder | null>(null);
  const [newPublicationPrompt, setNewPublicationPrompt] =
    useState<GalleryArtwork | null>(null);
  const recentlyPublishedIdsRef = useRef<Set<string>>(new Set());
  const visitTriggeredRef = useRef<boolean>(false);

  const isAdminView = activeTab === TabId.ADMIN;
  const isAdminViewRef = useRef(isAdminView);
  isAdminViewRef.current = isAdminView;
  useClientPermissions(isAdminView);

  const openVitrineShowcase = useCallback(() => {
    setNewPublicationPrompt(null);
    setOverlayStack([]);
    if (window.location.hash !== '#clients-servis') {
      window.history.pushState(null, '', '#clients-servis');
    }
    window.setTimeout(() => {
      const target = document.getElementById('clients-servis');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
  }, []);

  useEffect(() => {
    if (window.location.hash === '#clients-servis') {
      const timer = window.setTimeout(() => {
        const target = document.getElementById('clients-servis');
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 220);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    const handleSwMessage = (event: MessageEvent) => {
      if (
        event.data &&
        typeof event.data === 'object' &&
        (event.data as { type?: string }).type === 'PORTALAD_OPEN_VITRINE'
      ) {
        openVitrineShowcase();
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [openVitrineShowcase]);

  // 1. Firebase Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // 2. Public Firestore data: real-time contacts, pricing, and artworks showcase
  useEffect(() => {
    let cancelled = false;

    const unsubscribeContacts = subscribePublicContacts((remoteContacts) => {
      if (cancelled || !remoteContacts) return;
      setContacts((prev) =>
        JSON.stringify(prev) === JSON.stringify(remoteContacts)
          ? prev
          : remoteContacts
      );
    });

    const unsubscribePricing = subscribePublicPricing((remotePricing) => {
      if (cancelled || !remotePricing || remotePricing.dimensions.length === 0) {
        return;
      }
      setPricing((prev) =>
        JSON.stringify(prev) === JSON.stringify(remotePricing)
          ? prev
          : remotePricing
      );
    });

    const unsubscribeDelivery = subscribePublicDelivery((remoteDelivery) => {
      if (cancelled || !remoteDelivery) {
        return;
      }
      setDeliveryConfig((prev) =>
        JSON.stringify(prev) === JSON.stringify(remoteDelivery)
          ? prev
          : remoteDelivery
      );
    });

    const unsubscribeArtworks = subscribePublicArtworks((liveArtworks) => {
      if (cancelled) return;
      setArtworks(liveArtworks);

      try {
        const rawKnown = window.localStorage.getItem(KNOWN_ARTWORK_IDS_KEY);
        const currentIds = liveArtworks.map((a) => a.id);

        if (rawKnown !== null) {
          const knownList = JSON.parse(rawKnown) as string[];
          const knownSet = new Set(Array.isArray(knownList) ? knownList : []);
          const freshArtwork = liveArtworks.find(
            (art) =>
              !knownSet.has(art.id) &&
              !recentlyPublishedIdsRef.current.has(art.id)
          );
          if (freshArtwork && !isAdminViewRef.current) {
            setNewPublicationPrompt(freshArtwork);
            void sendArtworkBrowserNotification(
              freshArtwork,
              openVitrineShowcase
            );
          }
        }

        window.localStorage.setItem(
          KNOWN_ARTWORK_IDS_KEY,
          JSON.stringify(currentIds)
        );
      } catch {
        // Ignore localStorage errors
      }
    });

    const unsubscribeVitrine = subscribePublicVitrine((liveVitrine) => {
      if (cancelled) return;
      setCustomVitrinePhotos(liveVitrine);
    });

    return () => {
      cancelled = true;
      unsubscribeContacts();
      unsubscribePricing();
      unsubscribeDelivery();
      unsubscribeArtworks();
      unsubscribeVitrine();
    };
  }, [openVitrineShowcase]);

  // 2b. Record anonymous platform visit once per unique device (excluding Admin/Owner)
  useEffect(() => {
    if (!authReady || visitTriggeredRef.current) return;
    visitTriggeredRef.current = true;
    const initialTab = getTabFromHash();
    const isAdminUser =
      Boolean(firebaseUser?.emailVerified) &&
      firebaseUser?.email?.toLowerCase() === ADMIN_EMAIL;
    if (initialTab === TabId.ADMIN || isOwnerDevice || isAdminUser) {
      return;
    }
    void recordPlatformVisit(initialTab);
  }, [authReady, firebaseUser, isOwnerDevice]);

  // 3. Recognized client profile & live orders sync (Phone + Name session)
  useEffect(() => {
    if (!clientUserId) {
      setCurrentUser(null);
      setOrders([]);
      return;
    }

    let cancelled = false;
    void fetchClientUserProfile(clientUserId)
      .then((profile) => {
        if (cancelled) return;
        if (!profile) {
          try {
            window.localStorage.removeItem(CLIENT_SESSION_ID_KEY);
          } catch {
            // Ignore storage error
          }
          setClientUserId(null);
          setCurrentUser(null);
          return;
        }
        setCurrentUser(profile);
      })
      .catch(() => {
        if (!cancelled) {
          setCurrentUser(null);
        }
      });

    const unsubscribeOrders = subscribeClientOrders(
      clientUserId,
      (liveOrders) => {
        if (!cancelled) {
          setOrders(liveOrders);
        }
      }
    );

    return () => {
      cancelled = true;
      unsubscribeOrders();
    };
  }, [clientUserId]);

  const syncHashForTab = useCallback((tab: TabId) => {
    if (window.location.hash !== `#${tab}`) {
      window.history.pushState(null, '', `#${tab}`);
    }
  }, []);

  const switchTab = useCallback(
    (tab: TabId) => {
      if (tab === TabId.ACCUEIL) {
        setOverlayStack([]);
        syncHashForTab(TabId.ACCUEIL);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setOverlayStack((prev) => {
        if (prev[prev.length - 1] === tab) return prev;
        return [...prev.filter((item) => item !== tab), tab];
      });
      syncHashForTab(tab);
    },
    [syncHashForTab]
  );

  const handleSecretAdminTrigger = useCallback(() => {
    switchTab(TabId.ADMIN);
  }, [switchTab]);

  const setOwnerDeviceVisible = useCallback((visible: boolean) => {
    setIsOwnerDevice(visible);
    try {
      if (visible) {
        window.localStorage.setItem(OWNER_DEVICE_UI_KEY, '1');
      } else {
        window.localStorage.removeItem(OWNER_DEVICE_UI_KEY);
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const handleOwnerVerified = useCallback(() => {
    setOwnerDeviceVisible(true);
  }, [setOwnerDeviceVisible]);

  const handleHideAdminTab = useCallback(() => {
    setOwnerDeviceVisible(false);
  }, [setOwnerDeviceVisible]);

  const closeTopOverlay = useCallback(() => {
    setOverlayStack((prev) => {
      if (prev.length === 0) return prev;
      const next = prev.slice(0, -1);
      const nextTop =
        next.length > 0 ? next[next.length - 1] : TabId.ACCUEIL;
      syncHashForTab(nextTop);
      return next;
    });
  }, [syncHashForTab]);

  const jumpToOverlayDepth = useCallback(
    (index: number) => {
      if (index < 0) {
        setOverlayStack([]);
        syncHashForTab(TabId.ACCUEIL);
        return;
      }
      setOverlayStack((prev) => {
        const next = prev.slice(0, index + 1);
        const nextTop =
          next.length > 0 ? next[next.length - 1] : TabId.ACCUEIL;
        syncHashForTab(nextTop);
        return next;
      });
    },
    [syncHashForTab]
  );

  useEffect(() => {
    const onHashChange = () => {
      const target = getTabFromHash();
      if (target === TabId.ACCUEIL) {
        setOverlayStack([]);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setOverlayStack((prev) => {
          if (prev[prev.length - 1] === target) return prev;
          return [...prev.filter((item) => item !== target), target];
        });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    setDisplayLayers((prev) => {
      const activeSet = new Set(overlayStack);
      const exiting = prev
        .filter((item) => !activeSet.has(item.tab))
        .map((item) => ({ tab: item.tab, isExiting: true }));
      return [
        ...overlayStack.map((tab) => ({ tab, isExiting: false })),
        ...exiting,
      ];
    });
  }, [overlayStack]);

  useEffect(() => {
    if (!displayLayers.some((item) => item.isExiting)) return;
    const timer = window.setTimeout(() => {
      setDisplayLayers((prev) => prev.filter((item) => !item.isExiting));
    }, 260);
    return () => window.clearTimeout(timer);
  }, [displayLayers]);

  useEffect(() => {
    if (overlayStack.length === 0) {
      document.body.style.overflow = '';
      return;
    }
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const hasOpenModal = Boolean(
          document.querySelector('[role="dialog"][aria-modal="true"]')
        );
        if (!hasOpenModal) {
          closeTopOverlay();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [overlayStack.length, closeTopOverlay]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };
    setSystemPrefersDark(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }

    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (themePreference !== null) {
      try {
        window.localStorage.setItem('portalad_theme', themePreference);
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [isDark, themePreference]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ORDER_DRAFT_STORAGE_KEY,
        JSON.stringify(orderDraft)
      );
    } catch {
      // Fallback: if sourceImageUrl exceeds localStorage quota, keep all other draft inputs
      try {
        window.localStorage.setItem(
          ORDER_DRAFT_STORAGE_KEY,
          JSON.stringify({
            ...orderDraft,
            sourceImageUrl: null,
          })
        );
      } catch {
        // Ignore storage quota issues
      }
    }
  }, [orderDraft]);

  const handleStartOrder = (preset?: {
    sizeCode?: SizeCode;
    frameId?: FrameTypeId;
  }) => {
    setLatestOrder(null);
    if (preset) {
      setOrderDraft((prev) => ({
        ...prev,
        sizeCode: preset.sizeCode ?? prev.sizeCode,
        frameId: preset.frameId ?? prev.frameId,
      }));
    }
    switchTab(TabId.COMMANDER);
  };

  const persistClientSession = useCallback((uid: string | null) => {
    setClientUserId(uid);
    try {
      if (uid) {
        window.localStorage.setItem(CLIENT_SESSION_ID_KEY, uid);
      } else {
        window.localStorage.removeItem(CLIENT_SESSION_ID_KEY);
      }
    } catch {
      // Ignore storage error
    }
  }, []);

  const handleLoginClient = async (
    whatsapp: string,
    nom: string
  ): Promise<UserProfile | null> => {
    const profile = await loginClientByPhoneAndName(whatsapp, nom);
    if (!profile) return null;
    persistClientSession(profile.id);
    setCurrentUser(profile);
    return profile;
  };

  const handleRegisterUser = async (
    user: UserProfile
  ): Promise<{ recognizedExisting: boolean }> => {
    const result = await registerOrRecognizeClientUser(user);
    persistClientSession(result.user.id);
    setCurrentUser(result.user);
    return { recognizedExisting: result.recognizedExisting };
  };

  const handleLogout = async () => {
    persistClientSession(null);
    setCurrentUser(null);
    setOrders([]);
  };

  const handleConfirmOrder = async (confirmed: ConfirmedOrder) => {
    const activeClientId = currentUser?.id || clientUserId;
    if (!activeClientId || !currentUser) {
      throw new Error(
        'Identification par Numéro et Nom requise avant de confirmer votre commande.'
      );
    }

    const editingNumber = orderDraft.editingOrderNumber;

    if (editingNumber) {
      const updatedOrder = await updateClientOrder(activeClientId, {
        ...confirmed,
        user: currentUser,
        orderNumber: editingNumber,
      });

      setOrders((prev) =>
        prev.map((o) =>
          o.orderNumber === updatedOrder.orderNumber ? updatedOrder : o
        )
      );
      setOrderDraft((prev) => ({
        ...prev,
        editingOrderNumber: null,
        duplicatedFromOrderNumber: null,
      }));
      setLatestOrder(updatedOrder);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const createdOrder = await createClientOrder(activeClientId, {
      ...confirmed,
      user: currentUser,
    });
    setOrders((prev) => [
      createdOrder,
      ...prev.filter((o) => o.orderNumber !== createdOrder.orderNumber),
    ]);
    setOrderDraft((prev) => ({
      ...prev,
      editingOrderNumber: null,
      duplicatedFromOrderNumber: null,
    }));
    setLatestOrder(createdOrder);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetLatestOrder = () => {
    setLatestOrder(null);
    setOrderDraft((prev) => ({
      ...prev,
      sourceImageUrl: null,
      sourceFileName: null,
      imageWidthPx: null,
      imageHeightPx: null,
      fileSizeBytes: null,
      colorStyle: ColorStyle.NORMAL,
      customColorNote: '',
      quantity: 1,
      deliveryZoneId: '',
      requestedDeliveryDate: '',
      notes: '',
      editingOrderNumber: null,
      duplicatedFromOrderNumber: null,
    }));
  };

  const handleEditOrder = (order: ConfirmedOrder) => {
    setLatestOrder(null);
    const matchedZoneId = order.deliveryZoneName
      ? deliveryConfig.zones.find((z) => z.name === order.deliveryZoneName)?.id || ''
      : '';
    setOrderDraft({
      sourceImageUrl: order.sourceImageUrl || null,
      sourceFileName: order.sourceFileName || 'photo_client_hd.png',
      imageWidthPx: order.imageWidthPx ?? null,
      imageHeightPx: order.imageHeightPx ?? null,
      fileSizeBytes: order.fileSizeBytes ?? null,
      creationType: order.creationType,
      colorStyle:
        (order.colorStyle as ColorStyle) || ColorStyle.NORMAL,
      customColorNote: order.customColorNote || '',
      sizeCode: order.sizeCode,
      customWidthMm: order.customWidthMm ?? 500,
      customHeightMm: order.customHeightMm ?? 700,
      frameId: order.frameId,
      quantity: order.quantity,
      deliveryZoneId: matchedZoneId,
      requestedDeliveryDate: order.requestedDeliveryDate || '',
      notes: order.notes || '',
      editingOrderNumber: order.orderNumber,
      duplicatedFromOrderNumber: null,
    });
    switchTab(TabId.COMMANDER);
  };

  const handleDuplicateOrder = (order: ConfirmedOrder) => {
    setLatestOrder(null);
    const matchedZoneId = order.deliveryZoneName
      ? deliveryConfig.zones.find((z) => z.name === order.deliveryZoneName)?.id || ''
      : '';
    setOrderDraft({
      sourceImageUrl: null,
      sourceFileName: null,
      imageWidthPx: null,
      imageHeightPx: null,
      fileSizeBytes: null,
      creationType: order.creationType,
      colorStyle:
        (order.colorStyle as ColorStyle) || ColorStyle.NORMAL,
      customColorNote: order.customColorNote || '',
      sizeCode: order.sizeCode,
      customWidthMm: order.customWidthMm ?? 500,
      customHeightMm: order.customHeightMm ?? 700,
      frameId: order.frameId,
      quantity: order.quantity,
      deliveryZoneId: matchedZoneId,
      requestedDeliveryDate: order.requestedDeliveryDate || '',
      notes: order.notes || '',
      editingOrderNumber: null,
      duplicatedFromOrderNumber: order.orderNumber,
    });
    switchTab(TabId.COMMANDER);
  };

  const handleDeleteOrder = async (orderNumber: string) => {
    const activeClientId = currentUser?.id || clientUserId;
    if (!activeClientId || !currentUser) {
      throw new Error('Connexion requise pour supprimer une commande.');
    }
    await deleteOrderDoc(activeClientId, orderNumber);
    setOrders((prev) => prev.filter((o) => o.orderNumber !== orderNumber));
    if (latestOrder?.orderNumber === orderNumber) {
      setLatestOrder(null);
    }
    if (orderDraft.editingOrderNumber === orderNumber) {
      handleResetLatestOrder();
    }
  };

  const handleCancelOrderMode = () => {
    setOrderDraft((prev) => ({
      ...prev,
      sourceImageUrl: null,
      sourceFileName: null,
      imageWidthPx: null,
      imageHeightPx: null,
      fileSizeBytes: null,
      colorStyle: ColorStyle.NORMAL,
      customColorNote: '',
      quantity: 1,
      requestedDeliveryDate: '',
      notes: '',
      editingOrderNumber: null,
      duplicatedFromOrderNumber: null,
    }));
  };

  const handlePublishArtwork = (artwork: GalleryArtwork) => {
    recentlyPublishedIdsRef.current.add(artwork.id);
    try {
      const rawKnown = window.localStorage.getItem(KNOWN_ARTWORK_IDS_KEY);
      const knownList = rawKnown ? (JSON.parse(rawKnown) as string[]) : [];
      const updatedIds = Array.from(
        new Set([artwork.id, ...(Array.isArray(knownList) ? knownList : [])])
      );
      window.localStorage.setItem(
        KNOWN_ARTWORK_IDS_KEY,
        JSON.stringify(updatedIds)
      );
    } catch {
      // Ignore storage error
    }
    setArtworks((prev) => [
      artwork,
      ...prev.filter((a) => a.id !== artwork.id),
    ]);
  };

  const handleUpdateArtworkTestimonial = (id: string, quote: string) => {
    setArtworks((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, testimonialQuote: quote || undefined }
          : item
      )
    );
  };

  const handleDeleteArtwork = (id: string) => {
    setArtworks((prev) => prev.filter((item) => item.id !== id));
  };

  const handlePublishVitrinePhoto = (photo: VitrinePortrait) => {
    setCustomVitrinePhotos((prev) => [
      photo,
      ...prev.filter((item) => item.id !== photo.id),
    ]);
  };

  const handleDeleteVitrinePhoto = (id: string) => {
    setCustomVitrinePhotos((prev) => prev.filter((item) => item.id !== id));
  };

  const vitrinePortraits: VitrinePortrait[] = [
    ...customVitrinePhotos,
    ...DEFAULT_VITRINE_PORTRAITS,
  ];

  const userOrders = currentUser
    ? orders.filter((o) => {
        if (o.user.id === currentUser.id) return true;
        const a = o.user.whatsapp.replace(/[^0-9]/g, '');
        const b = currentUser.whatsapp.replace(/[^0-9]/g, '');
        return a.length >= 9 && b.length >= 9 && a.slice(-9) === b.slice(-9);
      })
    : [];

  const renderTabContent = (tab: TabId) => {
    if (tab === TabId.COMMANDER) {
      return (
        <OrderSection
          draft={orderDraft}
          onUpdateDraft={setOrderDraft}
          currentUser={currentUser}
          contacts={contacts}
          pricing={pricing}
          deliveryConfig={deliveryConfig}
          latestOrder={latestOrder}
          onRequireAuth={() => switchTab(TabId.CONNEXION)}
          onConfirmOrder={handleConfirmOrder}
          onResetLatestOrder={handleResetLatestOrder}
          onCancelOrderMode={handleCancelOrderMode}
          onEditLatestOrder={handleEditOrder}
          onDuplicateLatestOrder={handleDuplicateOrder}
        />
      );
    }

    if (tab === TabId.CONNEXION) {
      return (
        <AuthSection
          currentUser={currentUser}
          userOrders={userOrders}
          contacts={contacts}
          hasPendingDraft={Boolean(orderDraft.sourceImageUrl)}
          onLoginWithPhoneAndName={handleLoginClient}
          onRegisterUser={handleRegisterUser}
          onLogout={handleLogout}
          onGoToOrder={() => switchTab(TabId.COMMANDER)}
          onEditOrder={handleEditOrder}
          onDuplicateOrder={handleDuplicateOrder}
          onDeleteOrder={handleDeleteOrder}
        />
      );
    }

    if (tab === TabId.LISEZ_NOUS) {
      return (
        <AboutSection
          contacts={contacts}
          artworks={artworks}
          vitrinePortraits={vitrinePortraits}
          pricing={pricing}
          deliveryConfig={deliveryConfig}
          currentUser={currentUser}
          userOrdersCount={userOrders.length}
          onStartOrder={handleStartOrder}
          onGoToAuth={() => switchTab(TabId.CONNEXION)}
          onGoToVitrine={openVitrineShowcase}
        />
      );
    }

    if (tab === TabId.ADMIN) {
      return (
        <AdminDashboardSection
          firebaseUser={firebaseUser}
          authReady={authReady}
          contacts={contacts}
          onSaveContacts={setContacts}
          pricing={pricing}
          onSavePricing={setPricing}
          deliveryConfig={deliveryConfig}
          onSaveDelivery={setDeliveryConfig}
          artworks={artworks}
          onPublishArtwork={handlePublishArtwork}
          onUpdateArtworkTestimonial={handleUpdateArtworkTestimonial}
          onDeleteArtwork={handleDeleteArtwork}
          customVitrinePhotos={customVitrinePhotos}
          defaultVitrinePhotos={DEFAULT_VITRINE_PORTRAITS}
          onPublishVitrinePhoto={handlePublishVitrinePhoto}
          onDeleteVitrinePhoto={handleDeleteVitrinePhoto}
          orders={orders}
          onDeleteOrder={(orderNumber) => {
            setOrders((prev) =>
              prev.filter((o) => o.orderNumber !== orderNumber)
            );
            if (latestOrder?.orderNumber === orderNumber) {
              setLatestOrder(null);
            }
          }}
          onExitAdmin={closeTopOverlay}
          onOwnerVerified={handleOwnerVerified}
          onHideAdminTab={handleHideAdminTab}
        />
      );
    }

    return null;
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8fc] text-[#0b1538] transition-colors duration-200 dark:bg-[#090b12] dark:text-slate-100">
      <Header
        activeTab={activeTab}
        onSelectTab={switchTab}
        isDark={isDark}
        onToggleTheme={() => setThemePreference(isDark ? 'light' : 'dark')}
        currentUser={currentUser}
        showAdminTab={isOwnerDevice}
        onSecretAdminTrigger={handleSecretAdminTrigger}
      />

      {/* Base Page (Accueil stays mounted underneath all superposed pages) */}
      <div
        className={`flex flex-1 flex-col origin-top transition-[transform,opacity,filter] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
          overlayStack.length > 0
            ? 'pointer-events-none select-none scale-[0.978] opacity-75 blur-[1px] print:hidden'
            : 'scale-100 opacity-100 blur-0'
        }`}
        aria-hidden={overlayStack.length > 0}
      >
        <main className="flex-1">
          <div className="page-enter">
            <HomeSection
              artworks={artworks}
              vitrinePortraits={vitrinePortraits}
              onStartOrder={handleStartOrder}
              onGoToAbout={() => switchTab(TabId.LISEZ_NOUS)}
            />
          </div>
        </main>

        <Footer
          contacts={contacts}
          onSelectTab={switchTab}
          showAdminTab={isOwnerDevice}
          onSecretAdminTrigger={handleSecretAdminTrigger}
        />
      </div>

      {/* Superposed Page Layers */}
      {displayLayers.map((layer, idx) => {
        const { tab, isExiting } = layer;
        const activeIndex = overlayStack.indexOf(tab);
        const isTop = !isExiting && activeIndex === overlayStack.length - 1;
        const depthFromTop =
          isExiting || activeIndex === -1
            ? 0
            : overlayStack.length - 1 - activeIndex;
        const prevLabel =
          activeIndex > 0
            ? TAB_LABELS[overlayStack[activeIndex - 1]]
            : TAB_LABELS[TabId.ACCUEIL];

        return (
          <div
            key={tab}
            style={{ zIndex: isExiting ? 45 + idx : 30 + Math.max(0, activeIndex) }}
            className={`fixed inset-x-0 bottom-0 top-16 flex flex-col justify-start px-2 pt-2.5 sm:px-5 sm:pt-4 ${
              isTop
                ? 'print:static print:inset-auto print:block print:p-0'
                : 'pointer-events-none print:hidden'
            }`}
          >
            {/* Backdrop behind each superposed page */}
            <div
              aria-hidden="true"
              onClick={() => {
                if (isTop) closeTopOverlay();
              }}
              className={`fixed inset-x-0 bottom-0 top-16 bg-[#0b1538]/42 backdrop-blur-[3px] dark:bg-black/68 print:hidden ${
                isExiting ? 'overlay-backdrop-exit' : 'overlay-backdrop-enter'
              }`}
            />

            {/* Stacked Sheet Container */}
            <div
              style={
                !isExiting && depthFromTop > 0
                  ? {
                      transform: `translate3d(0, -${Math.min(
                        depthFromTop * 10,
                        20
                      )}px, 0) scale(${Math.max(0.94, 1 - depthFromTop * 0.022)})`,
                      opacity: Math.max(0.5, 1 - depthFromTop * 0.22),
                      filter: 'brightness(0.97)',
                    }
                  : !isExiting
                  ? {
                      transform: 'translate3d(0, 0, 0) scale(1)',
                      opacity: 1,
                    }
                  : undefined
              }
              className={`${
                isExiting ? 'overlay-sheet-exit' : 'overlay-sheet-enter'
              } relative mx-auto flex h-full w-full max-w-6xl origin-top flex-col overflow-hidden rounded-t-2xl border border-b-0 border-slate-200/90 bg-[#f7f8fc] shadow-[0_-10px_40px_rgba(11,21,56,0.22)] transition-[transform,opacity,filter,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-slate-700/80 dark:bg-[#090b12] dark:shadow-[0_-12px_45px_rgba(0,0,0,0.65)] print:h-auto print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:bg-white print:shadow-none`}
            >
              <div className="overlay-accent-shimmer h-1 w-full shrink-0 portalad-accent-bar print:hidden" />

              {/* Layer Bar: Back + Stack Breadcrumb + Close */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/95 px-4 py-2.5 backdrop-blur-sm sm:px-6 dark:border-slate-800 dark:bg-[#111629]/95 print:hidden">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={closeTopOverlay}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#0b1538] transition-all duration-150 hover:border-[#0b3fd6]/40 hover:bg-slate-100 active:scale-[0.97] whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-[#0d1222] dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Retour · {prevLabel}</span>
                  </button>

                  <nav
                    aria-label="Pages superposées"
                    className="hidden sm:flex min-w-0 items-center gap-1 text-xs text-slate-500 dark:text-slate-400"
                  >
                    <button
                      type="button"
                      onClick={() => jumpToOverlayDepth(-1)}
                      className="truncate transition-colors duration-150 hover:text-[#0b3fd6] dark:hover:text-[#7aa2ff]"
                    >
                      Accueil
                    </button>
                    {overlayStack.map((layerTab, layerIdx) => {
                      const isCurrentLayer = layerIdx === overlayStack.length - 1;
                      return (
                        <span
                          key={layerTab}
                          className="flex min-w-0 items-center gap-1"
                        >
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                          {isCurrentLayer ? (
                            <span className="truncate font-semibold text-[#0b3fd6] dark:text-[#7aa2ff]">
                              {TAB_LABELS[layerTab]}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => jumpToOverlayDepth(layerIdx)}
                              className="truncate transition-colors duration-150 hover:text-[#0b3fd6] dark:hover:text-[#7aa2ff]"
                            >
                              {TAB_LABELS[layerTab]}
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </nav>
                </div>

                <button
                  type="button"
                  onClick={closeTopOverlay}
                  aria-label={`Fermer la page ${TAB_LABELS[tab]}`}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 transition-all duration-150 hover:bg-slate-100 hover:text-[#0b1538] active:scale-[0.97] whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Fermer</span>
                </button>
              </div>

              {/* Scrollable Page Content */}
              <div className="overlay-content-enter flex-1 overflow-y-auto overscroll-contain print:overflow-visible">
                <div className="flex min-h-full flex-col print:min-h-0">
                  <main className="flex-1">{renderTabContent(tab)}</main>
                  <Footer
                    contacts={contacts}
                    onSelectTab={switchTab}
                    showAdminTab={isOwnerDevice}
                    onSecretAdminTrigger={handleSecretAdminTrigger}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* New Publication Push Banner / Prompt */}
      {newPublicationPrompt && activeTab !== TabId.ADMIN && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 left-4 z-50 mx-auto max-w-md overflow-hidden rounded-2xl border border-[#0b3fd6]/30 bg-white shadow-2xl sm:left-auto dark:border-[#2457e8]/40 dark:bg-[#111629] print:hidden"
        >
          <div className="h-1 w-full portalad-accent-bar" />
          <div className="flex items-start gap-3 p-4">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0b3fd6]/10 text-[#0b3fd6] dark:bg-[#2457e8]/20 dark:text-[#7aa2ff]">
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-[#0b1538] dark:text-white">
                Nouvelle réalisation publiée sur la vitrine
              </p>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                « {newPublicationPrompt.title} » vient d’être ajoutée. Voulez-vous voir la nouvelle publication ?
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openVitrineShowcase}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0b3fd6] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0832ad] dark:bg-[#2457e8]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Voir la publication</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNewPublicationPrompt(null)}
                  className="inline-flex min-h-[34px] items-center rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Plus tard
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setNewPublicationPrompt(null)}
              aria-label="Fermer la notification"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Offline state banner for PWA */}
      <OfflineIndicator />

      {/* Portal root for modals rendered inside superposed pages */}
      <div id="portalad-modal-root" />
    </div>
  );
}
