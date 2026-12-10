import React, { useRef } from 'react';
import { ExternalLink, Lock } from 'lucide-react';
import { PORTALAD_LOGO_PATH } from '../data/catalog';
import { DashboardContacts, TabId } from '../types/portalad';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  contacts: DashboardContacts;
  onSelectTab: (tab: TabId) => void;
  showAdminTab: boolean;
  onSecretAdminTrigger: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  contacts,
  onSelectTab,
  showAdminTab,
  onSecretAdminTrigger,
}) => {
  const logoTapTimestamps = useRef<number[]>([]);

  const handleFooterLogoClick = () => {
    const now = Date.now();
    const recent = logoTapTimestamps.current.filter((ts) => now - ts < 2500);
    recent.push(now);
    logoTapTimestamps.current = recent;

    if (recent.length >= 5) {
      logoTapTimestamps.current = [];
      onSecretAdminTrigger();
    }
  };

  return (
    <footer className="border-t border-slate-200 bg-white transition-colors print:hidden dark:border-slate-800 dark:bg-[#090b12]">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
        <button
          type="button"
          onClick={handleFooterLogoClick}
          className="flex items-center gap-3 text-left"
        >
          <img
            src={PORTALAD_LOGO_PATH}
            alt="PortAlad"
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-md bg-white object-contain p-0.5 ring-1 ring-slate-200 dark:ring-slate-700"
          />
          <div>
            <p className="font-display text-sm font-bold text-[#0b1538] dark:text-white">
              PortAlad — Plateforme de Portrait &amp; Design
            </p>
            {(contacts.numero || contacts.email) && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {[contacts.numero, contacts.email].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>
        </button>

        <nav
          aria-label="Pied de page"
          className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600 dark:text-slate-400"
        >
          <button
            type="button"
            onClick={() => onSelectTab(TabId.ACCUEIL)}
            className="hover:text-[#0b3fd6] dark:hover:text-white"
          >
            Accueil
          </button>
          <button
            type="button"
            onClick={() => onSelectTab(TabId.COMMANDER)}
            className="hover:text-[#0b3fd6] dark:hover:text-white"
          >
            Commander
          </button>
          <button
            type="button"
            onClick={() => onSelectTab(TabId.CONNEXION)}
            className="hover:text-[#0b3fd6] dark:hover:text-white"
          >
            Connexion / Inscription
          </button>
          <button
            type="button"
            onClick={() => onSelectTab(TabId.LISEZ_NOUS)}
            className="hover:text-[#0b3fd6] dark:hover:text-white"
          >
            Lisez-nous
          </button>
        </nav>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          {contacts.chaineWhatsapp && (
            <a
              href={contacts.chaineWhatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-400 dark:hover:bg-emerald-950/50"
            >
              <span>Chaîne WhatsApp</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
          <PWAInstallButton variant="footer" />
          <span>© {new Date().getFullYear()} PortAlad</span>
          {showAdminTab && (
            <button
              type="button"
              onClick={() => onSelectTab(TabId.ADMIN)}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-slate-600 transition-colors hover:border-[#0b3fd6] hover:text-[#0b3fd6] dark:border-slate-700 dark:text-slate-300 dark:hover:text-white"
              title="Accès réservé au propriétaire PortAlad"
            >
              <Lock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
              <span>Admin</span>
            </button>
          )}
        </div>
      </div>
    </footer>
  );
};
