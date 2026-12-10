import {
  ClientTestimonial,
  ColorStyle,
  CreationType,
  DashboardContacts,
  DeliveryConfig,
  DimensionOption,
  FrameOption,
  FrameTypeId,
  GalleryArtwork,
  PricingConfig,
  SizeCode,
  VitrinePortrait,
} from '../types/portalad';

export const PORTALAD_LOGO_PATH =
  '/assets/aistudio/file_00000000aa248211873dc6644d53845b_fc15d52f.png';

export const DEFAULT_VITRINE_PORTRAITS: VitrinePortrait[] = [
  {
    id: 'default-vitrine-1',
    src: '/assets/aistudio/file_00000000d7848208b5c5ea24cfa79dbd_2_392ae1c6.jpg',
    title: 'Portrait dessiné au crayon',
    subtitle: 'Finition graphite & cadre texturé',
    alt: 'Portrait dessiné au crayon encadré — Atelier PortAlad',
    isDefault: true,
  },
  {
    id: 'default-vitrine-2',
    src: '/assets/aistudio/IMG_0323_2_fb5a48cb.jpeg',
    title: 'Portrait à l’encre bleue',
    subtitle: 'Dessin d’art & cadre doré royal',
    alt: 'Portrait dessiné à l’encre bleue dans un cadre doré — Atelier PortAlad',
    isDefault: true,
  },
  {
    id: 'default-vitrine-3',
    src: '/assets/aistudio/IMG_0322_2_e83f396e.jpeg',
    title: 'Portrait photo HD encadré',
    subtitle: 'Tirage haute définition & cadre bois clair',
    alt: 'Portrait photo HD encadré en bois clair — Atelier PortAlad',
    isDefault: true,
  },
  {
    id: 'default-vitrine-4',
    src: '/assets/aistudio/1796739241189_2_2d160d46.jpg',
    title: 'Portrait photo couleur encadré',
    subtitle: 'Tirage studio HD & cadre texturé',
    alt: 'Portrait photo couleur encadré — Atelier PortAlad',
    isDefault: true,
  },
  {
    id: 'default-vitrine-5',
    src: '/assets/aistudio/IMG_0324_2_2e075c70.jpeg',
    title: 'Portrait d’art à l’encre bleue',
    subtitle: 'Dessin réaliste au stylo & cadre sculpté',
    alt: 'Portrait dessiné à l’encre bleue dans un cadre sculpté — Atelier PortAlad',
    isDefault: true,
  },
];

export const STANDARD_DIMENSIONS: DimensionOption[] = [
  {
    code: SizeCode.A1,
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
    code: SizeCode.A2,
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
    code: SizeCode.A3,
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
    code: SizeCode.A4,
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
    code: SizeCode.A5,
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
    code: SizeCode.A6,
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
    code: SizeCode.A7,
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
    code: SizeCode.CUSTOM,
    label: 'Sur mesure — Dimensions personnalisées (etc.)',
    dimensionsMm: 'Largeur × Hauteur personnalisée',
    widthMm: 500,
    heightMm: 700,
    basePriceUsd: 0,
    recommendedMinPx: 'Minimum 300 DPI recommandé',
    leadDays: 7,
    usageNote: 'Définissez vos propres millimètres selon votre espace mural.',
  },
];

export const FRAME_OPTIONS: FrameOption[] = [
  {
    id: FrameTypeId.BOIS_NOBLE,
    name: 'Cadre Classique Bois Noble',
    subtitle: 'Noyer massif verni avec moulure biseautée',
    material: 'Bois de noyer traité',
    supplementUsd: 0,
    leadExtraDays: 1,
  },
  {
    id: FrameTypeId.ALU_NOIR,
    name: 'Cadre Galerie Aluminium Noir',
    subtitle: 'Profilé fin architectural anodisé mat',
    material: 'Aluminium brossé noir',
    supplementUsd: 0,
    leadExtraDays: 1,
  },
  {
    id: FrameTypeId.DORE_ROYAL,
    name: 'Cadre Prestige Doré Royal',
    subtitle: 'Finition dorée satinée pour portraits d’apparat',
    material: 'Laiton & bois sculpté',
    supplementUsd: 0,
    leadExtraDays: 2,
  },
  {
    id: FrameTypeId.PASSE_PARTOUT,
    name: 'Sous Verre & Passe-Partout',
    subtitle: 'Verre anti-reflet avec marie-louise musée blanche',
    material: 'Verre minéral + carton pH neutre',
    supplementUsd: 0,
    leadExtraDays: 1,
  },
  {
    id: FrameTypeId.TOILE_TENDUE,
    name: 'Châssis Toile Tendue (Sans Cadre)',
    subtitle: 'Toile coton 380 g/m² tendue sur châssis bois 38 mm',
    material: 'Toile beaux-arts coton',
    supplementUsd: 0,
    leadExtraDays: 1,
  },
  {
    id: FrameTypeId.CAISSE_AMERICAINE,
    name: 'Cadre Flottant Caisse Américaine',
    subtitle: 'Effet suspendu professionnel pour œuvres d’art',
    material: 'Chêne noirci & joint creux',
    supplementUsd: 0,
    leadExtraDays: 2,
  },
];

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  dimensions: STANDARD_DIMENSIONS,
  frames: FRAME_OPTIONS,
  customBaseUsd: 0,
  customPerM2Usd: 0,
  updatedAt: '',
};

