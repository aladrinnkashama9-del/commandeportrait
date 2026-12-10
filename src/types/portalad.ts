export enum TabId {
  ACCUEIL = 'accueil',
  COMMANDER = 'commander',
  CONNEXION = 'connexion',
  LISEZ_NOUS = 'lisez-nous',
  ADMIN = 'admin',
}

export enum ArtworkCategory {
  TOUS = 'Tous',
  PORTRAITS = 'Portraits',
  AFFICHES = 'Affiches & Design',
  ENCADREMENTS = 'Tableaux Encadrés',
  FUSAIN = 'Art & Fusain',
}

export enum SizeCode {
  A1 = 'A1',
  A2 = 'A2',
  A3 = 'A3',
  A4 = 'A4',
  A5 = 'A5',
  A6 = 'A6',
  A7 = 'A7',
  CUSTOM = 'CUSTOM',
}

export enum FrameTypeId {
  BOIS_NOBLE = 'bois-noble',
  ALU_NOIR = 'alu-noir',
  DORE_ROYAL = 'dore-royal',
  PASSE_PARTOUT = 'passe-partout',
  TOILE_TENDUE = 'toile-tendue',
  CAISSE_AMERICAINE = 'caisse-americaine',
}

export enum CreationType {
  PORTRAIT_ARTISTIQUE = 'Portrait Artistique sur Mesure',
  PHOTO_HD_ENCADREE = 'Photo HD Encadrée',
  AFFICHE_DESIGN = 'Affiche & Poster Design',
  OEUVRE_COLLECTION = "Œuvre d'Art & Tableau",
}

export enum ColorStyle {
  NORMAL = 'Normal',
  NOIR_ET_BLANC = 'Noir et Blanc',
  DESSINE = 'Dessiné',
  AUTRES = 'Autres',
}

export interface DimensionOption {
  code: SizeCode;
  label: string;
  dimensionsMm: string;
  widthMm: number;
  heightMm: number;
  basePriceUsd: number;
  recommendedMinPx: string;
  leadDays: number;
  usageNote: string;
}

export interface FrameOption {
  id: FrameTypeId;
  name: string;
  subtitle: string;
  material: string;
  supplementUsd: number;
  leadExtraDays: number;
}

export interface PricingConfig {
  dimensions: DimensionOption[];
  frames: FrameOption[];
  customBaseUsd: number;
  customPerM2Usd: number;
  updatedAt: string;
}

export interface DeliveryZone {
  id: string;
  name: string;
  feeUsd: number;
  note?: string;
}

export interface DeliveryConfig {
  defaultFeeUsd: number;
  freeOverUsd: number;
  zones: DeliveryZone[];
  note?: string;
  updatedAt: string;
}

export type ArtworkVisualStyle =
  | 'royal-cobalt'
  | 'atelier-flamme'
  | 'fusain-classique'
  | 'affiche-bauhaus'
  | 'duo-monochrome'
  | 'horizon-dore'
  | 'lumiere-urbaine'
  | 'musee-abstrait';

export interface GalleryArtwork {
  id: string;
  title: string;
  clientName?: string;
  clientCity: string;
  category: ArtworkCategory;
  format: SizeCode;
  frame: FrameTypeId;
  dateLabel: string;
  visualStyle: ArtworkVisualStyle;
  customImageUrl?: string;
  fallbackImageUrl?: string;
  description: string;
  testimonialQuote?: string;
}

export type VitrineMediaType = 'image' | 'video';

export interface VitrinePortrait {
  id: string;
  src: string;
  title: string;
  subtitle: string;
  alt?: string;
  mediaType?: VitrineMediaType;
  posterUrl?: string;
  isDefault?: boolean;
}

export type VisitDeviceType = 'Mobile' | 'Tablette' | 'Ordinateur';

export interface PlatformVisitRecord {
  id: string;
  visitorKey: string;
  isReturning: boolean;
  isOwnerDevice?: boolean;
  dayKey: string;
  monthKey: string;
  deviceType: VisitDeviceType;
  sourceLabel: string;
  landingTab: string;
  language: string;
  createdAtLabel: string;
}

export interface VisitSummaryStats {
  totalVisits: number;
  todayVisits: number;
  monthVisits: number;
  recentVisits: PlatformVisitRecord[];
}

export interface ClientTestimonial {
  id: string;
  clientName: string;
  clientCity: string;
  serviceLabel: string;
  quote: string;
  dateLabel: string;
}

export interface UserProfile {
  id: string;
  nom: string;
  prenom: string;
  adresseReelle: string;
  whatsapp: string;
  telegramUsername?: string;
  createdAt: string;
}

export interface OrderDraft {
  sourceImageUrl: string | null;
  sourceFileName: string | null;
  imageWidthPx: number | null;
  imageHeightPx: number | null;
  fileSizeBytes: number | null;
  creationType: CreationType;
  colorStyle: ColorStyle;
  customColorNote: string;
  sizeCode: SizeCode;
  customWidthMm: number;
  customHeightMm: number;
  frameId: FrameTypeId;
  quantity: number;
  deliveryZoneId?: string;
  requestedDeliveryDate: string;
  notes: string;
  editingOrderNumber?: string | null;
  duplicatedFromOrderNumber?: string | null;
}

export type OrderStatus =
  | 'En attente'
  | 'En impression HD'
  | 'En cours de livraison'
  | 'En route pour livraison'
  | 'Livré';

export interface DeliveryInvoice {
  invoiceNumber: string;
  generatedAt: string;
  generatedAtIso: string;
  orderNumber: string;
  clientFullName: string;
  clientAddress: string;
  clientWhatsapp: string;
  clientTelegram?: string;
  creationType: CreationType;
  colorStyle?: ColorStyle | string;
  customColorNote?: string;
  dimensionsLabel: string;
  frameName: string;
  quantity: number;
  unitPriceUsd: number;
  deliveryFeeUsd?: number;
  deliveryZoneName?: string;
  totalPriceUsd: number;
  deliveryDate: string;
  notes?: string;
}

export interface ConfirmedOrder {
  orderNumber: string;
  createdAt: string;
  estimatedDeliveryDate: string;
  hdVerifiedStatus: 'optimal' | 'attention' | 'sample';
  hdRecommendationNote: string;
  user: UserProfile;
  creationType: CreationType;
  colorStyle?: ColorStyle | string;
  customColorNote?: string;
  sizeCode: SizeCode;
  customWidthMm?: number;
  customHeightMm?: number;
  dimensionsLabel: string;
  frameId: FrameTypeId;
  frameName: string;
  quantity: number;
  unitPriceUsd: number;
  deliveryFeeUsd?: number;
  deliveryZoneName?: string;
  totalPriceUsd: number;
  sourceFileName: string;
  sourceImageUrl: string;
  imageWidthPx?: number | null;
  imageHeightPx?: number | null;
  fileSizeBytes?: number | null;
  requestedDeliveryDate?: string;
  status?: OrderStatus;
  enRouteAt?: string;
  enRouteChannel?: 'WhatsApp' | 'Telegram';
  enRouteMessage?: string;
  deliveryInvoice?: DeliveryInvoice;
  updatedAt?: string;
  hasServerFile?: boolean;
  notes: string;
}

export interface DashboardContacts {
  numero: string;
  email: string;
  siteInternet: string;
  groupeLien: string;
  groupePlateforme: 'WhatsApp' | 'Telegram';
  chaineWhatsapp?: string;
  updatedAt: string;
}
