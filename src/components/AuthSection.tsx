import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CopyPlus,
  FileDown,
  LogIn,
  LogOut,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { formatColorStyleLabel } from '../data/catalog';
import {
  ConfirmedOrder,
  DashboardContacts,
  UserProfile,
} from '../types/portalad';
import { generateDeliveryInvoicePdf } from '../utils/deliveryInvoicePdf';
import { formatPhoneForSubmit, PhoneCountryInput } from './PhoneCountryInput';

interface AuthSectionProps {
  currentUser: UserProfile | null;
  userOrders: ConfirmedOrder[];
  contacts: DashboardContacts;
  hasPendingDraft: boolean;
  onLoginWithPhoneAndName: (
    whatsapp: string,
    nom: string
  ) => Promise<UserProfile | null>;
  onRegisterUser: (
    user: UserProfile
  ) => Promise<{ recognizedExisting: boolean }>;
  onLogout: () => Promise<void>;
  onGoToOrder: () => void;
  onEditOrder: (order: ConfirmedOrder) => void;
  onDuplicateOrder: (order: ConfirmedOrder) => void;
  onDeleteOrder: (orderNumber: string) => Promise<void>;
}

export const AuthSection: React.FC<AuthSectionProps> = ({
  currentUser,
  userOrders,
  contacts,
  hasPendingDraft,
  onLoginWithPhoneAndName,
  onRegisterUser,
  onLogout,
  onGoToOrder,
  onEditOrder,
  onDuplicateOrder,
  onDeleteOrder,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  // Shared / Registration form fields
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [adresseReelle, setAdresseReelle] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [telegramUsername, setTelegramUsername] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loginNotFoundHint, setLoginNotFoundHint] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmDeleteNumber, setConfirmDeleteNumber] = useState<string | null>(null);
  const [deletingNumber, setDeletingNumber] = useState<string | null>(null);
  const [orderActionError, setOrderActionError] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatusText, setGpsStatusText] = useState<string | null>(null);

  const handleAttachGpsLocation = () => {
    setGpsStatusText(null);
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatusText('GPS non pris en charge sur cet appareil.');
      return;
    }

    const applyCoords = (lat: number, lng: number) => {
      const gpsTag = `GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      setAdresseReelle((prev) => {
        const cleaned = prev
          .replace(/\s*\(GPS:\s*-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?\)/gi, '')
          .trim();
        return cleaned ? `${cleaned} (${gpsTag})` : gpsTag;
      });
      setGpsStatusText('Position GPS ajoutée à votre adresse de livraison.');
    };

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        try {
          window.localStorage.setItem(
            'portalad_client_location',
            JSON.stringify({
              lat,
              lng,
              accuracy: Math.round(pos.coords.accuracy || 0),
              updatedAt: new Date().toISOString(),
            })
          );
          window.localStorage.setItem('portalad_client_location_status', 'granted');
        } catch {
          // Ignore storage error
        }
        applyCoords(lat, lng);
        setGpsLoading(false);
      },
      () => {
        setGpsLoading(false);
        setGpsStatusText(
          'Impossible d’obtenir votre position GPS. Vérifiez l’autorisation de localisation.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const normalizePhone = (value: string) => {
    const formatted = formatPhoneForSubmit(value);
    return (formatted || value).replace(/[\s\-().]/g, '');
  };

  const isValidWhatsApp = (value: string) => {
    const cleaned = normalizePhone(value);
    return /^\+?[0-9]{8,15}$/.test(cleaned);
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setLoginNotFoundHint(false);
    setSuccessMsg(null);

    const cleanNom = nom.trim();
    const cleanWa = formatPhoneForSubmit(whatsapp) || whatsapp.trim();

    if (cleanNom.length < 2) {
      setErrorMsg('Veuillez saisir votre Nom (au moins 2 caractères).');
      return;
    }
    if (!isValidWhatsApp(cleanWa)) {
      setErrorMsg(
        'Veuillez sélectionner votre indice de pays et saisir votre numéro WhatsApp.'
      );
      return;
    }

    try {
      setIsSubmitting(true);
      const matched = await onLoginWithPhoneAndName(cleanWa, cleanNom);
      if (!matched) {
        setLoginNotFoundHint(true);
        return;
      }
      setSuccessMsg(
        `Bon retour ${matched.prenom} ! Votre compte a été reconnu automatiquement.`
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Impossible de vérifier votre compte pour le moment.';
      setErrorMsg(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);
    setLoginNotFoundHint(false);
    setSuccessMsg(null);

    const cleanNom = nom.trim();
    const cleanPrenom = prenom.trim();
    const cleanAdresse = adresseReelle.trim();
    const cleanWa = formatPhoneForSubmit(whatsapp) || whatsapp.trim();

    if (cleanNom.length < 2) {
      setErrorMsg('Veuillez saisir votre Nom (au moins 2 caractères).');
      return;
    }
    if (cleanPrenom.length < 2) {
      setErrorMsg('Veuillez saisir votre Prénom (au moins 2 caractères).');
      return;
    }
    if (cleanAdresse.length < 8) {
      setErrorMsg(
        'Veuillez renseigner votre adresse réelle complète (avenue, numéro, quartier, ville) pour la livraison.'
      );
      return;
    }
    if (!isValidWhatsApp(cleanWa)) {
      setErrorMsg(
        'Veuillez sélectionner votre indice de pays et saisir un numéro WhatsApp valide.'
      );
      return;
    }

    const newUser: UserProfile = {
      id: `USR_${Date.now().toString(36).toUpperCase()}`,
      nom: cleanNom,
      prenom: cleanPrenom,
      adresseReelle: cleanAdresse,
      whatsapp: cleanWa,
      telegramUsername: telegramUsername.trim() || undefined,
      createdAt: new Date().toLocaleDateString('fr-FR'),
    };

    try {
      setIsSubmitting(true);
      const result = await onRegisterUser(newUser);
      setSuccessMsg(
        result.recognizedExisting
          ? 'Votre profil existant a été reconnu et mis à jour ! Votre Numéro et votre Nom suffiront à chaque prochaine connexion.'
          : 'Profil client enregistré définitivement ! À chaque prochaine visite, entrez simplement votre Numéro et votre Nom.'
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Impossible de créer votre compte pour le moment.';
      setErrorMsg(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Authenticated view
  if (currentUser) {
    return (
      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 lg:col-span-5 dark:border-slate-800 dark:bg-[#111629]">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                  Compte Client Reconnu
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#0b1538] dark:text-white">
                  {currentUser.prenom} {currentUser.nom}
                </h1>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Déconnexion</span>
              </button>
            </div>

            {successMsg && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <dl className="mt-6 space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#0b3fd6] dark:text-[#7aa2ff]" />
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">
                    Adresse réelle de livraison
                  </dt>
                  <dd className="font-medium text-[#0b1538] dark:text-white">
                    {currentUser.adresseReelle}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#e82412] dark:text-[#ff7854]" />
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">
                    Numéro opérationnel WhatsApp
                  </dt>
                  <dd className="font-mono-tabular font-medium text-[#0b1538] dark:text-white">
                    {currentUser.whatsapp}
                  </dd>
                  {currentUser.telegramUsername && (
                    <dd className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Telegram : {currentUser.telegramUsername}
                    </dd>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">
                    Statut du compte
                  </dt>
                  <dd className="font-medium text-[#0b1538] dark:text-white">
                    Reconnu par Numéro &amp; Nom · Commandes HD autorisées
                  </dd>
                </div>
              </div>
            </dl>

            <div className="mt-8">
              <button
                type="button"
                onClick={onGoToOrder}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0b3fd6] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0832ad]"
              >
                <span>
                  {hasPendingDraft
                    ? 'Poursuivre ma commande en cours'
                    : 'Passer une nouvelle commande'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-[#111629]">
            <h2 className="font-display text-xl font-bold text-[#0b1538] dark:text-white">
              Historique de mes commandes ({userOrders.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Modifiez une commande, dupliquez-la en changeant la photo HD ou supprimez-la avant le départ du livreur.
            </p>

            {orderActionError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e82412]" />
                <span>{orderActionError}</span>
              </div>
            )}

            {userOrders.length === 0 ? (
              <div className="mt-6 rounded-xl bg-slate-50 p-6 text-center dark:bg-[#0d1222]">
                <p className="text-sm font-medium text-[#0b1538] dark:text-white">
                  Vous n’avez pas encore validé de commande.
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Accédez à l’onglet « Commander » pour importer votre photo et choisir votre
                  cadre.
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {userOrders.map((order) => {
                  const isInDelivery =
                    order.status === 'En cours de livraison' ||
                    order.status === 'En route pour livraison';
                  const isLocked = isInDelivery || order.status === 'Livré';
                  const isConfirmingDelete = confirmDeleteNumber === order.orderNumber;
                  const isDeleting = deletingNumber === order.orderNumber;

                  return (
                    <div
                      key={order.orderNumber}
                      className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono-tabular font-bold text-[#0b3fd6] dark:text-[#7aa2ff]">
                              #{order.orderNumber}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{order.createdAt}</span>
                            {order.updatedAt && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Modifiée le {order.updatedAt}</span>
                              </>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-[#0b1538] dark:text-white">
                            {order.creationType} — {order.dimensionsLabel}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-300">
                            {order.frameName} (×{order.quantity}) · Rendu :{' '}
                            <span className="font-semibold text-[#0b1538] dark:text-slate-100">
                              {formatColorStyleLabel(
                                order.colorStyle,
                                order.customColorNote
                              )}
                            </span>{' '}
                            · Livraison souhaitée :{' '}
                            <span className="font-semibold capitalize">
                              {order.estimatedDeliveryDate}
                            </span>
                          </p>
                          {order.deliveryInvoice && (
                            <p className="font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              Facture de livraison : {order.deliveryInvoice.invoiceNumber}
                            </p>
                          )}
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="font-mono-tabular text-lg font-bold text-[#0b1538] dark:text-white">
                            {order.totalPriceUsd.toFixed(2).replace('.', ',')} $
                          </p>
                          {(typeof order.deliveryFeeUsd === 'number' ||
                            order.deliveryZoneName) && (
                            <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              Livraison :{' '}
                              {(order.deliveryFeeUsd || 0) > 0
                                ? `+${(order.deliveryFeeUsd || 0).toFixed(2).replace('.', ',')} $`
                                : 'Offerte'}
                              {order.deliveryZoneName
                                ? ` · ${order.deliveryZoneName}`
                                : ''}
                            </p>
                          )}
                          <p
                            className={`text-xs font-semibold ${
                              isInDelivery
                                ? 'text-amber-600 dark:text-amber-400'
                                : order.status === 'Livré'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-[#0b3fd6] dark:text-[#7aa2ff]'
                            }`}
                          >
                            {isInDelivery
                              ? 'En cours de livraison'
                              : order.status || 'Format HD validé'}
                          </p>
                          {isInDelivery && order.enRouteAt && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Signalé le {order.enRouteAt}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Client Order Management Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                        <div className="flex flex-wrap items-center gap-2">
                          {!isLocked && (
                            <button
                              type="button"
                              onClick={() => {
                                setOrderActionError(null);
                                onEditOrder(order);
                              }}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#0b3fd6]/35 bg-[#0b3fd6]/5 px-3 py-1.5 text-xs font-semibold text-[#0b3fd6] transition-colors hover:bg-[#0b3fd6]/10 dark:border-[#6696ff]/40 dark:text-[#7aa2ff]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Modifier</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setOrderActionError(null);
                              onDuplicateOrder(order);
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0b1538] transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0d1222] dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <CopyPlus className="h-3.5 w-3.5" />
                            <span>Dupliquer (autre photo)</span>
                          </button>

                          {order.deliveryInvoice && (
                            <button
                              type="button"
                              onClick={() => {
                                const clientPhotoUrl =
                                  order.sourceImageUrl ||
                                  (order.hasServerFile
                                    ? `/api/clients/orders/${encodeURIComponent(
                                        order.orderNumber
                                      )}/photo?whatsapp=${encodeURIComponent(
                                        order.user.whatsapp
                                      )}&userId=${encodeURIComponent(order.user.id)}`
                                    : '');
                                void generateDeliveryInvoicePdf(
                                  order,
                                  contacts,
                                  clientPhotoUrl
                                );
                              }}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-600/35 bg-emerald-600/10 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-600/20 dark:border-emerald-500/40 dark:text-emerald-300"
                            >
                              <FileDown className="h-3.5 w-3.5" />
                              <span>Facture de livraison PDF</span>
                            </button>
                          )}

                          {!isLocked && !isConfirmingDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                setOrderActionError(null);
                                setConfirmDeleteNumber(order.orderNumber);
                              }}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-[#e82412] transition-colors hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-950/30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Supprimer</span>
                            </button>
                          )}

                          {!isLocked && isConfirmingDelete && (
                            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 dark:border-red-500/40 dark:bg-red-950/30">
                              <span className="text-[11px] font-semibold text-red-800 dark:text-red-200">
                                Supprimer cette commande ?
                              </span>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={async () => {
                                  setOrderActionError(null);
                                  setDeletingNumber(order.orderNumber);
                                  try {
                                    await onDeleteOrder(order.orderNumber);
                                    setConfirmDeleteNumber(null);
                                  } catch (err) {
                                    setOrderActionError(
                                      err instanceof Error
                                        ? err.message
                                        : 'Impossible de supprimer cette commande.'
                                    );
                                  } finally {
                                    setDeletingNumber(null);
                                  }
                                }}
                                className="rounded bg-[#e82412] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#c81d0d] disabled:opacity-60"
                              >
                                {isDeleting ? 'Suppression...' : 'Confirmer'}
                              </button>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => setConfirmDeleteNumber(null)}
                                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#111629] dark:text-slate-200"
                              >
                                Annuler
                              </button>
                            </div>
                          )}
                        </div>

                        {isLocked && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            Commande en cours de livraison ou livrée
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        {/* Left Informational Column */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-[#0b1538] p-6 text-white sm:p-10 lg:col-span-5 dark:border-slate-800 dark:bg-[#121933]">
          <div className="space-y-5">
            <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
              Accès Simple &amp; Instantané
            </p>
            <h1
              className="font-display text-2xl font-bold tracking-tight sm:text-3xl"
              style={{ textWrap: 'balance' }}
            >
              Connectez-vous simplement avec votre Numéro et votre Nom.
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              Aucune confirmation Google ni mot de passe n’est demandé. Une fois
              vos coordonnées enregistrées, il vous suffit d’entrer votre numéro
              WhatsApp et votre nom à chaque visite pour retrouver vos commandes.
            </p>
          </div>

          <ul className="mt-8 space-y-3 border-t border-white/15 pt-6 text-xs text-slate-200">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>Reconnaissance immédiate avec votre Numéro et votre Nom</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>Adresse réelle exacte mémorisée pour chaque livraison</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>
                Numéro WhatsApp opérationnel pour valider le rendu HD avant impression
              </span>
            </li>
          </ul>
        </div>

        {/* Right Form Column */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 sm:p-8 lg:col-span-7 dark:border-slate-800 dark:bg-[#111629]">
          {/* Mode Switcher */}
          <div
            role="tablist"
            aria-label="Mode d’accès client"
            className="mb-6 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-800 dark:bg-[#0d1222]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'login'}
              onClick={() => {
                setAuthMode('login');
                setErrorMsg(null);
                setLoginNotFoundHint(false);
              }}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                authMode === 'login'
                  ? 'bg-[#0b3fd6] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0b1538] dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Me connecter</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={authMode === 'register'}
              onClick={() => {
                setAuthMode('register');
                setErrorMsg(null);
                setLoginNotFoundHint(false);
              }}
              className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                authMode === 'register'
                  ? 'bg-[#0b3fd6] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#0b1538] dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Nouveau client</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 p-3.5 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-950/30 dark:text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#e82412]" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loginNotFoundHint && (
            <div
              role="status"
              className="mb-5 space-y-2.5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/30 dark:text-amber-100"
            >
              <p className="font-semibold">
                Aucun compte trouvé avec ce numéro et ce nom pour le moment.
              </p>
              <p className="text-amber-800 dark:text-amber-200/90">
                Vérifiez l’orthographe de votre Nom et l’indice du pays, ou créez
                votre profil client en quelques secondes (vos champs saisis sont conservés).
              </p>
              <button
                type="button"
                onClick={() => {
                  setLoginNotFoundHint(false);
                  setErrorMsg(null);
                  setAuthMode('register');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#0b3fd6] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0832ad]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Créer mon profil avec ce numéro</span>
              </button>
            </div>
          )}

          {authMode === 'login' ? (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
                  Connexion par Numéro et Nom
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Vous avez déjà commandé ou créé votre profil ? Entrez votre Numéro
                  WhatsApp et votre Nom pour être reconnu immédiatement.
                </p>
              </div>

              <div>
                <label
                  htmlFor="login-nom"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Nom <span className="text-[#e82412]">*</span>
                </label>
                <input
                  id="login-nom"
                  type="text"
                  required
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  placeholder="Ex. Kashama"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] placeholder:text-slate-400 focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="login-whatsapp"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Numéro WhatsApp <span className="text-[#e82412]">*</span>
                </label>
                <PhoneCountryInput
                  id="login-whatsapp"
                  selectId="login-whatsapp-country"
                  required
                  value={whatsapp}
                  onChange={setWhatsapp}
                  ariaLabelSelect="Indice de pays pour votre numéro WhatsApp"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0b3fd6] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0832ad] disabled:opacity-70"
              >
                <UserCheck className="h-4 w-4" />
                <span>
                  {isSubmitting
                    ? 'Recherche de votre compte...'
                    : 'Me connecter à mon compte'}
                </span>
              </button>

              <p className="pt-1 text-center text-xs text-slate-500 dark:text-slate-400">
                Première visite sur PortAlad ?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setLoginNotFoundHint(false);
                    setAuthMode('register');
                  }}
                  className="font-semibold text-[#0b3fd6] underline hover:text-[#0832ad] dark:text-[#7aa2ff]"
                >
                  Enregistrer mes coordonnées de livraison
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0b1538] dark:text-white">
                  Enregistrer mon profil client
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  À vos prochaines connexions, seuls votre Numéro et votre Nom
                  suffiront pour retrouver votre compte.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-nom"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Nom <span className="text-[#e82412]">*</span>
                  </label>
                  <input
                    id="reg-nom"
                    type="text"
                    required
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    placeholder="Ex. Kashama"
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] placeholder:text-slate-400 focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-prenom"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Prénom <span className="text-[#e82412]">*</span>
                  </label>
                  <input
                    id="reg-prenom"
                    type="text"
                    required
                    value={prenom}
                    onChange={(e) => setPrenom(e.target.value)}
                    placeholder="Ex. Alad"
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] placeholder:text-slate-400 focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="reg-adresse"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Adresse réelle (pour la livraison){' '}
                    <span className="text-[#e82412]">*</span>
                  </label>
                  <button
                    type="button"
                    disabled={gpsLoading}
                    onClick={handleAttachGpsLocation}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-[#0b3fd6] transition-colors hover:border-[#0b3fd6] hover:bg-white disabled:opacity-60 dark:border-slate-700 dark:bg-[#0d1222] dark:text-[#7aa2ff]"
                  >
                    <MapPin className="h-3 w-3" />
                    <span>
                      {gpsLoading ? 'Localisation...' : 'Joindre ma position GPS'}
                    </span>
                  </button>
                </div>
                <input
                  id="reg-adresse"
                  type="text"
                  required
                  value={adresseReelle}
                  onChange={(e) => setAdresseReelle(e.target.value)}
                  placeholder="Ex. N° 14, Avenue des Arts, Commune de la Gombe, Kinshasa"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] placeholder:text-slate-400 focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                />
                {gpsStatusText && (
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    {gpsStatusText}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-whatsapp"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Numéro opérationnel WhatsApp <span className="text-[#e82412]">*</span>
                </label>
                <PhoneCountryInput
                  id="reg-whatsapp"
                  selectId="reg-whatsapp-country"
                  required
                  value={whatsapp}
                  onChange={setWhatsapp}
                  ariaLabelSelect="Indice de pays pour votre numéro WhatsApp"
                />
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Choisissez l’indice de votre pays puis saisissez votre numéro pour recevoir l’épreuve HD et le suivi du livreur.
                </p>
              </div>

              <div>
                <label
                  htmlFor="reg-telegram"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Pseudo ou numéro Telegram (facultatif)
                </label>
                <input
                  id="reg-telegram"
                  type="text"
                  value={telegramUsername}
                  onChange={(e) => setTelegramUsername(e.target.value)}
                  placeholder="Ex. @aladrin (si vous préférez être prévenu sur Telegram)"
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] placeholder:text-slate-400 focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="mt-2 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0b3fd6] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0832ad] disabled:opacity-70"
              >
                <UserPlus className="h-4 w-4" />
                <span>
                  {isSubmitting
                    ? 'Enregistrement en cours...'
                    : 'Enregistrer mon profil et continuer'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
