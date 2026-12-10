import React, { useEffect, useState } from 'react';

export interface CountryDialOption {
  iso: string;
  name: string;
  dialCode: string;
  flag: string;
  placeholder: string;
}

export const COUNTRY_DIAL_OPTIONS: CountryDialOption[] = [
  { iso: 'CD', name: 'RD Congo', dialCode: '+243', flag: '🇨🇩', placeholder: '812 345 678' },
  { iso: 'CG', name: 'Congo-Brazzaville', dialCode: '+242', flag: '🇨🇬', placeholder: '06 123 4567' },
  { iso: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷', placeholder: '6 12 34 56 78' },
  { iso: 'BE', name: 'Belgique', dialCode: '+32', flag: '🇧🇪', placeholder: '470 12 34 56' },
  { iso: 'CI', name: "Côte d'Ivoire", dialCode: '+225', flag: '🇨🇮', placeholder: '07 12 34 56 78' },
  { iso: 'SN', name: 'Sénégal', dialCode: '+221', flag: '🇸🇳', placeholder: '77 123 45 67' },
  { iso: 'CM', name: 'Cameroun', dialCode: '+237', flag: '🇨🇲', placeholder: '6 71 23 45 67' },
  { iso: 'GA', name: 'Gabon', dialCode: '+241', flag: '🇬🇦', placeholder: '07 12 34 56' },
  { iso: 'MA', name: 'Maroc', dialCode: '+212', flag: '🇲🇦', placeholder: '6 12 34 56 78' },
  { iso: 'CA', name: 'Canada / États-Unis', dialCode: '+1', flag: '🇨🇦', placeholder: '514 555 0199' },
  { iso: 'CH', name: 'Suisse', dialCode: '+41', flag: '🇨🇭', placeholder: '79 123 45 67' },
  { iso: 'GB', name: 'Royaume-Uni', dialCode: '+44', flag: '🇬🇧', placeholder: '7700 900123' },
  { iso: 'AO', name: 'Angola', dialCode: '+244', flag: '🇦🇴', placeholder: '923 123 456' },
  { iso: 'RW', name: 'Rwanda', dialCode: '+250', flag: '🇷🇼', placeholder: '788 123 456' },
  { iso: 'BI', name: 'Burundi', dialCode: '+257', flag: '🇧🇮', placeholder: '79 123 456' },
  { iso: 'KE', name: 'Kenya', dialCode: '+254', flag: '🇰🇪', placeholder: '712 345 678' },
  { iso: 'ZA', name: 'Afrique du Sud', dialCode: '+27', flag: '🇿🇦', placeholder: '82 123 4567' },
  { iso: 'TG', name: 'Togo', dialCode: '+228', flag: '🇹🇬', placeholder: '90 12 34 56' },
  { iso: 'BJ', name: 'Bénin', dialCode: '+229', flag: '🇧🇯', placeholder: '97 12 34 56' },
  { iso: 'BF', name: 'Burkina Faso', dialCode: '+226', flag: '🇧🇫', placeholder: '70 12 34 56' },
  { iso: 'ML', name: 'Mali', dialCode: '+223', flag: '🇲🇱', placeholder: '70 12 34 56' },
  { iso: 'NE', name: 'Niger', dialCode: '+227', flag: '🇳🇪', placeholder: '90 12 34 56' },
  { iso: 'TD', name: 'Tchad', dialCode: '+235', flag: '🇹🇩', placeholder: '66 12 34 56' },
  { iso: 'GN', name: 'Guinée', dialCode: '+224', flag: '🇬🇳', placeholder: '622 12 34 56' },
  { iso: 'MG', name: 'Madagascar', dialCode: '+261', flag: '🇲🇬', placeholder: '34 12 345 67' },
  { iso: 'TN', name: 'Tunisie', dialCode: '+216', flag: '🇹🇳', placeholder: '20 123 456' },
  { iso: 'DZ', name: 'Algérie', dialCode: '+213', flag: '🇩🇿', placeholder: '551 23 45 67' },
  { iso: 'DE', name: 'Allemagne', dialCode: '+49', flag: '🇩🇪', placeholder: '151 23456789' },
  { iso: 'IT', name: 'Italie', dialCode: '+39', flag: '🇮🇹', placeholder: '312 345 6789' },
  { iso: 'ES', name: 'Espagne', dialCode: '+34', flag: '🇪🇸', placeholder: '612 34 56 78' },
  { iso: 'PT', name: 'Portugal', dialCode: '+351', flag: '🇵🇹', placeholder: '912 345 678' },
  { iso: 'AE', name: 'Émirats arabes unis', dialCode: '+971', flag: '🇦🇪', placeholder: '50 123 4567' },
  { iso: 'CN', name: 'Chine', dialCode: '+86', flag: '🇨🇳', placeholder: '138 0013 8000' },
];

const SORTED_BY_CODE_LENGTH = [...COUNTRY_DIAL_OPTIONS].sort(
  (a, b) => b.dialCode.length - a.dialCode.length
);

export function splitPhoneWithDialCode(
  fullValue: string,
  fallbackDial = '+243'
): { dialCode: string; localNumber: string } {
  const trimmed = (fullValue || '').trim();
  if (!trimmed) {
    return { dialCode: fallbackDial, localNumber: '' };
  }
  const compact = trimmed.replace(/\s+/g, '');
  if (compact.startsWith('+')) {
    const match = SORTED_BY_CODE_LENGTH.find((opt) =>
      compact.startsWith(opt.dialCode)
    );
    if (match) {
      const rest = fullValue.replace(
        new RegExp(`^\\s*\\${match.dialCode}\\s?`),
        ''
      );
      return { dialCode: match.dialCode, localNumber: rest };
    }
  }
  return { dialCode: fallbackDial, localNumber: fullValue };
}

export function formatPhoneForSubmit(fullValue: string): string {
  const { dialCode, localNumber } = splitPhoneWithDialCode(fullValue);
  const digitsOnly = localNumber.replace(/[^0-9]/g, '').replace(/^0+/, '');
  if (!digitsOnly) return '';
  return `${dialCode} ${digitsOnly}`;
}

interface PhoneCountryInputProps {
  id: string;
  selectId?: string;
  value: string;
  onChange: (combinedValue: string) => void;
  required?: boolean;
  defaultDialCode?: string;
  ariaLabelSelect?: string;
}

export const PhoneCountryInput: React.FC<PhoneCountryInputProps> = ({
  id,
  selectId,
  value,
  onChange,
  required = false,
  defaultDialCode = '+243',
  ariaLabelSelect = 'Indice du pays',
}) => {
  const parsed = splitPhoneWithDialCode(value, defaultDialCode);
  const [dialCode, setDialCode] = useState<string>(parsed.dialCode);

  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed.startsWith('+')) {
      const next = splitPhoneWithDialCode(trimmed, dialCode);
      if (next.dialCode !== dialCode) {
        setDialCode(next.dialCode);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const currentOption =
    COUNTRY_DIAL_OPTIONS.find((c) => c.dialCode === dialCode) ??
    COUNTRY_DIAL_OPTIONS[0];

  const handleDialChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextDial = e.target.value;
    setDialCode(nextDial);
    const local = splitPhoneWithDialCode(value, dialCode).localNumber;
    onChange(local ? `${nextDial} ${local}` : '');
  };

  const handleLocalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value;
    // If user pasted a full international number with '+', parse its country code automatically
    if (raw.trim().startsWith('+')) {
      const pasted = splitPhoneWithDialCode(raw, dialCode);
      setDialCode(pasted.dialCode);
      onChange(
        pasted.localNumber ? `${pasted.dialCode} ${pasted.localNumber}` : ''
      );
      return;
    }
    raw = raw.replace(/[^0-9\s\-().]/g, '');
    onChange(raw ? `${dialCode} ${raw}` : '');
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <select
        id={selectId || `${id}-country`}
        aria-label={ariaLabelSelect}
        value={dialCode}
        onChange={handleDialChange}
        className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold text-[#0b1538] focus:border-[#0b3fd6] focus:outline-none sm:w-44 shrink-0 dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
      >
        {COUNTRY_DIAL_OPTIONS.map((opt) => (
          <option key={opt.iso} value={opt.dialCode}>
            {opt.flag} {opt.name} ({opt.dialCode})
          </option>
        ))}
      </select>

      <input
        id={id}
        type="tel"
        required={required}
        value={parsed.localNumber}
        onChange={handleLocalChange}
        placeholder={currentOption.placeholder}
        className="font-mono-tabular min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0b1538] placeholder:text-slate-400 focus:border-[#0b3fd6] focus:outline-none dark:border-slate-700 dark:bg-[#0d1222] dark:text-white"
      />
    </div>
  );
};
