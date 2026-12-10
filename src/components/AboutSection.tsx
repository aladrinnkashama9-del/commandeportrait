import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ExternalLink,
  FileDown,
  Globe,
  Image as ImageIcon,
  Layers,
  Mail,
  MessageSquare,
  Palette,
  Phone,
  Radio,
  Ruler,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Truck,
  UserCheck,
} from 'lucide-react';
import { PORTALAD_LOGO_PATH } from '../data/catalog';
import {
  DashboardContacts,
  DeliveryConfig,
  FrameTypeId,
  GalleryArtwork,
  PricingConfig,
  SizeCode,
  UserProfile,
  VitrinePortrait,
} from '../types/portalad';
import { ArtworkCanvas } from './ArtworkCanvas';

interface AboutSectionProps {
  contacts: DashboardContacts;
  artworks: GalleryArtwork[];
  vitrinePortraits: VitrinePortrait[];
  pricing: PricingConfig;
  deliveryConfig: DeliveryConfig;
  currentUser: UserProfile | null;
  userOrdersCount: number;
  onStartOrder: (preset?: { sizeCode?: SizeCode; frameId?: FrameTypeId }) => void;
  onGoToAuth: () => void;
  onGoToVitrine: () => void;
}

type GuideFilter = 'all' | 'client' | 'commande' | 'livraison';