export const DEFAULT_DELIVERY_CONFIG: DeliveryConfig = {
  defaultFeeUsd: 0,
  freeOverUsd: 0,
  zones: [],
  note: '',
  updatedAt: '',
};

export const CREATION_TYPES: CreationType[] = [
  CreationType.PORTRAIT_ARTISTIQUE,
  CreationType.PHOTO_HD_ENCADREE,
  CreationType.AFFICHE_DESIGN,
  CreationType.OEUVRE_COLLECTION,
];

export interface ColorStyleOption {
  id: ColorStyle;
  label: string;
  subtitle: string;
}

export const COLOR_STYLE_OPTIONS: ColorStyleOption[] = [
  {
    id: ColorStyle.NORMAL,
    label: 'Normal (Couleur)',
    subtitle: 'Couleurs naturelles fidèles à la photo originale',
  },
  {
    id: ColorStyle.NOIR_ET_BLANC,
    label: 'Noir et Blanc',
    subtitle: 'Tirage monochrome contrasté intemporel',
  },
  {
    id: ColorStyle.DESSINE,
    label: 'Dessiné',
    subtitle: 'Rendu esquisse / crayon ou fusain artistique',
  },
  {
    id: ColorStyle.AUTRES,
    label: 'Autres',
    subtitle: 'Teinte personnalisée (sépia, or, pop art, etc.)',
  },
];

export function formatColorStyleLabel(
  colorStyle?: ColorStyle | string,
  customColorNote?: string
): string {
  const base = (colorStyle || ColorStyle.NORMAL).trim();
  const custom = (customColorNote || '').trim();
  if (base === ColorStyle.AUTRES && custom) {
    return `Autres (${custom})`;
  }
  return base;
}

export const INITIAL_GALLERY_ARTWORKS: GalleryArtwork[] = [];

export const INITIAL_TESTIMONIALS: ClientTestimonial[] = [];

export const DEFAULT_DASHBOARD_CONTACTS: DashboardContacts = {
  numero: '',
  email: '',
  siteInternet: '',
  groupeLien: '',
  groupePlateforme: 'WhatsApp',
  chaineWhatsapp: '',
  updatedAt: '',
};

export function computeCustomBasePrice(
  widthMm: number,
  heightMm: number,
  customBaseUsd = 0,
  customPerM2Usd = 0
): number {
  if (customBaseUsd === 0 && customPerM2Usd === 0) return 0;
  const safeW = Math.max(50, Math.min(2000, widthMm || 210));
  const safeH = Math.max(50, Math.min(2000, heightMm || 297));
  const areaM2 = (safeW * safeH) / 1_000_000;
  return Math.max(0, Math.round(customBaseUsd + areaM2 * customPerM2Usd));
}

export function computeDeliveryFee(
  delivery: DeliveryConfig,
  itemsSubtotalUsd: number,
  selectedZoneId?: string
): {
  feeUsd: number;
  zoneName?: string;
  isFreeByThreshold: boolean;
} {
  const matchedZone = selectedZoneId
    ? delivery.zones.find((z) => z.id === selectedZoneId)
    : undefined;
  const baseFee = matchedZone
    ? Math.max(0, Number(matchedZone.feeUsd) || 0)
    : Math.max(0, Number(delivery.defaultFeeUsd) || 0);
  const freeOver = Math.max(0, Number(delivery.freeOverUsd) || 0);
  const isFreeByThreshold = freeOver > 0 && itemsSubtotalUsd >= freeOver;
  return {
    feeUsd: isFreeByThreshold ? 0 : baseFee,
    zoneName: matchedZone?.name,
    isFreeByThreshold,
  };
}

export function getOrderFinancials(order: {
  quantity: number;
  unitPriceUsd: number;
  totalPriceUsd: number;
  deliveryFeeUsd?: number;
  deliveryZoneName?: string;
}): {
  itemsSubtotalUsd: number;
  deliveryFeeUsd: number;
  deliveryZoneName?: string;
  totalPriceUsd: number;
} {
  const total = Math.max(0, Number(order.totalPriceUsd) || 0);
  const hasExplicitFee =
    typeof order.deliveryFeeUsd === 'number' && !Number.isNaN(order.deliveryFeeUsd);
  const deliveryFeeUsd = hasExplicitFee
    ? Math.max(0, Number(order.deliveryFeeUsd))
    : 0;
  const itemsSubtotalUsd = hasExplicitFee
    ? Math.max(0, Number((total - deliveryFeeUsd).toFixed(2)))
    : total;
  return {
    itemsSubtotalUsd,
    deliveryFeeUsd,
    deliveryZoneName: order.deliveryZoneName,
    totalPriceUsd: total,
  };
}

export function computeEstimatedDeliveryDate(totalLeadDays: number): string {
  const now = new Date();
  let added = 0;
  const target = new Date(now);
  while (added < totalLeadDays) {
    target.setDate(target.getDate() + 1);
    const day = target.getDay();
    if (day !== 0) {
      added += 1;
    }
  }
  return target.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
