import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CopyPlus,
  ImagePlus,
  Lock,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  COLOR_STYLE_OPTIONS,
  CREATION_TYPES,
  computeCustomBasePrice,
  computeDeliveryFee,
  computeEstimatedDeliveryDate,
  formatColorStyleLabel,
  getOrderFinancials,
} from '../data/catalog';
import {
  ColorStyle,
  ConfirmedOrder,
  CreationType,
  DashboardContacts,
  DeliveryConfig,
  OrderDraft,
  PricingConfig,
  SizeCode,
  UserProfile,
} from '../types/portalad';
import { ArtworkCanvas } from './ArtworkCanvas';

interface OrderSectionProps {
  draft: OrderDraft;
  onUpdateDraft: (updater: (prev: OrderDraft) => OrderDraft) => void;
  currentUser: UserProfile | null;
  contacts: DashboardContacts;
  pricing: PricingConfig;
  deliveryConfig: DeliveryConfig;
  latestOrder: ConfirmedOrder | null;
  onRequireAuth: () => void;
  onConfirmOrder: (order: ConfirmedOrder) => Promise<void> | void;
  onResetLatestOrder: () => void;
  onCancelOrderMode?: () => void;
  onEditLatestOrder?: (order: ConfirmedOrder) => void;
  onDuplicateLatestOrder?: (order: ConfirmedOrder) => void;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatRequestedDateFr(isoDate: string): string {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function formatBytes(bytes: number | null | undefined): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2).replace('.', ',')} Mo`;
}

export const OrderSection: React.FC<OrderSectionProps> = ({
  draft,
  onUpdateDraft,
  currentUser,
  contacts,
  pricing,
  deliveryConfig,
  latestOrder,
  onRequireAuth,
  onConfirmOrder,
  onResetLatestOrder,
  onCancelOrderMode,
  onEditLatestOrder,
  onDuplicateLatestOrder,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedDimension =
    pricing.dimensions.find((d) => d.code === draft.sizeCode) ??
    pricing.dimensions[3] ??
    pricing.dimensions[0];

  const selectedFrame =
    pricing.frames.find((f) => f.id === draft.frameId) ?? pricing.frames[0];

  const basePriceUsd =
    draft.sizeCode === SizeCode.CUSTOM
      ? computeCustomBasePrice(
          draft.customWidthMm,
          draft.customHeightMm,
          pricing.customBaseUsd,
          pricing.customPerM2Usd
        )
      : selectedDimension.basePriceUsd;

  const unitPriceUsd = basePriceUsd + selectedFrame.supplementUsd;
  const itemsSubtotalUsd = unitPriceUsd * draft.quantity;
  const deliveryCalc = computeDeliveryFee(
    deliveryConfig,
    itemsSubtotalUsd,
    draft.deliveryZoneId
  );
  const deliveryFeeUsd = deliveryCalc.feeUsd;
  const totalPriceUsd = itemsSubtotalUsd + deliveryFeeUsd;

  const totalLeadDays = selectedDimension.leadDays + selectedFrame.leadExtraDays;
  const previewDeliveryDate = computeEstimatedDeliveryDate(totalLeadDays);
  const todayIso = getLocalTodayIso();
  const formattedRequestedDate = formatRequestedDateFr(draft.requestedDeliveryDate);

  const dimensionsLabel =
    draft.sizeCode === SizeCode.CUSTOM
      ? `${draft.customWidthMm || 500} × ${draft.customHeightMm || 700} mm (Sur mesure)`
      : `${selectedDimension.code} (${selectedDimension.dimensionsMm})`;

  const handleImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setValidationError(
        'Veuillez sélectionner un fichier image valide (JPG, PNG, WEBP ou TIFF).'
      );
      return;
    }

    if (file.size > 35 * 1024 * 1024) {
      setValidationError(
        'Le fichier dépasse la taille maximale autorisée (35 Mo).'
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) return;

      const probe = new Image();
      probe.onload = () => {
        setValidationError(null);
        onUpdateDraft((prev) => ({
          ...prev,
          sourceImageUrl: dataUrl,
          sourceFileName: file.name,
          imageWidthPx: probe.naturalWidth,
          imageHeightPx: probe.naturalHeight,
          fileSizeBytes: file.size,
        }));
      };
      probe.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleImageFile(file);
    }
  };

  const handleUseSamplePhoto = () => {
    // Generate a clean high-resolution sample portrait canvas dataURL locally
    const canvas = document.createElement('canvas');
    canvas.width = 1600;
    canvas.height = 2000;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 1600, 2000);
      grad.addColorStop(0, '#0a1f6e');
      grad.addColorStop(0.55, '#0b3fd6');
      grad.addColorStop(1, '#e82412');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1600, 2000);

      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.arc(1120, 480, 290, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#09102b';
      ctx.beginPath();
      ctx.arc(800, 760, 250, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(260, 2000);
      ctx.quadraticCurveTo(420, 1180, 800, 1140);
      ctx.quadraticCurveTo(1180, 1180, 1340, 2000);
      ctx.closePath();
      ctx.fill();
    }
    const sampleUrl = canvas.toDataURL('image/png');
    setValidationError(null);
    onUpdateDraft((prev) => ({
      ...prev,
      sourceImageUrl: sampleUrl,
      sourceFileName: 'portrait_studio_hd_1600x2000.png',
      imageWidthPx: 1600,
      imageHeightPx: 2000,
      fileSizeBytes: null,
    }));
  };

  const getHdStatus = (): {
    status: 'optimal' | 'attention' | 'sample';
    message: string;
  } => {
    if (!draft.imageWidthPx || !draft.imageHeightPx) {
      return {
        status: 'attention',
        message: 'Résolution en attente d’analyse.',
      };
    }
    const minSide = Math.min(draft.imageWidthPx, draft.imageHeightPx);
    const maxSide = Math.max(draft.imageWidthPx, draft.imageHeightPx);
    const needsUltraHd =
      draft.sizeCode === SizeCode.A1 || draft.sizeCode === SizeCode.A2;

    if (needsUltraHd && maxSide < 2000) {
      return {
        status: 'attention',
        message: `Image détectée à ${draft.imageWidthPx} × ${draft.imageHeightPx} px. Pour un format ${draft.sizeCode}, notre équipe appliquera une mise à l’échelle HD ou vous demandera le fichier original HD via WhatsApp.`,
      };
    }

    if (minSide >= 1000) {
      return {
        status: 'optimal',
        message: `Résolution vérifiée : ${draft.imageWidthPx} × ${draft.imageHeightPx} px — compatible impression Haute Définition.`,
      };
    }

    return {
      status: 'attention',
      message: `Image de ${draft.imageWidthPx} × ${draft.imageHeightPx} px. Format HD (300 DPI) requis : nous vous recommandons d’envoyer la version HD originale.`,
    };
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setValidationError(null);

    if (!draft.sourceImageUrl) {
      setValidationError(
        'Veuillez téléverser votre photo source avant de valider votre commande.'
      );
      return;
    }

    if (
      draft.sizeCode === SizeCode.CUSTOM &&
      (draft.customWidthMm < 50 || draft.customHeightMm < 50)
    ) {
      setValidationError(
        'Les dimensions personnalisées doivent être d’au moins 50 × 50 mm.'
      );
      return;
    }

    if (
      draft.colorStyle === ColorStyle.AUTRES &&
      draft.customColorNote.trim().length < 2
    ) {
      setValidationError(
        'Veuillez préciser la couleur ou le rendu souhaité dans le champ « Autres ».'
      );
      return;
    }

    if (!draft.requestedDeliveryDate) {
      setValidationError(
        'Veuillez choisir votre date de livraison souhaitée avant de valider votre commande.'
      );
      return;
    }

    if (draft.requestedDeliveryDate < todayIso) {
      setValidationError(
        'La date de livraison souhaitée ne peut pas être antérieure à aujourd’hui.'
      );
      return;
    }

    if (!currentUser) {
      setValidationError(
        "Inscription obligatoire : veuillez d'abord créer votre compte client (Nom, Prénom, Adresse réelle et Numéro WhatsApp) pour confirmer la commande."
      );
      return;
    }

    const isEditing = Boolean(draft.editingOrderNumber);
    const hdInfo = getHdStatus();
    const orderNumber = isEditing
      ? draft.editingOrderNumber!
      : `PA-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const payloadImageUrl = draft.sourceImageUrl.startsWith('data:image/')
      ? draft.sourceImageUrl
      : '';

    const confirmed: ConfirmedOrder = {
      orderNumber,
      createdAt: new Date().toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      }),
      estimatedDeliveryDate:
        formatRequestedDateFr(draft.requestedDeliveryDate) ||
        draft.requestedDeliveryDate,
      requestedDeliveryDate: draft.requestedDeliveryDate,
      hdVerifiedStatus: hdInfo.status,
      hdRecommendationNote:
        'Recommandation obligatoire PortAlad : votre photo doit être imprimée en format Haute Définition (HD — 300 DPI minimum, sans compression excessive) afin de préserver la finesse des détails et l’uniformité du rendu.',
      user: currentUser,
      creationType: draft.creationType,
      colorStyle: draft.colorStyle,
      customColorNote:
        draft.colorStyle === ColorStyle.AUTRES
          ? draft.customColorNote.trim()
          : undefined,
      sizeCode: draft.sizeCode,
      customWidthMm:
        draft.sizeCode === SizeCode.CUSTOM ? draft.customWidthMm : undefined,
      customHeightMm:
        draft.sizeCode === SizeCode.CUSTOM ? draft.customHeightMm : undefined,
      dimensionsLabel,
      frameId: draft.frameId,
      frameName: selectedFrame.name,
      quantity: draft.quantity,
      unitPriceUsd,
      deliveryFeeUsd,
      deliveryZoneName: deliveryCalc.zoneName,
      totalPriceUsd,
      sourceFileName: draft.sourceFileName || 'photo_client_hd.png',
      sourceImageUrl: payloadImageUrl,
      imageWidthPx: draft.imageWidthPx,
      imageHeightPx: draft.imageHeightPx,
      fileSizeBytes: draft.fileSizeBytes,
      status: 'En attente',
      notes: draft.notes.trim(),
    };

    try {
      setIsSubmitting(true);
      await onConfirmOrder(confirmed);
    } catch (err) {
      setValidationError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’envoi de votre commande HD. Veuillez réessayer.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const cleanWhatsappPhone = contacts.numero.replace(/[^0-9]/g, '');

  // If an order was just validated, show the full HD Validation & Delivery Receipt
  if (latestOrder) {
    const receiptImageUrl = latestOrder.sourceImageUrl || '';

    const canEditLatest =
      latestOrder.status !== 'En cours de livraison' &&
      latestOrder.status !== 'En route pour livraison' &&
      latestOrder.status !== 'Livré';

    const latestColorLabel = formatColorStyleLabel(
      latestOrder.colorStyle,
      latestOrder.customColorNote
    );
    const latestFin = getOrderFinancials(latestOrder);

    const whatsappSummary = encodeURIComponent(
      `Bonjour PortAlad, je viens de valider la commande ${latestOrder.orderNumber}.\n` +
        `Client : ${latestOrder.user.prenom} ${latestOrder.user.nom}\n` +
        `Création : ${latestOrder.creationType}\n` +
        `Couleur / Rendu : ${latestColorLabel}\n` +
        `Dimensions : ${latestOrder.dimensionsLabel}\n` +
        `Cadre : ${latestOrder.frameName}\n` +
        `Quantité : ${latestOrder.quantity}\n` +
        `Sous-total articles : ${latestFin.itemsSubtotalUsd.toFixed(2)} $\n` +
        `Frais de livraison${latestFin.deliveryZoneName ? ` (${latestFin.deliveryZoneName})` : ''} : ${
          latestFin.deliveryFeeUsd > 0
            ? `${latestFin.deliveryFeeUsd.toFixed(2)} $`
            : 'Offerte (0.00 $)'
        }\n` +
        `Total : ${latestFin.totalPriceUsd.toFixed(2)} $\n` +
        `Date de livraison souhaitée : ${latestOrder.estimatedDeliveryDate}\n` +
        `Adresse : ${latestOrder.user.adresseReelle}`
    );

    return (
      <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-[#111629]">
          <div className="h-1.5 w-full portalad-accent-bar" />
          <div className="p-6 sm:p-10 space-y-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>Commande validée et enregistrée</span>
                </div>
                <h2 className="font-display text-2xl font-bold text-[#0b1538] sm:text-3xl dark:text-white">
                  Récapitulatif officiel{' '}
                  <span className="font-mono-tabular text-[#0b3fd6] dark:text-[#7aa2ff]">
                    #{latestOrder.orderNumber}
                  </span>
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Enregistrée le {latestOrder.createdAt} pour {latestOrder.user.prenom}{' '}
                  {latestOrder.user.nom}
                  {latestOrder.updatedAt ? ` · Modifiée le ${latestOrder.updatedAt}` : ''}.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canEditLatest && onEditLatestOrder && (
                  <button
                    type="button"
                    onClick={() => onEditLatestOrder(latestOrder)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#0b3fd6]/35 bg-[#0b3fd6]/5 px-3.5 py-2 text-xs font-semibold text-[#0b3fd6] transition-colors hover:bg-[#0b3fd6]/10 whitespace-nowrap dark:border-[#6696ff]/40 dark:text-[#7aa2ff]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Modifier</span>
                  </button>
                )}
                {onDuplicateLatestOrder && (
                  <button
                    type="button"
                    onClick={() => onDuplicateLatestOrder(latestOrder)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#0b1538] transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <CopyPlus className="h-3.5 w-3.5" />
                    <span>Dupliquer (autre photo)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onResetLatestOrder}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-[#0b1538] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Nouvelle commande</span>
                </button>
              </div>
            </div>

            {/* Mandatory HD Recommendation & Delivery Date Callout */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#0b3fd6]/25 bg-[#0b3fd6]/5 p-5 dark:border-[#6696ff]/30 dark:bg-[#2457e8]/10">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#0b3fd6] dark:text-[#7aa2ff]" />
                  <div className="space-y-1.5">
                    <h3 className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                      Format HD Obligatoire pour l’Impression
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {latestOrder.hdRecommendationNote}
                    </p>
                    <p className="text-xs font-medium text-[#0b3fd6] dark:text-[#7aa2ff]">
                      Fichier joint : {latestOrder.sourceFileName}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-amber-50/70 p-5 dark:border-amber-400/30 dark:bg-amber-950/20">
                <div className="flex items-start gap-3">
                  <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-[#e82412] dark:text-amber-400" />
                  <div className="space-y-1.5">
                    <h3 className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                      Date de Livraison Demandée (Client)
                    </h3>
                    <p className="font-display text-lg font-bold capitalize text-[#e82412] dark:text-amber-300">
                      {latestOrder.estimatedDeliveryDate}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Adresse de livraison : {latestOrder.user.adresseReelle}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Artwork preview + summary table */}
            <div className="grid grid-cols-1 gap-8 border-t border-slate-200 pt-6 md:grid-cols-12 dark:border-slate-800">
              <div className="md:col-span-4">
                <div className="mx-auto max-w-[220px]">
                  <ArtworkCanvas
                    imageUrl={receiptImageUrl}
                    frameId={latestOrder.frameId}
                    colorStyle={latestOrder.colorStyle}
                    title={latestOrder.creationType}
                    showFrameLabel
                  />
                </div>
              </div>

              <div className="space-y-4 md:col-span-8">
                <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                  <div className="flex justify-between py-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">Type de création</dt>
                    <dd className="font-medium text-[#0b1538] dark:text-white">
                      {latestOrder.creationType}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">Couleur / Rendu</dt>
                    <dd className="font-medium text-[#0b1538] dark:text-white">
                      {latestColorLabel}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">Dimensions</dt>
                    <dd className="font-mono-tabular font-medium text-[#0b1538] dark:text-white">
                      {latestOrder.dimensionsLabel}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">Type de cadre</dt>
                    <dd className="font-medium text-[#0b1538] dark:text-white">
                      {latestOrder.frameName}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">Quantité</dt>
                    <dd className="font-mono-tabular font-medium text-[#0b1538] dark:text-white">
                      {latestOrder.quantity}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">
                      WhatsApp client enregistré
                    </dt>
                    <dd className="font-mono-tabular font-medium text-[#0b1538] dark:text-white">
                      {latestOrder.user.whatsapp}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">
                      Sous-total articles
                    </dt>
                    <dd className="font-mono-tabular font-medium text-[#0b1538] dark:text-white">
                      {latestFin.itemsSubtotalUsd.toFixed(2).replace('.', ',')} $
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-slate-500 dark:text-slate-400">
                      Frais de livraison
                      {latestFin.deliveryZoneName
                        ? ` (${latestFin.deliveryZoneName})`
                        : ''}
                    </dt>
                    <dd className="font-mono-tabular font-medium text-[#0b1538] dark:text-white">
                      {latestFin.deliveryFeeUsd > 0
                        ? `+${latestFin.deliveryFeeUsd.toFixed(2).replace('.', ',')} $`
                        : 'Offerte (0,00 $)'}
                    </dd>
                  </div>
                  <div className="flex justify-between py-3 text-base">
                    <dt className="font-semibold text-[#0b1538] dark:text-white">
                      Total commande
                    </dt>
                    <dd className="font-mono-tabular text-xl font-bold text-[#0b3fd6] dark:text-[#7aa2ff]">
                      {latestFin.totalPriceUsd.toFixed(2).replace('.', ',')} $
                    </dd>
                  </div>
                </dl>

                {cleanWhatsappPhone && (
                  <div className="flex flex-wrap gap-3 pt-2">
                    <a
                      href={`https://wa.me/${cleanWhatsappPhone}?text=${whatsappSummary}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Envoyer ma photo HD &amp; confirmer sur WhatsApp</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const hdLiveStatus = getHdStatus();

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      <div className="mb-8 space-y-2 border-b border-slate-200 pb-6 dark:border-slate-800">
        <p className="text-xs font-semibold tracking-wider text-[#0b3fd6] uppercase dark:text-[#6696ff]">
          Atelier de Commande Sur Mesure
        </p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0b1538] sm:text-4xl dark:text-white">
          Commander votre portrait, affiche ou cadre photo
        </h1>
        <p className="max-w-3xl text-sm text-slate-600 dark:text-slate-300">
          Importez votre image, choisissez le type de cadre, sélectionnez un format de A7 à A1
          (ou sur mesure) et visualisez instantanément votre tarif et date de livraison.
        </p>
      </div>

      {/* Edit or Duplicate Order Mode Banners */}
      {draft.editingOrderNumber && (
        <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-[#0b3fd6]/35 bg-[#0b3fd6]/8 p-4 sm:flex-row sm:items-center dark:border-[#6696ff]/40 dark:bg-[#2457e8]/15">
          <div className="flex items-start gap-3">
            <Pencil className="mt-0.5 h-5 w-5 shrink-0 text-[#0b3fd6] dark:text-[#7aa2ff]" />
            <div>
              <p className="text-sm font-bold text-[#0b1538] dark:text-white">
                Modification de la commande #{draft.editingOrderNumber}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Modifiez les dimensions, le cadre, la date de livraison souhaitée ou remplacez la photo HD puis enregistrez.
              </p>
            </div>
          </div>
          {onCancelOrderMode && (
            <button
              type="button"
              onClick={onCancelOrderMode}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-[#111629] dark:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
              <span>Annuler la modification</span>
            </button>
          )}
        </div>
      )}

      {draft.duplicatedFromOrderNumber && !draft.editingOrderNumber && (
        <div className="mb-6 flex flex-col justify-between gap-4 rounded-xl border border-amber-400/50 bg-amber-50/90 p-4 sm:flex-row sm:items-center dark:border-amber-500/40 dark:bg-amber-950/25">
          <div className="flex items-start gap-3">
            <CopyPlus className="mt-0.5 h-5 w-5 shrink-0 text-[#e82412] dark:text-amber-400" />
            <div>
              <p className="text-sm font-bold text-[#0b1538] dark:text-white">
                Duplication de la commande #{draft.duplicatedFromOrderNumber}
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Vos paramètres ont été copiés. Importez maintenant la nouvelle photo HD à utiliser et choisissez votre date de livraison.
              </p>
            </div>
          </div>
          {onCancelOrderMode && (
            <button
              type="button"
              onClick={onCancelOrderMode}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-[#111629] dark:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
              <span>Annuler</span>
            </button>
          )}
        </div>
      )}

      {/* Mandatory Auth Status Banner if not signed in */}
      {!currentUser && (
        <div className="mb-8 flex flex-col justify-between gap-4 rounded-xl border border-amber-300/80 bg-amber-50/90 p-4 sm:flex-row sm:items-center dark:border-amber-500/30 dark:bg-amber-950/25">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#e82412] dark:text-amber-400" />
            <div>
              <p className="text-sm font-semibold text-[#0b1538] dark:text-white">
                Inscription requise pour valider la commande
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Vous pouvez configurer votre portrait et voir le prix dès maintenant, puis
                vous inscrire (Nom, Prénom, Adresse réelle et WhatsApp) avant la validation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRequireAuth}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#0b1538] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#18275c] whitespace-nowrap shrink-0 dark:bg-[#2457e8] dark:hover:bg-[#3b6bf5]"
          >
            S’inscrire / Se connecter
          </button>
        </div>
      )}

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left & Center Column: Configuration Form */}
        <div className="space-y-8 lg:col-span-7">
          {/* Step A: Upload Source Photo */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#111629]">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
                01. Importer votre photo source (Format HD recommandé)
              </h2>
              {draft.sourceImageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      sourceImageUrl: null,
                      sourceFileName: null,
                      imageWidthPx: null,
                      imageHeightPx: null,
                      fileSizeBytes: null,
                    }))
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#e82412] hover:underline"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Retirer</span>
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
                isDragging
                  ? 'border-[#0b3fd6] bg-[#0b3fd6]/5 dark:border-[#6696ff]'
                  : 'border-slate-300 bg-slate-50/60 dark:border-slate-700 dark:bg-[#0c101d]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
                id="portalad-photo-upload"
              />

              {!draft.sourceImageUrl ? (
                <div className="space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#0b3fd6]/10 text-[#0b3fd6] dark:bg-[#3b72ff]/15 dark:text-[#7aa2ff]">
                    <Upload className="h-6 w-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#0b1538] dark:text-white">
                      Glissez-déposez votre photo ici ou parcourez vos fichiers
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Formats acceptés : JPG, PNG, WEBP, TIFF · Qualité HD (300 DPI) recommandée
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0b3fd6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0832ad]"
                    >
                      <ImagePlus className="h-4 w-4" />
                      <span>Choisir une photo</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleUseSamplePhoto}
                      className="inline-flex min-h-[42px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-[#151b2e] dark:text-slate-200 dark:hover:bg-[#1e2640]"
                    >
                      Tester avec une photo démo HD
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-between gap-4 sm:flex-row sm:text-left">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#0b1538] dark:text-white">
                      {draft.sourceFileName}
                      {formatBytes(draft.fileSizeBytes) && (
                        <span className="ml-2 font-mono-tabular text-xs font-normal text-slate-500 dark:text-slate-400">
                          ({formatBytes(draft.fileSizeBytes)})
                        </span>
                      )}
                    </p>
                    <p
                      className={`text-xs ${
                        hdLiveStatus.status === 'optimal'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {hdLiveStatus.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-[#151b2e] dark:text-slate-200"
                  >
                    Changer de photo
                  </button>
                </div>
              )}
            </div>

            <div className="mt-4">
              <label
                htmlFor="creation-type"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Catégorie de réalisation
              </label>
              <select
                id="creation-type"
                value={draft.creationType}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    creationType: e.target.value as CreationType,
                  }))
                }
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
              >
                {CREATION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-5">
              <p className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Couleur &amp; Style de rendu
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {COLOR_STYLE_OPTIONS.map((option) => {
                  const selected = draft.colorStyle === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          colorStyle: option.id,
                        }))
                      }
                      className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? 'border-[#0b3fd6] bg-[#0b3fd6]/8 dark:border-[#6696ff] dark:bg-[#2457e8]/15'
                          : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 dark:border-slate-800 dark:bg-[#0c101d] dark:hover:border-slate-700'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 h-6 w-6 shrink-0 rounded-full border border-slate-300 dark:border-slate-600 ${
                          option.id === ColorStyle.NOIR_ET_BLANC
                            ? 'bg-gradient-to-br from-black via-slate-600 to-white'
                            : option.id === ColorStyle.DESSINE
                            ? 'bg-[repeating-linear-gradient(135deg,#1e293b_0_2px,#f1f5f9_2px_5px)]'
                            : option.id === ColorStyle.AUTRES
                            ? 'bg-gradient-to-br from-[#0b3fd6] via-[#e82412] to-[#f59e0b]'
                            : 'bg-gradient-to-br from-emerald-500 via-sky-500 to-rose-500'
                        }`}
                      />
                      <span className="min-w-0">
                        <span className="block font-display text-sm font-bold text-[#0b1538] dark:text-white">
                          {option.label}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                          {option.subtitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {draft.colorStyle === ColorStyle.AUTRES && (
                <div className="mt-3">
                  <label
                    htmlFor="custom-color-note"
                    className="mb-1.5 block text-xs font-semibold text-[#0b3fd6] dark:text-[#7aa2ff]"
                  >
                    Précisez la couleur ou le rendu souhaité{' '}
                    <span className="text-[#e82412]">*</span>
                  </label>
                  <input
                    id="custom-color-note"
                    type="text"
                    required
                    value={draft.customColorNote}
                    onChange={(e) =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        customColorNote: e.target.value,
                      }))
                    }
                    placeholder="Ex. : Sépia doré, Bleu royal & Or, Effet aquarelle, Vintage chaud..."
                    className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] placeholder:text-slate-400 focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Step B: Dimensions Selector (A1 - A7 + Custom) */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#111629]">
            <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
              02. Dimensions standardisées (A1 à A7) &amp; Sur mesure
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Le tarif se recalcule automatiquement selon le format exact sélectionné.
            </p>

            <div className="mt-4">
              <label
                htmlFor="size-selector"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Sélectionner les dimensions
              </label>
              <select
                id="size-selector"
                value={draft.sizeCode}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    sizeCode: e.target.value as SizeCode,
                  }))
                }
                className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-[#0b1538] focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
              >
                {pricing.dimensions.map((dim) => (
                  <option key={dim.code} value={dim.code}>
                    {dim.label} ({dim.dimensionsMm}) —{' '}
                    {dim.code === SizeCode.CUSTOM
                      ? 'Tarif calculé selon mm'
                      : `${dim.basePriceUsd.toFixed(2).replace('.', ',')} $`}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick clickable size matrix */}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {pricing.dimensions.map((dim) => {
                const isSelected = draft.sizeCode === dim.code;
                return (
                  <button
                    key={dim.code}
                    type="button"
                    onClick={() =>
                      onUpdateDraft((prev) => ({ ...prev, sizeCode: dim.code }))
                    }
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[#0b3fd6] bg-[#0b3fd6]/8 dark:border-[#6696ff] dark:bg-[#2457e8]/15'
                        : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 dark:border-slate-800 dark:bg-[#0c101d] dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                        {dim.code === SizeCode.CUSTOM ? 'Sur mesure' : dim.code}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-[#0b3fd6] dark:text-[#7aa2ff]">
                        {dim.code === SizeCode.CUSTOM
                          ? `${computeCustomBasePrice(
                              draft.customWidthMm,
                              draft.customHeightMm,
                              pricing.customBaseUsd,
                              pricing.customPerM2Usd
                            )}$`
                          : `${dim.basePriceUsd}$`}
                      </span>
                    </div>
                    <span className="mt-1 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                      {dim.code === SizeCode.CUSTOM ? 'Libre (etc.)' : dim.dimensionsMm}
                    </span>
                  </button>
                );
              })}
            </div>

            {draft.sizeCode === SizeCode.CUSTOM && (
              <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2 dark:bg-[#0d1222]">
                <div>
                  <label
                    htmlFor="custom-width"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Largeur personnalisée (mm)
                  </label>
                  <input
                    id="custom-width"
                    type="number"
                    min={50}
                    max={2000}
                    value={draft.customWidthMm}
                    onChange={(e) =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        customWidthMm: Number(e.target.value) || 0,
                      }))
                    }
                    className="font-mono-tabular min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#111629] dark:text-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="custom-height"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Hauteur personnalisée (mm)
                  </label>
                  <input
                    id="custom-height"
                    type="number"
                    min={50}
                    max={2000}
                    value={draft.customHeightMm}
                    onChange={(e) =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        customHeightMm: Number(e.target.value) || 0,
                      }))
                    }
                    className="font-mono-tabular min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0b1538] dark:border-slate-700 dark:bg-[#111629] dark:text-white"
                  />
                </div>
              </div>
            )}

            <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
              {selectedDimension.usageNote} · Résolution recommandée :{' '}
              <span className="font-mono-tabular font-medium text-[#0b1538] dark:text-slate-200">
                {selectedDimension.recommendedMinPx}
              </span>
            </p>
          </div>

          {/* Step C: All Photo Frame Types */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#111629]">
            <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
              03. Toutes les sortes de cadres photo &amp; œuvres d’art
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Chaque finition est assemblée manuellement dans notre atelier.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {pricing.frames.map((frame) => {
                const active = draft.frameId === frame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() =>
                      onUpdateDraft((prev) => ({ ...prev, frameId: frame.id }))
                    }
                    className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                      active
                        ? 'border-[#0b3fd6] bg-[#0b3fd6]/8 dark:border-[#6696ff] dark:bg-[#2457e8]/15'
                        : 'border-slate-200 bg-slate-50/40 hover:border-slate-300 dark:border-slate-800 dark:bg-[#0c101d] dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex w-full items-start justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                        {frame.name}
                      </span>
                      <span className="font-mono-tabular text-xs font-semibold text-[#e82412] whitespace-nowrap shrink-0 dark:text-[#ff7854]">
                        +{frame.supplementUsd} $
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                      {frame.subtitle}
                    </p>
                    <span className="mt-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Matériau : {frame.material}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5">
              <label
                htmlFor="order-notes"
                className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Instructions artistiques complémentaires (facultatif)
              </label>
              <textarea
                id="order-notes"
                rows={2}
                value={draft.notes}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({ ...prev, notes: e.target.value }))
                }
                placeholder="Ex. : fond royal uni, retouche lumière, texte commémoratif en bas du portrait..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] placeholder:text-slate-400 focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Live Framed Preview & Price Summary */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 space-y-6 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#111629]">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
                Aperçu &amp; Devis Automatique
              </h2>
              <span className="font-mono-tabular text-xs font-semibold text-[#0b3fd6] dark:text-[#7aa2ff]">
                {draft.sizeCode === SizeCode.CUSTOM ? 'Sur mesure' : draft.sizeCode}
              </span>
            </div>

            <div className="rounded-xl bg-slate-100 p-6 dark:bg-[#0b0f1c]">
              <div className="mx-auto max-w-[230px]">
                <ArtworkCanvas
                  imageUrl={draft.sourceImageUrl}
                  styleType="atelier-flamme"
                  frameId={draft.frameId}
                  colorStyle={draft.colorStyle}
                  title="Aperçu de votre commande PortAlad"
                  showFrameLabel
                />
              </div>
            </div>

            {/* Price Breakdown */}
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Couleur / Rendu</dt>
                <dd className="font-medium text-[#0b1538] dark:text-white text-right">
                  {formatColorStyleLabel(draft.colorStyle, draft.customColorNote)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Dimensions</dt>
                <dd className="font-mono-tabular font-medium text-[#0b1538] dark:text-white">
                  {dimensionsLabel}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">Tarif format</dt>
                <dd className="font-mono-tabular font-medium text-[#0b1538] dark:text-white">
                  {basePriceUsd.toFixed(2).replace('.', ',')} $
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  Cadre ({selectedFrame.name})
                </dt>
                <dd className="font-mono-tabular font-medium text-[#0b1538] dark:text-white">
                  +{selectedFrame.supplementUsd.toFixed(2).replace('.', ',')} $
                </dd>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
                <dt className="text-slate-600 dark:text-slate-300">Quantité</dt>
                <dd className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Diminuer la quantité"
                    onClick={() =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        quantity: Math.max(1, prev.quantity - 1),
                      }))
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="font-mono-tabular w-6 text-center font-semibold text-[#0b1538] dark:text-white">
                    {draft.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Augmenter la quantité"
                    onClick={() =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        quantity: Math.min(50, prev.quantity + 1),
                      }))
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </dd>
              </div>

              <div className="flex justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <dt className="text-slate-600 dark:text-slate-300">
                  Sous-total articles
                </dt>
                <dd className="font-mono-tabular font-semibold text-[#0b1538] dark:text-white">
                  {itemsSubtotalUsd.toFixed(2).replace('.', ',')} $
                </dd>
              </div>

              {deliveryConfig.zones.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <label
                    htmlFor="order-delivery-zone"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Zone / Commune de livraison
                  </label>
                  <select
                    id="order-delivery-zone"
                    value={draft.deliveryZoneId || ''}
                    onChange={(e) =>
                      onUpdateDraft((prev) => ({
                        ...prev,
                        deliveryZoneId: e.target.value,
                      }))
                    }
                    className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#0b1538] focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                  >
                    <option value="">
                      Tarif standard (
                      {deliveryConfig.defaultFeeUsd === 0
                        ? 'Offerte'
                        : `${deliveryConfig.defaultFeeUsd.toFixed(2).replace('.', ',')} $`}
                      )
                    </option>
                    {deliveryConfig.zones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.name} —{' '}
                        {zone.feeUsd === 0
                          ? 'Offerte'
                          : `${zone.feeUsd.toFixed(2).replace('.', ',')} $`}
                        {zone.note ? ` (${zone.note})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">
                  Frais de livraison
                  {deliveryCalc.zoneName ? ` (${deliveryCalc.zoneName})` : ''}
                </dt>
                <dd className="font-mono-tabular font-medium text-[#0b1538] dark:text-white">
                  {deliveryFeeUsd > 0 ? (
                    `+${deliveryFeeUsd.toFixed(2).replace('.', ',')} $`
                  ) : (
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Offerte (0,00 $)
                    </span>
                  )}
                </dd>
              </div>

              {deliveryConfig.freeOverUsd > 0 && !deliveryCalc.isFreeByThreshold && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  Livraison gratuite dès{' '}
                  <span className="font-mono-tabular font-semibold">
                    {deliveryConfig.freeOverUsd.toFixed(2).replace('.', ',')} $
                  </span>{' '}
                  d’articles.
                </p>
              )}

              {deliveryCalc.isFreeByThreshold && (
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  Livraison offerte appliquée (seuil de{' '}
                  {deliveryConfig.freeOverUsd.toFixed(2).replace('.', ',')} $ atteint).
                </p>
              )}

              {deliveryConfig.note && (
                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Note livraison : {deliveryConfig.note}
                </p>
              )}

              <div className="flex items-baseline justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
                <dt className="font-display text-base font-bold text-[#0b1538] dark:text-white">
                  Total à payer
                </dt>
                <dd className="font-mono-tabular text-2xl font-bold text-[#0b3fd6] dark:text-[#7aa2ff]">
                  {totalPriceUsd.toFixed(2).replace('.', ',')} $
                </dd>
              </div>
            </dl>

            {/* Client-emitted Delivery Date Selector & Mandatory HD Print Note */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0d1222]">
              <div>
                <label
                  htmlFor="client-delivery-date"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[#0b1538] dark:text-white"
                >
                  <CalendarClock className="h-4 w-4 text-[#0b3fd6] dark:text-[#7aa2ff]" />
                  <span>
                    Date de livraison souhaitée (émise par vos soins){' '}
                    <span className="text-[#e82412]">*</span>
                  </span>
                </label>
                <input
                  id="client-delivery-date"
                  type="date"
                  min={todayIso}
                  required
                  value={draft.requestedDeliveryDate}
                  onChange={(e) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      requestedDeliveryDate: e.target.value,
                    }))
                  }
                  className="font-mono-tabular min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-[#0b1538] focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#111629] dark:text-white"
                />
                {formattedRequestedDate && (
                  <p className="mt-1.5 text-xs font-semibold capitalize text-[#0b3fd6] dark:text-[#7aa2ff]">
                    Livraison demandée : {formattedRequestedDate}
                  </p>
                )}
              </div>

              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                Délai indicatif de fabrication : ~{totalLeadDays} jours (suggestion :{' '}
                <span className="capitalize">{previewDeliveryDate}</span>). Impression
                obligatoire au format{' '}
                <span className="font-semibold text-[#0b3fd6] dark:text-[#7aa2ff]">
                  HD (300 DPI)
                </span>
                .
              </p>
            </div>

            {/* Validation Error Alert */}
            {validationError && (
              <div
                role="alert"
                className="flex flex-col gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-200"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#e82412]" />
                  <span>{validationError}</span>
                </div>
                {!currentUser && (
                  <button
                    type="button"
                    onClick={onRequireAuth}
                    className="self-start rounded-md bg-[#e82412] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c81d0d]"
                  >
                    Aller à Connexion / Inscription →
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0b3fd6] via-[#2b3fe0] to-[#e82412] px-6 py-3 text-sm font-bold text-white shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b3fd6]"
            >
              <span>
                {isSubmitting
                  ? draft.editingOrderNumber
                    ? 'Enregistrement des modifications...'
                    : 'Envoi de la photo HD au studio...'
                  : draft.editingOrderNumber
                  ? 'Enregistrer les modifications'
                  : 'Valider la commande HD'}
              </span>
            </button>
          </div>
        </div>
      </form>
    </section>
  );
};
