import React, { useEffect, useState } from 'react';
import { ArtworkVisualStyle, ColorStyle, FrameTypeId } from '../types/portalad';

interface ArtworkCanvasProps {
  styleType?: ArtworkVisualStyle;
  imageUrl?: string | null;
  fallbackImageUrl?: string | null;
  frameId: FrameTypeId;
  colorStyle?: ColorStyle | string;
  title?: string;
  aspectClass?: string;
  showFrameLabel?: boolean;
}

const FRAME_STYLES: Record<
  FrameTypeId,
  {
    outerClass: string;
    innerMatClass: string;
    label: string;
  }
> = {
  [FrameTypeId.BOIS_NOBLE]: {
    outerClass:
      'p-3 sm:p-3.5 bg-gradient-to-br from-[#6b4423] via-[#4a2e16] to-[#36200d] shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_12px_28px_-10px_rgba(0,0,0,0.45)] rounded-[3px]',
    innerMatClass: 'p-1.5 bg-[#f7f4ee] shadow-inner',
    label: 'Bois Noble',
  },
  [FrameTypeId.ALU_NOIR]: {
    outerClass:
      'p-2.5 bg-gradient-to-b from-[#23262f] to-[#0f1116] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_12px_26px_-10px_rgba(0,0,0,0.5)] rounded-[2px]',
    innerMatClass: 'p-1 bg-[#141720]',
    label: 'Alu Noir Mat',
  },
  [FrameTypeId.DORE_ROYAL]: {
    outerClass:
      'p-3 sm:p-4 bg-gradient-to-br from-[#f3d479] via-[#c7952d] to-[#875f14] shadow-[inset_0_1px_2px_rgba(255,250,220,0.65),0_14px_30px_-10px_rgba(120,80,10,0.45)] rounded-[3px]',
    innerMatClass: 'p-2 bg-[#fcfaf5] shadow-inner',
    label: 'Doré Royal',
  },
  [FrameTypeId.PASSE_PARTOUT]: {
    outerClass:
      'p-2.5 bg-[#1b2030] shadow-[0_10px_24px_-10px_rgba(0,0,0,0.4)] rounded-[2px]',
    innerMatClass:
      'p-4 sm:p-5 bg-[#fafaf7] shadow-[inset_0_2px_6px_rgba(0,0,0,0.12)]',
    label: 'Passe-Partout Sous Verre',
  },
  [FrameTypeId.TOILE_TENDUE]: {
    outerClass:
      'p-0 bg-transparent shadow-[6px_10px_24px_-8px_rgba(0,0,0,0.42)] rounded-[2px]',
    innerMatClass: 'p-0',
    label: 'Toile Tendue 38 mm',
  },
  [FrameTypeId.CAISSE_AMERICAINE]: {
    outerClass:
      'p-2.5 bg-[#16181f] shadow-[0_16px_32px_-12px_rgba(0,0,0,0.55)] rounded-[2px]',
    innerMatClass: 'p-2 bg-[#07080c]',
    label: 'Caisse Américaine',
  },
};

