import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Building2,
  CarFront,
  FileSpreadsheet,
  Headphones,
  LayoutDashboard,
  Link2,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Settings,
  ShieldCheck,
  UserCircle2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useBrand } from '@/contexts/BrandContext';
import { ConfirmModal } from '@/components/ui/ConfirmModal';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV: NavItem[] = [
  { to: '/admin/painel', label: 'Painel Geral', icon: LayoutDashboard },
  { to: '/admin/clientes', label: 'Clientes', icon: Users },
  { to: '/admin/white-labels', label: 'White Labels', icon: Building2 },
  { to: '/admin/indicacoes', label: 'Indicação e Influenciadores', icon: Megaphone },
  { to: '/admin/produtos', label: 'Produtos e Preços', icon: Package },
  { to: '/admin/financeiro', label: 'Financeiro', icon: Wallet },
  { to: '/admin/producao', label: 'Produção', icon: Activity },
  { to: '/admin/inteligencia-veicular', label: 'Inteligência Veicular', icon: CarFront },
  { to: '/admin/relatorios', label: 'Relatórios e Extratos', icon: FileSpreadsheet },
  { to: '/admin/marketing-suporte', label: 'Marketing e Suporte', icon: Headphones },
  { to: '/admin/auditoria', label: 'Auditoria', icon: ShieldCheck },
  { to: '/admin/configuracoes', label: 'Configurações', icon: Settings },
];

const PARTNER_NAV: NavItem[] = [
  { to: '/parceiro/painel', label: 'Painel de Controle', icon: LayoutDashboard },
  { to: '/parceiro/clientes', label: 'Meus Clientes', icon: Users },
  { to: '/parceiro/producao', label: 'Produção e Consultas', icon: Activity },
  { to: '/parceiro/inteligencia-veicular', label: 'Inteligência Veicular', icon: CarFront },
  { to: '/parceiro/relatorios', label: 'Relatórios', icon: BarChart3 },
  { to: '/parceiro/financeiro', label: 'Financeiro', icon: Wallet },
  { to: '/parceiro/marketing', label: 'Marketing', icon: Megaphone },
  { to: '/parceiro/meu-link', label: 'Meu Link de Indicação', icon: Link2 },
  { to: '/parceiro/minha-conta', label: 'Minha Conta', icon: UserCircle2 },
  { to: '/parceiro/suporte', label: 'Suporte e Atendimento', icon: Headphones },
];

export function AppShell({ mode }: { mode: 'admin' | 'partner' }) {
  const { user, logout } = useAuth();
  const { brand } = useBrand();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const navItems = mode === 'admin' ? ADMIN_NAV : PARTNER_NAV;

  const handleConfirmLogout = () => {
    logout();
    setLogoutModalOpen(false);
    navigate('/login', { replace: true });
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-brand-navy text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex h-10 items-center justify-center rounded-lg bg-white px-2.5 py-1.5">
            <img
              src={brand.logoUrl}
              alt={brand.siteName}
              className="h-7 w-auto max-w-[140px] object-contain"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 lg:hidden"
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-white/60">
        {mode === 'admin' ? 'Administração Geral' : 'Área do Parceiro'}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="Menu principal">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-red text-white shadow-sm'
                    : 'text-white/85 hover:bg-brand-navy-hover hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="mb-2 rounded-lg bg-white/5 px-3 py-2">
          <p className="truncate text-xs font-semibold text-white">{user?.name}</p>
          <p className="truncate text-[11px] text-white/70">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => setLogoutModalOpen(true)}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white/90 transition-colors hover:bg-white/10"
        >
          <LogOut className="h-4 w-4" />
          <span>Sair do sistema</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 lg:block">{renderSidebarContent()}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw]">{renderSidebarContent()}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold text-slate-900">
              {mode === 'admin' ? `${brand.siteName} — Super Administrador` : `${brand.siteName} — Painel do Parceiro`}
            </span>
          </div>
          <div className="text-xs text-slate-500">
            {mode === 'admin' ? 'Controle central da operação' : 'Operação comercial e resultados'}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>

      <ConfirmModal
        open={logoutModalOpen}
        onOpenChange={setLogoutModalOpen}
        title="Deseja sair da sua conta?"
        description="Sua sessão atual será encerrada e você precisará informar e-mail e senha para entrar novamente."
        confirmLabel="Sair agora"
        variant="primary"
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
}
