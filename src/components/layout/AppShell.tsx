import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  CarFront,
  ChevronDown,
  FileSpreadsheet,
  Headphones,
  Home,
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
  { to: '/admin/painel', label: 'Painel Geral', icon: Home },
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
  { to: '/parceiro/suporte', label: 'Suporte / Atendimento', icon: Headphones },
];

function getInitials(name?: string | null, fallback = 'AD'): string {
  if (!name) return fallback;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return fallback;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell({ mode }: { mode: 'admin' | 'partner' }) {
  const { user, logout } = useAuth();
  const { brand } = useBrand();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const isAdmin = mode === 'admin';
  const navItems = isAdmin ? ADMIN_NAV : PARTNER_NAV;
  const roleSubtitle = isAdmin
    ? 'Super Admin'
    : user?.role === 'REFERRAL_PARTNER'
      ? 'Parceiro Indicador'
      : 'Parceiro White Label';

  const handleConfirmLogout = () => {
    logout();
    setLogoutModalOpen(false);
    navigate('/login', { replace: true });
  };

  const renderSidebarContent = () => {
    if (isAdmin) {
      return (
        <div className="flex h-full flex-col bg-[#10203D] text-white">
          <div className="flex items-center justify-between px-4 py-3 lg:hidden">
            <span className="text-xs font-semibold uppercase tracking-wider text-white/70">Menu Admin</span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg p-1.5 text-white/80 hover:bg-white/10"
              aria-label="Fechar menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3" aria-label="Menu administrativo">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-[#D41724] text-white shadow-sm'
                        : 'text-slate-200/85 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Card institucional no rodapé da sidebar (Foto 1) */}
          <div className="p-3">
            <div className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0B172E] p-3.5">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#D41724] text-white">
                  <Home className="h-3.5 w-3.5" />
                </span>
                <span className="text-xs font-bold tracking-tight text-white">{brand.siteName}</span>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
                Mais inteligência para o seu negócio.
              </p>
              <svg
                viewBox="0 0 180 34"
                className="mt-2.5 h-6 w-full text-[#D41724]"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M8 26 C34 24, 52 10, 92 10 C124 10, 146 18, 172 22"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M28 28 C58 26, 84 18, 134 19 C150 19, 162 23, 170 26"
                  stroke="#38BDF8"
                  strokeOpacity="0.45"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white/85 transition-colors hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sair do sistema</span>
            </button>
          </div>
        </div>
      );
    }

    // Sidebar clara do Painel do Parceiro (Foto 2)
    return (
      <div className="flex h-full flex-col border-r border-slate-200/90 bg-white text-slate-800">
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 lg:hidden">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Menu Parceiro</span>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
            aria-label="Fechar menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu do parceiro">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[#D41724] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Card promocional Marketing no rodapé da sidebar do Parceiro (Foto 2) */}
        <div className="p-3">
          <div className="rounded-xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white p-3.5 text-center shadow-sm">
            <img
              src="/landing/hero-report-volvo.png"
              alt="Materiais de divulgação"
              className="mx-auto h-20 w-auto object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <p className="mt-2 text-sm font-bold leading-snug text-[#10203D]">
              Divulgue e ganhe mais consultas!
            </p>
            <Link
              to="/parceiro/marketing"
              onClick={() => setMobileOpen(false)}
              className="mt-3 block w-full rounded-lg bg-[#D41724] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#B8131E]"
            >
              Acessar Marketing
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setLogoutModalOpen(true)}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sair do sistema</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F1F5F9]">
      {/* Barra superior full-width (Foto 1 e Foto 2) */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to={isAdmin ? '/admin/painel' : '/parceiro/painel'} className="flex items-center gap-3">
            <img
              src={brand.logoUrl || '/logo-autosinistros.png'}
              alt={brand.siteName}
              className="h-10 w-auto max-w-[180px] object-contain"
            />
          </Link>

          {!isAdmin && (
            <span className="hidden rounded-md bg-[#D41724] px-3 py-1 text-xs font-semibold text-white shadow-sm sm:inline-flex">
              Painel do Parceiro
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Link
            to={isAdmin ? '/admin/marketing-suporte' : '/parceiro/suporte'}
            className="relative rounded-full p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="Notificações e atendimento"
            title="Atendimento e notificações"
          >
            <Bell className="h-5 w-5" />
          </Link>

          <div className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((v) => !v)}
              className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-slate-100"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#D41724] text-xs font-bold text-white shadow-sm">
                {getInitials(user?.name, isAdmin ? 'AD' : 'P')}
              </span>
              <div className="hidden text-left sm:block">
                <p className="max-w-[150px] truncate text-xs font-bold text-slate-900">
                  {user?.name || (isAdmin ? 'Administrador' : 'Parceiro')}
                </p>
                <p className="text-[11px] text-slate-500">{roleSubtitle}</p>
              </div>
              <ChevronDown className="h-4 w-4 text-slate-400" />
            </button>

            {userMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
                <div className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg">
                  <div className="border-b border-slate-100 px-3.5 py-2">
                    <p className="truncate text-xs font-semibold text-slate-900">{user?.name}</p>
                    <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                  </div>
                  <Link
                    to={isAdmin ? '/admin/configuracoes' : '/parceiro/minha-conta'}
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Settings className="h-3.5 w-3.5 text-slate-400" />
                    <span>{isAdmin ? 'Configurações' : 'Minha Conta'}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      setLogoutModalOpen(true);
                    }}
                    className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-[#D41724] hover:bg-red-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sair do sistema</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Corpo: Sidebar + Conteúdo Principal */}
      <div className="flex min-h-[calc(100vh-4rem)] flex-1">
        <aside className="hidden w-60 shrink-0 lg:block">{renderSidebarContent()}</aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-50 w-64 max-w-[85vw]">{renderSidebarContent()}</aside>
          </div>
        )}

        <main className="min-w-0 flex-1 p-4 lg:p-6">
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