function ArtisticSvg({
  styleType,
  title,
}: {
  styleType: ArtworkVisualStyle;
  title?: string;
}) {
  switch (styleType) {
    case 'royal-cobalt':
      return (
        <svg
          viewBox="0 0 400 520"
          className="h-full w-full block"
          role="img"
          aria-label={title || 'Portrait artistique Royal Cobalt'}
        >
          <defs>
            <linearGradient id="rc-bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#081b5c" />
              <stop offset="55%" stopColor="#0b3fd6" />
              <stop offset="100%" stopColor="#1e1142" />
            </linearGradient>
            <linearGradient id="rc-flame" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#0b3fd6" />
              <stop offset="45%" stopColor="#e82412" />
              <stop offset="100%" stopColor="#ffa726" />
            </linearGradient>
          </defs>
          <rect width="400" height="520" fill="url(#rc-bg)" />
          <circle cx="290" cy="115" r="76" fill="#f97316" opacity="0.22" />
          <circle cx="290" cy="115" r="48" fill="#ffa726" opacity="0.32" />
          <path
            d="M40 520 C70 390, 125 360, 175 340 C150 295, 138 250, 145 198 C153 138, 198 102, 245 112 C286 121, 305 162, 294 212 C288 240, 270 264, 250 278 C252 308, 268 338, 345 375 L370 520 Z"
            fill="#091336"
          />
          <path
            d="M168 205 C172 150, 212 126, 248 135 C276 142, 286 174, 276 212 C268 242, 244 268, 218 268 C184 268, 165 242, 168 205 Z"
            fill="url(#rc-flame)"
            opacity="0.92"
          />
          <path
            d="M210 155 C245 115, 295 85, 338 72 C310 112, 288 158, 255 186 Z"
            fill="#ffa726"
            opacity="0.88"
          />
          <path
            d="M72 470 Q190 400 330 460"
            fill="none"
            stroke="#f97316"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.7"
          />
          <polygon
            points="318,58 324,74 341,74 327,84 332,100 318,90 304,100 309,84 295,74 312,74"
            fill="#ffb300"
          />
        </svg>
      );

    case 'atelier-flamme':
      return (
        <svg
          viewBox="0 0 400 520"
          className="h-full w-full block"
          role="img"
          aria-label={title || 'Portrait atelier flamme'}
        >
          <defs>
            <linearGradient id="af-bg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f5f1ea" />
              <stop offset="100%" stopColor="#e5dfd3" />
            </linearGradient>
            <linearGradient id="af-brush" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0b3fd6" />
              <stop offset="55%" stopColor="#d92218" />
              <stop offset="100%" stopColor="#ff9800" />
            </linearGradient>
          </defs>
          <rect width="400" height="520" fill="url(#af-bg)" />
          <rect x="28" y="28" width="344" height="464" fill="none" stroke="#18203a" strokeWidth="2" opacity="0.22" />
          <path
            d="M95 450 C110 355, 145 330, 185 316 C164 275, 160 225, 175 184 C194 134, 248 122, 276 155 C296 179, 294 226, 266 260 C282 292, 305 335, 326 450"
            fill="none"
            stroke="url(#af-brush)"
            strokeWidth="18"
            strokeLinecap="round"
          />
          <path
            d="M210 285 C235 230, 285 180, 345 125"
            fill="none"
            stroke="#e82412"
            strokeWidth="12"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M225 295 C265 245, 305 215, 352 175"
            fill="none"
            stroke="#ffa726"
            strokeWidth="7"
            strokeLinecap="round"
            opacity="0.9"
          />
          <circle cx="195" cy="198" r="7" fill="#0b3fd6" />
        </svg>
      );

    case 'fusain-classique':
      return (
        <svg
          viewBox="0 0 400 520"
          className="h-full w-full block"
          role="img"
          aria-label={title || 'Portrait au fusain classique'}
        >
          <rect width="400" height="520" fill="#ebe7df" />
          <circle cx="205" cy="210" r="125" fill="#dcd6ca" />
          <path
            d="M70 520 C88 395, 138 355, 180 342 L176 286 C148 265, 138 220, 145 178 C154 128, 196 98, 240 108 C280 118, 296 156, 288 205 C282 240, 262 270, 242 284 L244 342 C288 356, 330 398, 344 520 Z"
            fill="#1f232e"
          />
          <path
            d="M168 186 C188 164, 242 162, 266 190"
            fill="none"
            stroke="#ebe7df"
            strokeWidth="4"
            opacity="0.65"
          />
          <path
            d="M150 160 C175 110, 255 110, 278 164"
            fill="none"
            stroke="#c7952d"
            strokeWidth="3"
          />
          <line x1="55" y1="455" x2="345" y2="455" stroke="#1f232e" strokeWidth="1.5" opacity="0.35" />
        </svg>
      );

    case 'affiche-bauhaus':
      return (
        <svg
          viewBox="0 0 400 520"
          className="h-full w-full block"
          role="img"
          aria-label={title || 'Affiche design géométrique'}
        >
          <rect width="400" height="520" fill="#f7f7fb" />
          <rect x="38" y="42" width="160" height="240" fill="#0b3fd6" />
          <circle cx="255" cy="180" r="105" fill="#e82412" />
          <path d="M38 320 L362 320 L362 478 L198 478 Z" fill="#0f172a" />
          <circle cx="198" cy="320" r="64" fill="#f97316" />
          <line x1="38" y1="298" x2="362" y2="298" stroke="#0f172a" strokeWidth="6" />
          <rect x="64" y="74" width="36" height="176" fill="#ffffff" opacity="0.88" />
        </svg>
      );

    case 'horizon-dore':
      return (
        <svg
          viewBox="0 0 400 520"
          className="h-full w-full block"
          role="img"
          aria-label={title || 'Diptyque portrait chaleureux'}
        >
          <defs>
            <linearGradient id="hd-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#122159" />
              <stop offset="60%" stopColor="#c93b1a" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>
          <rect width="400" height="520" fill="url(#hd-sky)" />
          <circle cx="200" cy="230" r="95" fill="#fde68a" opacity="0.28" />
          <path
            d="M55 520 C75 410, 120 380, 165 370 C150 320, 152 250, 185 225 C215 202, 250 220, 260 265 C268 302, 256 340, 240 368 C290 380, 326 415, 348 520 Z"
            fill="#141829"
          />
          <circle cx="132" cy="290" r="42" fill="#141829" />
          <path d="M90 520 C95 430, 125 360, 155 340 L175 520 Z" fill="#1e243d" />
        </svg>
      );

    case 'musee-abstrait':
    default:
      return (
        <svg
          viewBox="0 0 400 520"
          className="h-full w-full block"
          role="img"
          aria-label={title || 'Œuvre abstraite contemporaine'}
        >
          <rect width="400" height="520" fill="#0d1224" />
          <path d="M0 360 Q140 240 280 340 T400 280 L400 520 L0 520 Z" fill="#0b3fd6" opacity="0.85" />
          <path d="M0 190 Q160 80 320 200 T400 130" fill="none" stroke="#e82412" strokeWidth="26" strokeLinecap="round" />
          <circle cx="285" cy="145" r="54" fill="#f97316" />
          <circle cx="130" cy="310" r="78" fill="#ffffff" opacity="0.1" />
        </svg>
      );
  }
}

