import React, { createContext, useContext, useEffect, useState } from 'react';
import { api } from '@/services/api';

export interface BrandAppearance {
  siteName: string;
  logoUrl: string;
  primaryColor: string;
  secondaryColor: string;
  supportEmail?: string | null;
  supportPhone?: string | null;
  isWhiteLabel: boolean;
}

const DEFAULT_APPEARANCE: BrandAppearance = {
  siteName: 'AutoSinistros',
  logoUrl: '/logo-autosinistros.jpeg',
  primaryColor: '#0b2a4a',
  secondaryColor: '#c8102e',
  isWhiteLabel: false,
};

interface BrandContextValue {
  brand: BrandAppearance;
  isLoading: boolean;
}

const BrandContext = createContext<BrandContextValue>({
  brand: DEFAULT_APPEARANCE,
  isLoading: true,
});

export function BrandProvider({ children }: { children: React.ReactNode }) {
  const [brand, setBrand] = useState<BrandAppearance>(DEFAULT_APPEARANCE);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadBrand() {
      try {
        const host = window.location.hostname;
        const { data } = await api.get<{ brand?: Partial<BrandAppearance> }>('/api/public/brand', {
          params: { domain: host },
        });
        if (!active) return;

        if (data?.brand) {
          const merged: BrandAppearance = {
            siteName: data.brand.siteName || DEFAULT_APPEARANCE.siteName,
            logoUrl: data.brand.logoUrl || DEFAULT_APPEARANCE.logoUrl,
            primaryColor: data.brand.primaryColor || DEFAULT_APPEARANCE.primaryColor,
            secondaryColor: data.brand.secondaryColor || DEFAULT_APPEARANCE.secondaryColor,
            supportEmail: data.brand.supportEmail ?? null,
            supportPhone: data.brand.supportPhone ?? null,
            isWhiteLabel: Boolean(data.brand.isWhiteLabel),
          };
          setBrand(merged);
          document.documentElement.style.setProperty('--brand-navy', merged.primaryColor);
          document.documentElement.style.setProperty('--brand-red', merged.secondaryColor);
          document.title = `${merged.siteName} — Gestão e Inteligência Veicular`;
        }
      } catch {
        // Mantém identidade oficial da AutoSinistros caso o domínio não seja um White Label configurado
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadBrand();
    return () => {
      active = false;
    };
  }, []);

  return <BrandContext.Provider value={{ brand, isLoading }}>{children}</BrandContext.Provider>;
}

export function useBrand() {
  return useContext(BrandContext);
}
