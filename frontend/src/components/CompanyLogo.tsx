import React, { useEffect, useState } from 'react';

const GENERATED_LOGOS = [
  '/logos/company-01.jpg',
  '/logos/company-02.jpg',
  '/logos/company-03.jpg',
  '/logos/company-04.jpg',
  '/logos/company-05.jpg',
  '/logos/company-06.jpg',
  '/logos/company-07.jpg',
];

function pickGeneratedLogo(seed: string): string {
  // FNV-1a + Murmur3 avalanche finalizer for uniform distribution across sequential ObjectIds
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return GENERATED_LOGOS[h % GENERATED_LOGOS.length];
}

function isPlaceholderUrl(url?: string): boolean {
  if (!url) return true;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return true;
  return trimmed.includes('cdn.jobutt.edu.vn') || trimmed.includes('example.com');
}

interface CompanyLogoProps {
  companyId?: string;
  name: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-12 w-12 rounded-xl',
  md: 'h-14 w-14 rounded-xl',
  lg: 'h-16 w-16 rounded-2xl',
};

export const CompanyLogo: React.FC<CompanyLogoProps> = ({
  companyId,
  name,
  logoUrl,
  size = 'md',
  className = '',
}) => {
  const [customFailed, setCustomFailed] = useState(false);

  useEffect(() => {
    setCustomFailed(false);
  }, [logoUrl]);

  const fallbackLogo = pickGeneratedLogo(`${companyId || ''}|${name}`);
  const useCustom = Boolean(logoUrl && !isPlaceholderUrl(logoUrl) && !customFailed);
  const src = useCustom ? logoUrl! : fallbackLogo;

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-slate-200 bg-white p-1 shadow-sm transition group-hover:border-utt-200 ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={src}
        alt={name}
        loading="lazy"
        className="h-full w-full object-contain"
        onError={() => {
          if (useCustom) {
            setCustomFailed(true);
          }
        }}
      />
    </div>
  );
};