function getColorFilterClass(colorStyle?: ColorStyle | string): string {
  if (colorStyle === ColorStyle.NOIR_ET_BLANC) {
    return 'grayscale contrast-110';
  }
  if (colorStyle === ColorStyle.DESSINE) {
    return 'grayscale-[85%] contrast-[1.38] brightness-105 saturate-50';
  }
  if (colorStyle === ColorStyle.AUTRES) {
    return 'saturate-115 contrast-105';
  }
  return '';
}

export const ArtworkCanvas: React.FC<ArtworkCanvasProps> = ({
  styleType = 'royal-cobalt',
  imageUrl,
  fallbackImageUrl,
  frameId,
  colorStyle,
  title,
  aspectClass = 'aspect-[3/4]',
  showFrameLabel = false,
}) => {
  const frameStyle = FRAME_STYLES[frameId] ?? FRAME_STYLES[FrameTypeId.BOIS_NOBLE];
  const colorFilterClass = getColorFilterClass(colorStyle);
  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);

  useEffect(() => {
    setPrimaryFailed(false);
    setFallbackFailed(false);
  }, [imageUrl, fallbackImageUrl]);

  const activeSrc =
    !primaryFailed && imageUrl
      ? imageUrl
      : !fallbackFailed && fallbackImageUrl
      ? fallbackImageUrl
      : null;

  const handleImgError = () => {
    if (!primaryFailed && imageUrl) {
      setPrimaryFailed(true);
    } else {
      setFallbackFailed(true);
    }
  };

  return (
    <div className="relative w-full">
      <div className={`w-full transition-all duration-200 ${frameStyle.outerClass}`}>
        <div className={`w-full transition-all duration-200 ${frameStyle.innerMatClass}`}>
          <div
            className={`relative w-full overflow-hidden bg-slate-900 ${aspectClass}`}
          >
            {activeSrc ? (
              <img
                src={activeSrc}
                alt={title || 'Aperçu du portrait PortAlad'}
                referrerPolicy="no-referrer"
                onError={handleImgError}
                className={`h-full w-full object-cover block transition-all duration-200 ${colorFilterClass}`}
              />
            ) : (
              <div className={`h-full w-full transition-all duration-200 ${colorFilterClass}`}>
                <ArtisticSvg styleType={styleType} title={title} />
              </div>
            )}

            {frameId === FrameTypeId.PASSE_PARTOUT && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-white/20"
              />
            )}
          </div>
        </div>
      </div>

      {showFrameLabel && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <span>Finition : {frameStyle.label}</span>
          {colorStyle && <span>Couleur : {colorStyle}</span>}
        </div>
      )}
    </div>
  );
};
