import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'drawer' | 'footer';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    install,
    markAsInstalled,
  } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
      return;
    }
    setShowGuideModal(true);
  };

  const buttonNode = (() => {
    if (variant === 'drawer') {
      return (
        <button
          type="button"
          onClick={handleClick}
          className="mt-1 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#0b3fd6]/30 bg-[#0b3fd6]/5 px-3 py-2 text-sm font-semibold text-[#0b3fd6] transition-colors hover:bg-[#0b3fd6]/10 dark:border-[#6696ff]/40 dark:bg-[#2457e8]/15 dark:text-[#7aa2ff]"
        >
          <Download className="h-4 w-4" />
          <span>Installer l’application</span>
        </button>
      );
    }

    if (variant === 'footer') {
      return (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-[#0b3fd6] transition-colors hover:bg-[#0b3fd6]/10 dark:border-slate-700 dark:bg-[#111629] dark:text-[#7aa2ff]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Installer l’app (Android / iPhone / PC)</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={handleClick}
        title="Installer PortAlad sur Android, iPhone ou PC"
        aria-label="Installer l’application PortAlad"
        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#0b3fd6]/30 bg-[#0b3fd6]/5 px-2.5 text-xs font-semibold text-[#0b3fd6] transition-colors hover:bg-[#0b3fd6]/10 whitespace-nowrap shrink-0 dark:border-[#6696ff]/40 dark:bg-[#2457e8]/15 dark:text-[#7aa2ff] dark:hover:bg-[#2457e8]/25"
      >
        <Download className="h-4 w-4" />
        <span className="hidden lg:inline">Installer l’app</span>
      </button>
    );
  })();

  const modalNode =
    showGuideModal && typeof document !== 'undefined'
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Installer l’application PortAlad"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm print:hidden"
            onClick={() => setShowGuideModal(false)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-[#111629]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-[#0b3fd6] uppercase dark:text-[#7aa2ff]">
                    Application PortAlad
                  </p>
                  <h2 className="mt-1 font-display text-lg font-bold text-[#0b1538] dark:text-white">
                    Installer sur votre appareil
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  aria-label="Fermer"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {isIOS ? (
                <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 dark:bg-[#0d1222]">
                    <Share className="mt-0.5 h-4 w-4 shrink-0 text-[#0b3fd6] dark:text-[#7aa2ff]" />
                    <p>
                      <strong>1.</strong> Dans Safari, touchez le bouton{' '}
                      <strong>Partager</strong> (carré avec flèche vers le
                      haut).
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 dark:bg-[#0d1222]">
                    <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#0b3fd6] dark:text-[#7aa2ff]" />
                    <p>
                      <strong>2.</strong> Faites défiler et touchez{' '}
                      <strong>Sur l’écran d’accueil</strong>, puis{' '}
                      <strong>Ajouter</strong>.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {isAndroid ? (
                    <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 dark:bg-[#0d1222]">
                      <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#0b3fd6] dark:text-[#7aa2ff]" />
                      <p>
                        <strong>Android (Chrome / Edge) :</strong> ouvrez le
                        menu <strong>⋮</strong> en haut à droite puis touchez{' '}
                        <strong>Installer l’application</strong> ou{' '}
                        <strong>Ajouter à l’écran d’accueil</strong>.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 dark:bg-[#0d1222]">
                        <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-[#0b3fd6] dark:text-[#7aa2ff]" />
                        <p>
                          <strong>PC / Mac (Chrome, Edge, Safari) :</strong>{' '}
                          cliquez sur l’icône d’installation dans la barre
                          d’adresse (ou <em>Fichier → Ajouter au Dock</em> sur
                          Safari macOS).
                        </p>
                      </div>
                      <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3 dark:bg-[#0d1222]">
                        <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-[#0b3fd6] dark:text-[#7aa2ff]" />
                        <p>
                          <strong>iPhone / Android :</strong> ouvrez PortAlad
                          dans Safari ou Chrome, puis choisissez{' '}
                          <strong>Sur l’écran d’accueil</strong> ou{' '}
                          <strong>Installer l’application</strong>.
                        </p>
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="flex min-h-[40px] w-full items-center justify-center rounded-xl bg-[#0b3fd6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0832ad]"
                >
                  Compris
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowGuideModal(false);
                    markAsInstalled();
                  }}
                  className="flex min-h-[36px] w-full items-center justify-center rounded-xl border border-slate-200 px-4 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  C’est fait, application déjà installée
                </button>
              </div>
            </div>
          </div>,
          document.getElementById('portalad-modal-root') ?? document.body
        )
      : null;

  return (
    <>
      {buttonNode}
      {modalNode}
    </>
  );
};
