import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { PORTALAD_LOGO_PATH } from '../data/catalog';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const { isOnline, isChecking, checkConnection } = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="portalad-offline-title"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#f7f8fc]/96 p-5 backdrop-blur-md dark:bg-[#090b12]/96 print:hidden"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white text-center shadow-2xl dark:border-slate-800 dark:bg-[#111629]">
        <div className="h-1.5 w-full portalad-accent-bar" />

        <div className="p-6 sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-[#e82412] dark:bg-red-950/40 dark:text-[#ff7854]">
            <WifiOff className="h-7 w-7" />
          </div>

          <img
            src={PORTALAD_LOGO_PATH}
            alt="PortAlad"
            className="mx-auto mt-4 h-10 w-auto rounded-md bg-white p-1 ring-1 ring-slate-200 dark:ring-slate-700"
          />

          <h2
            id="portalad-offline-title"
            className="mt-4 font-display text-xl font-bold text-[#0b1538] dark:text-white"
          >
            Connexion Internet requise
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            PortAlad est un site internet connecté et ne fonctionne pas hors connexion.
            Veuillez activer le Wi-Fi ou vos données mobiles pour accéder à la vitrine et
            aux commandes.
          </p>

          <button
            type="button"
            disabled={isChecking}
            onClick={() => void checkConnection()}
            className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0b3fd6] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0832ad] disabled:opacity-70 dark:bg-[#2457e8] dark:hover:bg-[#3b6bf5]"
          >
            <RefreshCw className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} />
            <span>
              {isChecking ? 'Vérification en cours...' : 'Réessayer la connexion'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
