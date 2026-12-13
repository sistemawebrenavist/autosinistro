import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, User, X } from 'lucide-react';
import { useBrand } from '@/contexts/BrandContext';
import { useAuth } from '@/contexts/AuthContext';

interface LandingNavbarProps {
  activeSection: string;
  onBuyClick: () => void;
}

const NAV_LINKS = [
  { id: 'inicio', label: 'Início', href: '#inicio' },
  { id: 'relatorio', label: 'O que tem no relatório', href: '#relatorio' },
  { id: 'planos', label: 'Planos e preços', href: '#planos' },
  { id: 'empresas', label: 'Para empresas', href: '#empresas' },
  { id: 'contato', label: 'Contato', href: '#contato' },
];

export function LandingNavbar({ activeSection, onBuyClick }: LandingNavbarProps) {
  const { brand } = useBrand();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardRoute =
    user?.role === 'SUPER_ADMIN'
      ? '/admin/painel'
      : user?.role === 'WHITE_LABEL_ADMIN' || user?.role === 'REFERRAL_PARTNER'
        ? '/parceiro/painel'
        : '/cliente/painel';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex min-h-[84px] max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:min-h-[96px] sm:px-6 lg:min-h-[100px] lg:px-8">
        <a href="#inicio" className="flex shrink-0 items-center" aria-label={brand.siteName}>
          <img
            src={brand.logoUrl}
            alt={brand.siteName}
            className="h-14 w-auto max-w-[230px] object-contain sm:h-16 sm:max-w-[270px] lg:h-[68px] lg:max-w-[290px]"
          />
        </a>

        <nav className="hidden items-center gap-5 xl:gap-7 lg:flex" aria-label="Navegação principal">
          {NAV_LINKS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                className={`relative whitespace-nowrap py-1 text-[13px] font-medium transition-colors xl:text-sm ${
                  isActive ? 'text-brand-red' : 'text-slate-700 hover:text-brand-navy'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-brand-red"
                    aria-hidden="true"
                  />
                )}
              </a>
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-3 lg:flex">
          <Link
            to={user ? dashboardRoute : '/login'}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-brand-navy transition-colors hover:border-brand-navy hover:bg-slate-50"
          >
            <User className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{user ? 'Meu painel' : 'Entrar'}</span>
          </Link>
          <button
            type="button"
            onClick={onBuyClick}
            className="inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-transparent bg-gradient-to-b from-[#d91734] to-[#b50e28] px-5 text-sm font-semibold text-white shadow-sm shadow-brand-red/25 transition-all hover:brightness-105 active:scale-[0.98]"
          >
            Comprar Relatório
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
          aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 shadow-lg lg:hidden">
          <div className="flex flex-col space-y-2">
            {NAV_LINKS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  activeSection === item.id
                    ? 'bg-red-50 text-brand-red'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </a>
            ))}
            <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3">
              <Link
                to={user ? dashboardRoute : '/login'}
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-slate-300 px-4 text-sm font-semibold text-brand-navy"
              >
                <User className="h-4 w-4 shrink-0" />
                <span>{user ? 'Meu painel' : 'Entrar'}</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onBuyClick();
                }}
                className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full border border-transparent bg-brand-red px-4 text-sm font-semibold text-white"
              >
                Comprar Relatório
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
