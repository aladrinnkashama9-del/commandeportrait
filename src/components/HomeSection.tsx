import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Expand,
  Film,
  Layers,
  Pause,
  Play,
  Quote,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DEFAULT_VITRINE_PORTRAITS,
  PORTALAD_LOGO_PATH,
} from '../data/catalog';
import {
  ArtworkCategory,
  FrameTypeId,
  GalleryArtwork,
  VitrinePortrait,
} from '../types/portalad';
import { ArtworkCanvas } from './ArtworkCanvas';

interface HomeSectionProps {
  artworks: GalleryArtwork[];
  vitrinePortraits?: VitrinePortrait[];
  onStartOrder: (preset?: { frameId?: FrameTypeId }) => void;
  onGoToAbout: () => void;
}

const CATEGORIES: ArtworkCategory[] = [
  ArtworkCategory.TOUS,
  ArtworkCategory.PORTRAITS,
  ArtworkCategory.AFFICHES,
  ArtworkCategory.ENCADREMENTS,
  ArtworkCategory.FUSAIN,
];

function extractVitrineYouTubeId(rawUrl: string): string | null {
  const match =
    /(?:youtube\.com\/shorts\/|youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/i.exec(
      rawUrl.trim()
    );
  return match ? match[1] : null;
}

export const HomeSection: React.FC<HomeSectionProps> = ({
  artworks,
  vitrinePortraits,
  onStartOrder,
  onGoToAbout,
}) => {
  const displayVitrine =
    vitrinePortraits && vitrinePortraits.length > 0
      ? vitrinePortraits
      : DEFAULT_VITRINE_PORTRAITS;

  const [selectedCategory, setSelectedCategory] = useState<ArtworkCategory>(
    ArtworkCategory.TOUS
  );
  const [lightboxArtwork, setLightboxArtwork] = useState<GalleryArtwork | null>(null);
  const [activeVitrineIdx, setActiveVitrineIdx] = useState<number>(0);
  const [isVitrinePaused, setIsVitrinePaused] = useState<boolean>(false);
  const [isVideoMuted, setIsVideoMuted] = useState<boolean>(true);
  const [isVideoPlaying, setIsVideoPlaying] = useState<boolean>(true);
  const [failedVitrineIds, setFailedVitrineIds] = useState<
    Record<string, boolean>
  >({});
  const vitrineVideoRef = useRef<HTMLVideoElement | null>(null);

  const safeVitrineIdx =
    activeVitrineIdx < displayVitrine.length ? activeVitrineIdx : 0;
  const activePortrait = displayVitrine[safeVitrineIdx];
  const isActivePortraitVideo = activePortrait?.mediaType === 'video';
  const activeYouTubeId = isActivePortraitVideo
    ? extractVitrineYouTubeId(activePortrait.src)
    : null;

  useEffect(() => {
    setIsVideoPlaying(true);
  }, [activePortrait?.id]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxArtwork(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (isVitrinePaused || displayVitrine.length <= 1 || isActivePortraitVideo) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveVitrineIdx((prev) => (prev + 1) % displayVitrine.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isVitrinePaused, displayVitrine.length, isActivePortraitVideo]);

  const uniqueArtworks = artworks.filter(
    (item, index, arr) => arr.findIndex((other) => other.id === item.id) === index
  );

  const filteredArtworks =
    selectedCategory === ArtworkCategory.TOUS
      ? uniqueArtworks
      : uniqueArtworks.filter((item) => item.category === selectedCategory);

  const clientTestimonials = uniqueArtworks.filter(
    (item) => Boolean(item.testimonialQuote && item.testimonialQuote.trim())
  );

  return (
    <div className="space-y-16 pb-12">
      {/* 1. Split-Screen Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:pt-12">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left column: Typographic hierarchy & primary action */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-10 lg:col-span-7 dark:border-slate-800 dark:bg-[#111629]">
            <div className="space-y-6">
              <p className="text-xs font-semibold tracking-wider text-[#0b3fd6] uppercase dark:text-[#6696ff]">
                Atelier PortAlad · Plateforme de Portrait &amp; Design
              </p>

              <h1
                className="font-display text-3xl font-bold tracking-tight text-[#0b1538] sm:text-5xl lg:leading-[1.1] dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                L’art du portrait sur mesure, reconnu par nos clients déjà servis.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Découvrez nos créations dans la vitrine de l’atelier et lisez les
                témoignages authentiques de nos clients déjà servis.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onStartOrder()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0b3fd6] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-[#0832ad] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b3fd6] dark:bg-[#2457e8] dark:hover:bg-[#3b6bf5]"
                >
                  <span>Commander votre portrait</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <a
                  href="#clients-servis"
                  className="inline-flex min-h-[44px] items-center px-3 py-2 text-sm font-semibold text-[#0b1538] underline decoration-slate-300 underline-offset-4 transition-colors hover:decoration-[#e82412] dark:text-slate-200 dark:decoration-slate-700"
                >
                  Galerie des clients servis
                </a>
              </div>
            </div>

            <div className="mt-8 border-t border-slate-200/80 pt-6 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <img
                    src={PORTALAD_LOGO_PATH}
                    alt="Emblème officiel PortAlad"
                    referrerPolicy="no-referrer"
                    className="h-12 w-auto rounded-lg bg-white p-1 ring-1 ring-slate-200 dark:ring-slate-700"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#0b1538] dark:text-white">
                      Charte &amp; Signature PortAlad
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Réalisations authentiques publiées par notre atelier
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onGoToAbout}
                  className="text-xs font-semibold text-[#e82412] hover:underline dark:text-[#ff7854]"
                >
                  En savoir plus →
                </button>
              </div>
            </div>
          </div>

          {/* Right column: Vitrine Atelier showcase featuring real framed portraits */}
          <div
            className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-[#111629]"
            onMouseEnter={() => setIsVitrinePaused(true)}
            onMouseLeave={() => setIsVitrinePaused(false)}
          >
            <div className="relative aspect-[4/5] w-full overflow-hidden bg-slate-100 lg:aspect-auto lg:min-h-[360px] lg:flex-1 dark:bg-[#0b0f1d]">
              {!failedVitrineIds[activePortrait.id] ? (
                isActivePortraitVideo ? (
                  activeYouTubeId ? (
                    <iframe
                      key={activePortrait.id}
                      src={`https://www.youtube.com/embed/${activeYouTubeId}?autoplay=1&mute=${
                        isVideoMuted ? 1 : 0
                      }&loop=1&playlist=${activeYouTubeId}&playsinline=1&rel=0`}
                      title={activePortrait.title}
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                      className="h-full w-full border-0 lg:absolute lg:inset-0"
                    />
                  ) : (
                    <video
                      ref={vitrineVideoRef}
                      key={activePortrait.id}
                      src={activePortrait.src}
                      poster={activePortrait.posterUrl}
                      autoPlay
                      loop
                      muted={isVideoMuted}
                      playsInline
                      preload="metadata"
                      onPlay={() => setIsVideoPlaying(true)}
                      onPause={() => setIsVideoPlaying(false)}
                      onError={() =>
                        setFailedVitrineIds((prev) => ({
                          ...prev,
                          [activePortrait.id]: true,
                        }))
                      }
                      className="h-full w-full bg-black object-cover lg:absolute lg:inset-0"
                    />
                  )
                ) : (
                  <img
                    key={activePortrait.id}
                    src={activePortrait.src}
                    alt={activePortrait.alt || activePortrait.title}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedVitrineIds((prev) => ({
                        ...prev,
                        [activePortrait.id]: true,
                      }))
                    }
                    className="h-full w-full object-cover object-[50%_35%] transition-opacity duration-300 lg:absolute lg:inset-0"
                  />
                )
              ) : (
                <div className="flex h-full min-h-[320px] items-center justify-center p-6 pb-24">
                  <div className="w-full max-w-[220px]">
                    <ArtworkCanvas
                      styleType="royal-cobalt"
                      frameId={FrameTypeId.BOIS_NOBLE}
                      title="Vitrine Atelier PortAlad"
                      aspectClass="aspect-[3/4]"
                    />
                  </div>
                </div>
              )}

              {isActivePortraitVideo && !failedVitrineIds[activePortrait.id] && (
                <>
                  <div className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#e82412] px-2.5 py-1 text-[10px] font-bold tracking-wider text-white uppercase shadow-md">
                    <Film className="h-3 w-3" />
                    <span>Short Promo</span>
                  </div>

                  <div className="absolute top-3 right-3 flex items-center gap-1.5">
                    {!activeYouTubeId && (
                      <button
                        type="button"
                        aria-label={
                          isVideoPlaying
                            ? 'Mettre le Short en pause'
                            : 'Lire le Short vidéo'
                        }
                        onClick={() => {
                          const vid = vitrineVideoRef.current;
                          if (!vid) return;
                          if (vid.paused) {
                            void vid.play();
                          } else {
                            vid.pause();
                          }
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/80"
                      >
                        {isVideoPlaying ? (
                          <Pause className="h-4 w-4" />
                        ) : (
                          <Play className="ml-0.5 h-4 w-4 fill-current" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      aria-label={
                        isVideoMuted ? 'Activer le son' : 'Couper le son'
                      }
                      onClick={() => setIsVideoMuted((prev) => !prev)}
                      className="flex h-9 items-center gap-1 rounded-full bg-black/55 px-2.5 text-[11px] font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/80"
                    >
                      {isVideoMuted ? (
                        <>
                          <VolumeX className="h-3.5 w-3.5" />
                          <span>Son</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>Actif</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}

              {displayVitrine.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Média précédent de la vitrine"
                    onClick={() => {
                      setIsVitrinePaused(true);
                      setActiveVitrineIdx(
                        (safeVitrineIdx - 1 + displayVitrine.length) %
                          displayVitrine.length
                      );
                    }}
                    className="absolute left-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Média suivant de la vitrine"
                    onClick={() => {
                      setIsVitrinePaused(true);
                      setActiveVitrineIdx(
                        (safeVitrineIdx + 1) % displayVitrine.length
                      );
                    }}
                    className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}

              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5 pt-16 text-white">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-base font-bold">
                    Vitrine Atelier PortAlad
                  </p>
                  <span className="font-mono-tabular rounded bg-white/15 px-2 py-0.5 text-[11px] font-medium text-white/90">
                    {safeVitrineIdx + 1} / {displayVitrine.length}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  {activePortrait.title} · {activePortrait.subtitle}
                </p>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Sélectionner un média de la vitrine"
              className={
                displayVitrine.length <= 5
                  ? 'grid grid-cols-5 gap-1.5 border-t border-slate-200/80 bg-white p-2.5 sm:gap-2 sm:p-3 dark:border-slate-800 dark:bg-[#111629]'
                  : 'flex gap-2 overflow-x-auto border-t border-slate-200/80 bg-white p-2.5 sm:p-3 dark:border-slate-800 dark:bg-[#111629]'
              }
            >
              {displayVitrine.map((item, idx) => {
                const isActive = idx === safeVitrineIdx;
                const isItemVideo = item.mediaType === 'video';
                const itemYtId = isItemVideo
                  ? extractVitrineYouTubeId(item.src)
                  : null;
                const thumbImg = isItemVideo
                  ? item.posterUrl ||
                    (itemYtId
                      ? `https://i.ytimg.com/vi/${itemYtId}/hqdefault.jpg`
                      : '')
                  : item.src;

                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={item.title}
                    onClick={() => {
                      setActiveVitrineIdx(idx);
                      setIsVitrinePaused(true);
                    }}
                    className={`group relative aspect-[4/3] overflow-hidden rounded-lg bg-slate-900 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b3fd6] dark:bg-[#0b0f1d] ${
                      displayVitrine.length > 5 ? 'w-16 shrink-0' : ''
                    } ${
                      isActive
                        ? 'ring-2 ring-[#0b3fd6] dark:ring-[#6696ff]'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    {!failedVitrineIds[item.id] ? (
                      thumbImg ? (
                        <img
                          src={thumbImg}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedVitrineIds((prev) => ({
                              ...prev,
                              [item.id]: true,
                            }))
                          }
                          className="h-full w-full object-cover object-[50%_30%]"
                        />
                      ) : isItemVideo ? (
                        <video
                          src={item.src}
                          muted
                          playsInline
                          preload="metadata"
                          className="h-full w-full object-cover"
                        />
                      ) : null
                    ) : (
                      <span className="flex h-full w-full items-center justify-center px-1 text-[10px] font-medium text-slate-300">
                        {item.title}
                      </span>
                    )}

                    {isItemVideo && !failedVitrineIds[item.id] && (
                      <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/30">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#0b1538] shadow-sm">
                          <Play className="ml-0.5 h-3 w-3 fill-current" />
                        </span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Scale & Uniform Quality Standard Banner */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-[#0b1538] text-white dark:border-slate-800 dark:bg-[#121933]">
          <div className="h-1.5 w-full portalad-accent-bar" />
          <div className="grid grid-cols-1 gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-7">
              <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
                Grandeur &amp; Standard Professionnel
              </p>
              <h2
                className="font-display text-2xl font-bold tracking-tight sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                Un travail de grandeur, calibré sur une tenue uniforme et irréprochable.
              </h2>
              <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
                Pour configurer vos dimensions, choisir votre type de cadre et obtenir le
                tarif exact de votre portrait, rendez-vous sur l’onglet dédié « Commander ».
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:col-span-5">
              <div className="flex items-start gap-3 rounded-xl bg-white/5 p-3.5 ring-1 ring-white/10">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                <div>
                  <p className="text-sm font-semibold">Rendu Haute Définition Vérifié</p>
                  <p className="text-xs text-slate-300">
                    Contrôle systématique de la netteté et des couleurs avant remise au client.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-white/5 p-3.5 ring-1 ring-white/10">
                <Layers className="mt-0.5 h-5 w-5 shrink-0 text-[#6696ff]" />
                <div>
                  <p className="text-sm font-semibold">Finitions &amp; Encadrements Soignés</p>
                  <p className="text-xs text-slate-300">
                    Assemblage artisanal uniforme pour un rendu digne d’une galerie.
                  </p>
                </div>
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onStartOrder()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#e82412] to-[#f97316] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
                >
                  <span>Accéder à l’onglet Commander</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Vitrine: Gallery of Posted Portraits (each shown once, without testimonials) */}
      <section id="clients-servis" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 border-b border-slate-200 pb-6 md:flex-row md:items-end md:justify-between dark:border-slate-800">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-wider text-[#e82412] uppercase dark:text-[#ff7854]">
              Vitrine de l’Atelier
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0b1538] sm:text-3xl dark:text-white">
              Réalisations publiées
            </h2>
            <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
              Découvrez les portraits et cadres réalisés par notre atelier.
            </p>
          </div>

          {uniqueArtworks.length > 0 && (
            <div
              role="tablist"
              aria-label="Filtrer les portraits de clients déjà servis"
              className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#141a30]"
            >
              {CATEGORIES.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(category)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-white text-[#0b1538] shadow-sm dark:bg-[#2457e8] dark:text-white'
                        : 'text-slate-600 hover:text-[#0b1538] dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {filteredArtworks.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-800 dark:bg-[#111629]">
            <p className="font-display text-base font-semibold text-[#0b1538] dark:text-white">
              Aucune réalisation publiée pour le moment
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Les œuvres et portraits publiés par l’atelier apparaîtront ici en mosaïque.
            </p>
            <button
              type="button"
              onClick={() => onStartOrder()}
              className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0b3fd6] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0832ad]"
            >
              <span>Passer une commande</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div
            className={`mt-8 ${
              filteredArtworks.length === 1
                ? 'mx-auto max-w-sm'
                : filteredArtworks.length === 2
                ? 'mx-auto grid max-w-4xl grid-cols-2 gap-3 sm:gap-5'
                : 'columns-2 gap-3 sm:gap-5 lg:columns-3'
            }`}
          >
            {filteredArtworks.map((artwork, index) => {
              const mosaicAspects = [
                'aspect-[3/4]',
                'aspect-square',
                'aspect-[4/3]',
                'aspect-[4/5]',
                'aspect-[5/4]',
                'aspect-[3/4]',
              ];
              const tileAspect =
                filteredArtworks.length <= 2
                  ? 'aspect-[3/4]'
                  : mosaicAspects[index % mosaicAspects.length];

              return (
                <article
                  key={artwork.id}
                  className={`group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-4 dark:border-slate-800 dark:bg-[#111629] ${
                    filteredArtworks.length >= 3
                      ? 'mb-3 break-inside-avoid sm:mb-5'
                      : ''
                  }`}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => setLightboxArtwork(artwork)}
                      className="relative block w-full overflow-hidden rounded-xl bg-slate-100 p-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b3fd6] sm:p-3 dark:bg-[#0b0f1d]"
                      aria-label={`Agrandir le portrait ${artwork.title}`}
                    >
                      <ArtworkCanvas
                        styleType={artwork.visualStyle}
                        imageUrl={artwork.customImageUrl}
                        fallbackImageUrl={artwork.fallbackImageUrl}
                        frameId={artwork.frame}
                        title={artwork.title}
                        aspectClass={tileAspect}
                      />
                      <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 transition-colors group-hover:text-[#0b3fd6] sm:mt-2.5 sm:text-xs dark:text-slate-400 dark:group-hover:text-[#7aa2ff]">
                        <Expand className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                        <span>Agrandir</span>
                      </span>
                    </button>

                    <div className="mt-2.5 space-y-1 px-0.5 sm:mt-3.5 sm:space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">
                        <span className="truncate">{artwork.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{artwork.clientCity}</span>
                      </div>

                      <h3 className="font-display text-sm font-semibold leading-snug text-[#0b1538] sm:text-base dark:text-white">
                        {artwork.title}
                      </h3>

                      {artwork.description && (
                        <p className="line-clamp-2 text-[11px] leading-relaxed text-slate-600 sm:text-xs dark:text-slate-400">
                          {artwork.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 px-0.5 pt-2.5 sm:mt-4 sm:pt-3 dark:border-slate-800/80">
                    <span className="truncate text-[11px] font-medium text-slate-500 sm:text-xs dark:text-slate-400">
                      {artwork.clientName || artwork.dateLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onStartOrder({ frameId: artwork.frame })}
                      className="text-[11px] font-semibold text-[#0b3fd6] hover:underline whitespace-nowrap shrink-0 sm:text-xs dark:text-[#6696ff]"
                    >
                      Commander →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Client Testimonials Section (Text-only testimonials, zero photos) */}
      <section id="temoignages-clients" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-2 border-b border-slate-200 pb-6 dark:border-slate-800">
          <p className="text-xs font-semibold tracking-wider text-[#0b3fd6] uppercase dark:text-[#6696ff]">
            Témoignages Clients
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0b1538] sm:text-3xl dark:text-white">
            Avis de nos clients servis
          </h2>
          <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Retours authentiques laissés par nos clients après livraison de leur commande.
          </p>
        </div>

        {clientTestimonials.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#111629]">
            <p className="font-display text-base font-semibold text-[#0b1538] dark:text-white">
              Aucun témoignage publié pour le moment
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Les témoignages de nos clients s’afficheront ici dès leur publication.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {clientTestimonials.map((item) => (
              <blockquote
                key={`quote-${item.id}`}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 dark:border-slate-800 dark:bg-[#111629]"
              >
                <div className="space-y-3">
                  <Quote className="h-5 w-5 text-[#e82412] dark:text-[#ff7854]" />
                  <p className="text-sm italic leading-relaxed text-slate-700 dark:text-slate-200">
                    « {item.testimonialQuote} »
                  </p>
                </div>

                <footer className="mt-5 border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                  <p className="font-semibold text-[#0b1538] dark:text-white">
                    {item.clientName || 'Client PortAlad'}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    {item.clientCity} · {item.dateLabel}
                  </p>
                </footer>
              </blockquote>
            ))}
          </div>
        )}
      </section>

      {/* Fullscreen Lightbox Modal */}
      {lightboxArtwork && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lightbox-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setLightboxArtwork(null)}
        >
          <div
            className="relative grid max-h-[90vh] w-full max-w-4xl grid-cols-1 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl md:grid-cols-12 md:gap-8 dark:bg-[#111629]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxArtwork(null)}
              aria-label="Fermer l’aperçu"
              className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-[#1a213b] dark:text-slate-200"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center justify-center rounded-xl bg-slate-100 p-6 md:col-span-6 dark:bg-[#090c16]">
              <div className="w-full max-w-[300px]">
                <ArtworkCanvas
                  styleType={lightboxArtwork.visualStyle}
                  imageUrl={lightboxArtwork.customImageUrl}
                  fallbackImageUrl={lightboxArtwork.fallbackImageUrl}
                  frameId={lightboxArtwork.frame}
                  title={lightboxArtwork.title}
                  aspectClass="aspect-[3/4]"
                />
              </div>
            </div>

            <div className="mt-6 flex flex-col justify-between md:col-span-6 md:mt-0 md:pt-4">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{lightboxArtwork.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lightboxArtwork.dateLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lightboxArtwork.clientCity}</span>
                </div>

                <h3
                  id="lightbox-title"
                  className="font-display text-2xl font-bold text-[#0b1538] dark:text-white"
                >
                  {lightboxArtwork.title}
                </h3>

                {lightboxArtwork.clientName && (
                  <p className="text-xs font-medium text-[#0b3fd6] dark:text-[#7aa2ff]">
                    Réalisation livrée à : {lightboxArtwork.clientName}
                  </p>
                )}

                {lightboxArtwork.description && (
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {lightboxArtwork.description}
                  </p>
                )}
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const art = lightboxArtwork;
                    setLightboxArtwork(null);
                    onStartOrder({ frameId: art.frame });
                  }}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#0b3fd6] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0832ad]"
                >
                  <span>Commander un portrait similaire</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
