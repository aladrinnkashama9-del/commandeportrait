import React, { useRef, useState } from 'react';
import { Lock, Menu, Moon, Sun, UserCheck, X } from 'lucide-react';
import { PORTALAD_LOGO_PATH } from '../data/catalog';
import { TabId, UserProfile } from '../types/portalad';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  currentUser: UserProfile | null;
  showAdminTab: boolean;
  onSecretAdminTrigger: () => void;
}

const BASE_NAV_ITEMS: { id: TabId; label: string }[] = [
  { id: TabId.ACCUEIL, label: 'Accueil' },
  { id: TabId.COMMANDER, label: 'Commander' },
  { id: TabId.CONNEXION, label: 'Connexion / Inscription' },
  { id: TabId.LISEZ_NOUS, label: 'Lisez-nous' },
];

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  isDark,
  onToggleTheme,
  currentUser,
  showAdminTab,
  onSecretAdminTrigger,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const logoTapTimestamps = useRef<number[]>([]);

  const navItems = showAdminTab
    ? [...BASE_NAV_ITEMS, { id: TabId.ADMIN, label: 'Admin' }]
    : BASE_NAV_ITEMS;

  const handleNavClick = (tab: TabId) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  const handleBrandClick = () => {
    const now = Date.now();
    const recent = logoTapTimestamps.current.filter((ts) => now - ts < 2500);
    recent.push(now);
    logoTapTimestamps.current = recent;

    if (recent.length >= 5) {
      logoTapTimestamps.current = [];
      setMobileMenuOpen(false);
      onSecretAdminTrigger();
      return;
    }

    handleNavClick(TabId.ACCUEIL);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 backdrop-blur-md transition-colors duration-200 print:hidden dark:border-slate-800/90 dark:bg-[#090b12]/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={handleBrandClick}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0b3fd6]"
        >
          <img
            src={PORTALAD_LOGO_PATH}
            alt="Logo PortAlad"
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-md bg-white object-contain p-0.5 shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-700/60"
          />
          <span className="font-display text-xl font-bold tracking-tight text-[#0b1538] dark:text-white">
            Port<span className="portalad-gradient-text">Alad</span>
          </span>
        </button>

        {/* Zone 2: Page navigation tabs */}
        <nav
          aria-label="Navigation principale"
          className="hidden md:flex items-center gap-6"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const displayLabel =
              item.id === TabId.CONNEXION && currentUser
                ? `${currentUser.prenom} ${currentUser.nom}`
                : item.label;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative inline-flex items-center gap-1.5 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0b3fd6] ${
                  isActive
                    ? 'text-[#0b3fd6] dark:text-[#6696ff]'
                    : 'text-slate-600 hover:text-[#0b1538] dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {item.id === TabId.CONNEXION && currentUser && (
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
                {item.id === TabId.ADMIN && (
                  <Lock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                )}
                <span>{displayLabel}</span>
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-0 h-0.5 rounded-full transition-opacity duration-200 portalad-accent-bar ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Install CTA + Theme icon + Primary CTA (+ mobile hamburger) */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton variant="header" />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Passer au thème clair' : 'Passer au thème sombre'}
            title={isDark ? 'Thème Clair' : 'Thème Sombre'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-[#0b3fd6]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleNavClick(TabId.COMMANDER)}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#0b3fd6] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors duration-150 hover:bg-[#0832ad] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0b3fd6] whitespace-nowrap shrink-0 dark:bg-[#2457e8] dark:hover:bg-[#3b6bf5]"
          >
            Passer commande
          </button>

          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-100 md:hidden dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden dark:border-slate-800 dark:bg-[#0d111d]">
          <nav aria-label="Navigation mobile" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const displayLabel =
                item.id === TabId.CONNEXION && currentUser
                  ? `${currentUser.prenom} ${currentUser.nom}`
                  : item.label;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`flex min-h-[44px] items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#0b3fd6]/10 text-[#0b3fd6] dark:bg-[#3b72ff]/15 dark:text-[#7aa2ff]'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    {item.id === TabId.ADMIN && (
                      <Lock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                    )}
                    <span>{displayLabel}</span>
                  </span>
                </button>
              );
            })}
            <PWAInstallButton variant="drawer" />
          </nav>
        </div>
      )}
    </header>
  );
};