export const AboutSection: React.FC<AboutSectionProps> = ({
  contacts,
  artworks,
  vitrinePortraits,
  pricing,
  deliveryConfig,
  currentUser,
  userOrdersCount,
  onStartOrder,
  onGoToAuth,
  onGoToVitrine,
}) => {
  const [guideFilter, setGuideFilter] = useState<GuideFilter>('all');

  const hasAnyContact = Boolean(
    contacts.numero ||
      contacts.email ||
      contacts.siteInternet ||
      contacts.groupeLien ||
      contacts.chaineWhatsapp
  );

  const videoVitrineCount = vitrinePortraits.filter(
    (v) => v.mediaType === 'video'
  ).length;
  const photoVitrineCount = Math.max(0, vitrinePortraits.length - videoVitrineCount);

  const guideSteps: Array<{
    id: string;
    num: string;
    group: Exclude<GuideFilter, 'all'>;
    title: string;
    summary: string;
    details: string[];
    icon: React.ReactNode;
    actionLabel?: string;
    onAction?: () => void;
  }> = [
    {
      id: 'vitrine',
      num: '01',
      group: 'client',
      title: 'Vitrine Atelier PortAlad (Photos & Shorts Vidéo)',
      summary:
        'Découvrez nos portraits encadrés et Shorts vidéo promotionnels sur la vitrine de la page d’accueil, les réalisations filtrables et les témoignages clients.',
      details: [
        `${photoVitrineCount} photo${photoVitrineCount > 1 ? 's' : ''} et ${videoVitrineCount} Short${videoVitrineCount > 1 ? 's' : ''} vidéo sur la Vitrine Atelier`,
        `${artworks.length} réalisation${artworks.length > 1 ? 's' : ''} et avis clients vérifiés`,
        'Lecture instantanée des Shorts promo avec contrôle du son',
      ],
      icon: <ImageIcon className="h-4 w-4 text-[#0b3fd6] dark:text-[#7aa2ff]" />,
      actionLabel: 'Voir la Vitrine',
      onAction: onGoToVitrine,
    },
    {
      id: 'connexion',
      num: '02',
      group: 'client',
      title: 'Connexion Simple par Numéro & Nom (Sans Google)',
      summary:
        'Aucun compte Google ni mot de passe demandé : votre numéro WhatsApp et votre nom suffisent pour être reconnu à chaque visite.',
      details: [
        '1ère fois : entrez Nom, Prénom, Adresse (ou GPS) et Numéro WhatsApp',
        'Visites suivantes : saisissez uniquement votre Numéro + Nom',
        'Accès immédiat à votre profil et à toutes vos commandes',
      ],
      icon: <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
      actionLabel: currentUser ? 'Mon espace client' : 'Me connecter / M’inscrire',
      onAction: onGoToAuth,
    },
    {
      id: 'studio',
      num: '03',
      group: 'commande',
      title: 'Studio de Commande : Photo HD, Style & Couleurs',
      summary:
        'Importez votre image avec contrôle automatique de la netteté HD (300 DPI) et choisissez le rendu artistique souhaité.',
      details: [
        'Styles disponibles : Normal, Noir et Blanc, Dessiné ou Personnalisé',
        'Formats standards de A7 à A1 ou dimensions sur mesure (en mm)',
        `${pricing.frames.length} modèles de cadres avec aperçu des suppléments`,
      ],
      icon: <Palette className="h-4 w-4 text-[#e82412] dark:text-[#ff7854]" />,
      actionLabel: 'Configurer une commande',
      onAction: () => onStartOrder(),
    },
    {
      id: 'livraison',
      num: '04',
      group: 'livraison',
      title: 'Frais de Livraison & Calcul par Zone / Quartier',
      summary:
        'Sélectionnez votre zone ou commune lors de la commande pour afficher immédiatement les frais de livraison et le total exact.',
      details: [
        `Tarif standard : ${deliveryConfig.defaultFeeUsd.toFixed(2).replace('.', ',')} $`,
        deliveryConfig.freeOverUsd > 0
          ? `Livraison offerte dès ${deliveryConfig.freeOverUsd.toFixed(2).replace('.', ',')} $ d’achat`
          : 'Tarif transparent affiché avant validation',
        `${deliveryConfig.zones.length} zone${deliveryConfig.zones.length > 1 ? 's' : ''} / quartier${deliveryConfig.zones.length > 1 ? 's' : ''} paramétré${deliveryConfig.zones.length > 1 ? 's' : ''}`,
      ],
      icon: <Truck className="h-4 w-4 text-[#0b3fd6] dark:text-[#7aa2ff]" />,
      actionLabel: 'Voir les frais en détail',
      onAction: () => setGuideFilter('livraison'),
    },
    {
      id: 'suivi',
      num: '05',
      group: 'livraison',
      title: 'Suivi en Direct, Modifications & Factures PDF',
      summary:
        'Suivez chaque étape de fabrication et téléchargez vos justificatifs officiels directement depuis votre compte client.',
      details: [
        'Étapes : En attente → En impression HD → En route → Livré',
        'Modification, duplication ou annulation avant mise en livraison',
        'Téléchargement du Bon de commande et Facture de livraison PDF',
      ],
      icon: <FileDown className="h-4 w-4 text-amber-600 dark:text-amber-400" />,
      actionLabel: 'Suivre mes commandes',
      onAction: onGoToAuth,
    },
    {
      id: 'pwa',
      num: '06',
      group: 'client',
      title: 'Application Installable (PWA) & Mode Clair/Sombre',
      summary:
        'Installez PortAlad sur votre écran d’accueil pour commander plus vite, recevoir les alertes et basculer entre mode clair et sombre.',
      details: [
        'Compatible téléphone, tablette et ordinateur',
        'Bouton Clair / Sombre toujours accessible en haut de l’écran',
        'Envoi direct du récapitulatif complet vers notre WhatsApp',
      ],
      icon: <Smartphone className="h-4 w-4 text-[#0b3fd6] dark:text-[#7aa2ff]" />,
    },
  ];

  const filteredSteps =
    guideFilter === 'all'
      ? guideSteps
      : guideSteps.filter((step) => step.group === guideFilter);

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-10 sm:px-6">
      {/* 1. Interactive Usage Dashboard Header */}
      <section className="space-y-6 rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-10 dark:border-slate-800 dark:bg-[#111629]">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-[#0b3fd6] uppercase dark:text-[#6696ff]">
              <Sparkles className="h-4 w-4" />
              <span>Lisez-nous · Tableau de bord d’utilisation PortAlad</span>
            </div>
            <h1
              className="font-display text-2xl font-bold tracking-tight text-[#0b1538] sm:text-4xl dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              Guide complet &amp; tableau de bord pour utiliser toute l’application PortAlad.
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Retrouvez ici toutes les fonctionnalités de{' '}
              <strong className="text-[#0b1538] dark:text-white">PortAlad</strong>{' '}
              mises à jour en direct : Vitrine Atelier (photos &amp; Shorts vidéo),
              connexion sans Google par Numéro &amp; Nom, choix des couleurs,
              tarifs A1–A7, zones et frais de livraison, suivi HD et
              téléchargement des factures PDF.
            </p>

            {/* Quick Live Platform Status Strip */}
            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0d1222]">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Vitrine Atelier
                </p>
                <p className="font-mono-tabular mt-1 text-base font-bold text-[#0b1538] dark:text-white">
                  {photoVitrineCount} photo{photoVitrineCount > 1 ? 's' : ''} ·{' '}
                  {videoVitrineCount} short{videoVitrineCount > 1 ? 's' : ''}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0d1222]">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Formats &amp; Cadres
                </p>
                <p className="font-mono-tabular mt-1 text-lg font-bold text-[#0b3fd6] dark:text-[#7aa2ff]">
                  {pricing.dimensions.length} · {pricing.frames.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0d1222]">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Livraison standard
                </p>
                <p className="font-mono-tabular mt-1 text-lg font-bold text-[#0b1538] dark:text-white">
                  {deliveryConfig.defaultFeeUsd.toFixed(2).replace('.', ',')} $
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0d1222]">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Votre session
                </p>
                <p className="mt-1 truncate text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  {currentUser
                    ? `${currentUser.prenom} (${userOrdersCount} cmd)`
                    : 'Mode visiteur'}
                </p>
              </div>
            </div>
          </div>

          {/* Right Brand & Quick Launch Card */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 p-6 text-center lg:col-span-4 dark:border-slate-800 dark:bg-[#0d1222]">
            <img
              src={PORTALAD_LOGO_PATH}
              alt="Logo officiel PortAlad"
              referrerPolicy="no-referrer"
              className="h-32 w-auto rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200 dark:ring-slate-700"
            />
            <h2 className="mt-4 font-display text-lg font-bold text-[#0b1538] dark:text-white">
              PortAlad — Portrait &amp; Design
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Impression 300 DPI · Cadres artisanaux · Livraison suivie
            </p>
            <div className="mt-5 flex w-full flex-col gap-2">
              <button
                type="button"
                onClick={() => onStartOrder()}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0b3fd6] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0832ad]"
              >
                <span>Commander maintenant</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onGoToAuth}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0b1538] transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-[#111629] dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>
                  {currentUser ? 'Voir mes commandes' : 'Connexion Numéro + Nom'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Filter Bar + Step-by-Step Usage Dashboard */}
        <div className="border-t border-slate-200 pt-6 dark:border-slate-800">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
                Parcours &amp; fonctions disponibles étape par étape
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Filtrez par thème pour consulter rapidement le fonctionnement de chaque outil.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Tout voir (6)' },
                  { id: 'client', label: 'Accueil & Connexion' },
                  { id: 'commande', label: 'Commande & Couleurs' },
                  { id: 'livraison', label: 'Livraison & Suivi' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGuideFilter(tab.id)}
                  className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    guideFilter === tab.id
                      ? 'bg-[#0b3fd6] text-white dark:bg-[#2457e8]'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#0d1222] dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredSteps.map((step) => (
              <div
                key={step.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-slate-50 p-5 dark:border-slate-800 dark:bg-[#0d1222]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular inline-flex items-center gap-1.5 text-xs font-bold text-[#0b3fd6] dark:text-[#7aa2ff]">
                      {step.icon}
                      <span>ÉTAPE {step.num}</span>
                    </span>
                    <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                  <h3 className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                    {step.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {step.summary}
                  </p>
                  <ul className="space-y-1.5 border-t border-slate-200/80 pt-3 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-300">
                    {step.details.map((detail) => (
                      <li key={detail} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {step.actionLabel && step.onAction && (
                  <button
                    type="button"
                    onClick={step.onAction}
                    className="mt-4 inline-flex min-h-[36px] items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0b3fd6] transition-colors hover:border-[#0b3fd6]/40 hover:bg-[#0b3fd6]/5 dark:border-slate-700 dark:bg-[#111629] dark:text-[#7aa2ff]"
                  >
                    <span>{step.actionLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Live Delivery Fees, Formats & Frames Overview */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Live Delivery Fees Card */}
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-[#111629]">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#0b3fd6] uppercase dark:text-[#7aa2ff]">
                <Truck className="h-3.5 w-3.5" />
                <span>Tarifs de livraison en direct</span>
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-[#0b1538] dark:text-white">
                Frais &amp; Zones de livraison
              </h2>
            </div>
            <span className="font-mono-tabular rounded-lg bg-[#0b3fd6]/10 px-2.5 py-1 text-xs font-bold text-[#0b3fd6] dark:bg-[#2457e8]/20 dark:text-[#7aa2ff]">
              Standard : {deliveryConfig.defaultFeeUsd.toFixed(2).replace('.', ',')} $
            </span>
          </div>

          {deliveryConfig.freeOverUsd > 0 && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
              <Bell className="h-4 w-4 shrink-0" />
              <span>
                Livraison offerte automatiquement dès{' '}
                <strong>
                  {deliveryConfig.freeOverUsd.toFixed(2).replace('.', ',')} $
                </strong>{' '}
                de commande d’articles.
              </span>
            </div>
          )}

          {deliveryConfig.zones.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-600 dark:bg-[#0d1222] dark:text-slate-400">
              Un tarif unique de{' '}
              <strong>
                {deliveryConfig.defaultFeeUsd.toFixed(2).replace('.', ',')} $
              </strong>{' '}
              s’applique actuellement à toutes les commandes.
            </p>
          ) : (
            <div className="space-y-2">
              {deliveryConfig.zones.map((zone) => (
                <div
                  key={zone.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-[#0d1222]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0b1538] dark:text-white">
                      {zone.name}
                    </p>
                    {zone.note && (
                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {zone.note}
                      </p>
                    )}
                  </div>
                  <span className="font-mono-tabular shrink-0 font-bold text-[#0b3fd6] dark:text-[#7aa2ff]">
                    {zone.feeUsd === 0
                      ? 'Gratuite'
                      : `${zone.feeUsd.toFixed(2).replace('.', ',')} $`}
                  </span>
                </div>
              ))}
            </div>
          )}

          {deliveryConfig.note && (
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {deliveryConfig.note}
            </p>
          )}
        </div>

        {/* Live Formats & Frames Quick Reference */}
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 lg:col-span-6 dark:border-slate-800 dark:bg-[#111629]">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-[#e82412] uppercase dark:text-[#ff7854]">
                <Ruler className="h-3.5 w-3.5" />
                <span>Grille de dimensions &amp; finitions</span>
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-[#0b1538] dark:text-white">
                Formats A1–A7, Couleurs &amp; Cadres
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onStartOrder()}
              className="text-xs font-semibold text-[#0b3fd6] hover:underline dark:text-[#7aa2ff]"
            >
              Commander →
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {pricing.dimensions.slice(0, 6).map((dim) => (
              <button
                key={dim.code}
                type="button"
                onClick={() => onStartOrder({ sizeCode: dim.code })}
                className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 text-left transition-colors hover:border-[#0b3fd6]/50 dark:border-slate-800 dark:bg-[#0d1222] dark:hover:border-[#7aa2ff]/40"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xs font-bold text-[#0b1538] dark:text-white">
                    {dim.code}
                  </span>
                  <span className="font-mono-tabular text-xs font-bold text-[#0b3fd6] dark:text-[#7aa2ff]">
                    {dim.basePriceUsd} $
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {dim.dimensionsMm}
                </p>
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-slate-50 p-3.5 text-xs dark:bg-[#0d1222]">
            <div className="flex items-center gap-2 font-semibold text-[#0b1538] dark:text-white">
              <Layers className="h-3.5 w-3.5 text-[#0b3fd6] dark:text-[#7aa2ff]" />
              <span>Options disponibles :</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-400">
              Couleurs : <strong>Normal</strong>, <strong>Noir et Blanc</strong>,{' '}
              <strong>Dessiné</strong> ou <strong>Autres</strong> · Cadres :{' '}
              {pricing.frames.map((f) => f.name).join(', ')} · Format{' '}
              <strong>Sur mesure</strong> disponible.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Embedded PortAlad Portfolio */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#e82412] uppercase dark:text-[#ff7854]">
              Notre Portfolio d’Agence
            </p>
            <h2 className="font-display text-2xl font-bold text-[#0b1538] dark:text-white">
              Sélection de nos réalisations
            </h2>
          </div>
          <p className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
            {artworks.length} œuvre{artworks.length > 1 ? 's' : ''} publiée
            {artworks.length > 1 ? 's' : ''}
          </p>
        </div>

        {artworks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#111629]">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Aucune œuvre publiée au portfolio pour le moment.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {artworks.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-[#111629]"
              >
                <div className="rounded-xl bg-slate-100 p-3 dark:bg-[#0b0f1c]">
                  <ArtworkCanvas
                    styleType={item.visualStyle}
                    imageUrl={item.customImageUrl}
                    fallbackImageUrl={item.fallbackImageUrl}
                    frameId={item.frame}
                    title={item.title}
                  />
                </div>
                <div className="mt-3 space-y-1">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {item.category} · {item.clientCity}
                  </p>
                  <h3 className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
                    {item.title}
                  </h3>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Official Contacts */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-[#111629]">
          <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
            <p className="text-xs font-semibold tracking-wider text-[#0b3fd6] uppercase dark:text-[#6696ff]">
              Contacts Officiels PortAlad
            </p>
            <h2 className="font-display text-2xl font-bold text-[#0b1538] dark:text-white">
              Nous joindre directement
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Notre service client répond à toutes vos demandes de portraits, formats
              personnalisés et suivi de livraison.
            </p>
          </div>

          {!hasAnyContact ? (
            <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-500 dark:bg-[#0d1222] dark:text-slate-400">
              Les coordonnées officielles de contact seront bientôt affichées ici.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0d1222]">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Phone className="h-3.5 w-3.5 text-[#0b3fd6] dark:text-[#7aa2ff]" />
                  <span>Numéro</span>
                </div>
                <p className="mt-2 font-mono-tabular text-sm font-bold text-[#0b1538] dark:text-white">
                  {contacts.numero || 'Non renseigné'}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0d1222]">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Mail className="h-3.5 w-3.5 text-[#e82412] dark:text-[#ff7854]" />
                  <span>E-mail</span>
                </div>
                {contacts.email ? (
                  <a
                    href={`mailto:${contacts.email}`}
                    className="mt-2 block truncate text-sm font-bold text-[#0b1538] hover:text-[#0b3fd6] dark:text-white dark:hover:text-[#7aa2ff]"
                  >
                    {contacts.email}
                  </a>
                ) : (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Non renseigné
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0d1222]">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Globe className="h-3.5 w-3.5 text-[#0b3fd6] dark:text-[#7aa2ff]" />
                  <span>Site internet</span>
                </div>
                {contacts.siteInternet ? (
                  <a
                    href={contacts.siteInternet}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex max-w-full items-center gap-1 truncate text-sm font-bold text-[#0b3fd6] hover:underline dark:text-[#7aa2ff]"
                  >
                    <span className="truncate">{contacts.siteInternet}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Non renseigné
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0d1222]">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <MessageSquare className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Groupe {contacts.groupePlateforme}</span>
                </div>
                {contacts.groupeLien ? (
                  <a
                    href={contacts.groupeLien}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    <span>Rejoindre la communauté</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Non renseigné
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-slate-50 p-4 dark:bg-[#0d1222]">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <Radio className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Chaîne WhatsApp</span>
                </div>
                {contacts.chaineWhatsapp ? (
                  <a
                    href={contacts.chaineWhatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 hover:underline dark:text-emerald-400"
                  >
                    <span>Suivre la chaîne WhatsApp</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Non renseignée
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
