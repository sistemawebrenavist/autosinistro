import { Link, useNavigate } from 'react-router-dom';
import { CarFront, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useBrand } from '@/contexts/BrandContext';

export function PainelCliente() {
  const { user, logout } = useAuth();
  const { brand } = useBrand();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center">
            <img
              src={brand.logoUrl}
              alt={brand.siteName}
              className="h-10 w-auto max-w-[200px] object-contain"
            />
          </Link>
          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-slate-900">{user?.name}</p>
              <p className="text-[11px] text-slate-500">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login', { replace: true });
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-brand-red">
              <CarFront className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-brand-navy">Olá, {user?.name}!</h1>
              <p className="text-sm text-slate-600">
                Sua conta gratuita na {brand.siteName} está ativa e pronta para uso.
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-emerald-900">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>
              Em breve você poderá realizar recargas via Pix/Cartão e emitir relatórios veiculares e
              de crédito diretamente por aqui.
            </span>
          </div>

          <div className="mt-6">
            <Link
              to="/#planos"
              className="inline-flex items-center rounded-xl bg-brand-red px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-red-hover"
            >
              Ver planos e relatórios disponíveis
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
