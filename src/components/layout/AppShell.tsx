import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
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
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_NAV: NavItem[] = [
  {
    to: '/admin/painel',
    label: 'Painel Geral',
    title: 'Painel Geral',
    subtitle: 'Acompanhe o desempenho da plataforma e o resultado do seu negócio.',
    icon: Home,
  },
  {
    to: '/admin/clientes',
    label: 'Clientes',
    title: 'Clientes',
    subtitle: 'Administre clientes Pessoa Física e Jurídica nas modalidades pré-pago e pós-pago.',
    icon: Users,
  },
  {
    to: '/admin/white-labels',
    label: 'White Labels',
    title: 'White Labels',
    subtitle: 'Cadastre e administre operações parceiras com domínio próprio, identidade visual e participação individual.',
    icon: Building2,
  },
  {
    to: '/admin/indicacoes',
    label: 'Indicação e Influenciadores',
    title: 'Indicação e Influenciadores',
    subtitle: 'Gerencie influenciadores, canais de divulgação, fila de aprovação, cupons e links exclusivos.',
    icon: Megaphone,
  },
  {
    to: '/admin/produtos',
    label: 'Produtos e Preços',
    title: 'Produtos e Preços',
    subtitle: 'Administre os produtos oficiais, custos confidenciais de fornecedores e regras de margem.',
    icon: Package,
  },
  {
    to: '/admin/financeiro',
    label: 'Financeiro',
    title: 'Financeiro',
    subtitle: 'Centralize faturamento, recebimentos, faturas pós-pagas, custos de fornecedores e repasses aos parceiros.',
    icon: Wallet,
  },
  {
    to: '/admin/producao',
    label: 'Produção',
    title: 'Produção',
    subtitle: 'Acompanhe o volume operacional de consultas por produto, canal de origem e situação.',
    icon: Activity,
  },
  {
    to: '/admin/inteligencia-veicular',
    label: 'Inteligência Veicular',
    title: 'Inteligência Veicular',
    subtitle: 'Estatísticas agregadas de ocorrências, marcas, modelos, anos e distribuição geográfica da plataforma.',
    icon: CarFront,
  },
  {
    to: '/admin/relatorios',
    label: 'Relatórios e Extratos',
    title: 'Relatórios e Extratos',
    subtitle: 'Consulte o extrato detalhado das operações e exporte relatórios gerenciais em PDF e Excel.',
    icon: FileSpreadsheet,
  },
  {
    to: '/admin/marketing-suporte',
    label: 'Marketing e Suporte',
    title: 'Marketing e Suporte',
    subtitle: 'Gerencie a galeria de divulgação dos parceiros, responda chamados e mantenha as dúvidas frequentes.',
    icon: Headphones,
  },
  {
    to: '/admin/auditoria',
    label: 'Auditoria',
    title: 'Auditoria',
    subtitle: 'Registro protegido e imutável das operações administrativas, comerciais e financeiras.',
    icon: ShieldCheck,
  },
  {
    to: '/admin/configuracoes',
    label: 'Configurações',
    title: 'Configurações',
    subtitle: 'Parâmetros institucionais, meios de pagamento (InfinitePay) e perfis de acesso.',
    icon: Settings,
  },
];

const PARTNER_NAV: NavItem[] = [
  {
    to: '/parceiro/painel',
    label: 'Painel de Controle',
    title: 'Painel de Controle',
    subtitle: 'Acompanhe os resultados da sua operação em tempo real.',
    icon: LayoutDashboard,
  },
  {
    to: '/parceiro/clientes',
    label: 'Meus Clientes',
    title: 'Meus Clientes',
    subtitle: 'Clientes vinculados à sua operação com documentos protegidos por privacidade.',
    icon: Users,
  },
  {
    to: '/parceiro/producao',
    label: 'Produção e Consultas',
    title: 'Produção e Consultas',
    subtitle: 'Acompanhe cada consulta realizada pela sua operação e exporte em PDF ou Excel.',
    icon: Activity,
  },
  {
    to: '/parceiro/inteligencia-veicular',
    label: 'Inteligência Veicular',
    title: 'Inteligência Veicular e Geográfica',
    subtitle: 'Conheça o perfil dos veículos pesquisados pelos seus clientes, ocorrências e distribuição por estado.',
    icon: CarFront,
  },
  {
    to: '/parceiro/relatorios',
    label: 'Relatórios',
    title: 'Relatórios',
    subtitle: 'Consulte e exporte relatórios da sua produção comercial em PDF e Excel.',
    icon: BarChart3,
  },
  {
    to: '/parceiro/financeiro',
    label: 'Financeiro',
    title: 'Financeiro',
    subtitle: 'Acompanhe seus ganhos, extrato financeiro e solicite o recebimento do seu saldo disponível.',
    icon: Wallet,
  },
  {
    to: '/parceiro/marketing',
    label: 'Marketing',
    title: 'Marketing',
    subtitle: 'Materiais prontos para divulgar sua operação e conquistar novos clientes.',
    icon: Megaphone,
  },
  {
    to: '/parceiro/meu-link',
    label: 'Meu Link de Indicação',
    title: 'Meu Link de Indicação',
    subtitle: 'Compartilhe seu endereço exclusivo e acompanhe acessos, cadastros e resultados financeiros.',
    icon: Link2,
  },
  {
    to: '/parceiro/minha-conta',
    label: 'Minha Conta',
    title: 'Minha Conta',
    subtitle: 'Mantenha seus dados cadastrais, conta bancária/Pix e segurança sempre atualizados.',
    icon: UserCircle2,
  },
  {
    to: '/parceiro/suporte',
    label: 'Suporte / Atendimento',
    title: 'Suporte e Atendimento',
    subtitle: 'Abra chamados com a equipe AutoSinistros, acompanhe o andamento e consulte dúvidas frequentes.',
    icon: Headphones,
  },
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
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const isAdmin = mode === 'admin';
  const navItems = isAdmin ? ADMIN_NAV : PARTNER_NAV;
  const activeNav =
    navItems.find((item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)) ||
    navItems[0];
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
      {/* Barra superior full-width com título dinâmico da seção ativa */}
      <header className="sticky top-0 z-30 flex h-16 items-center border-b border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        {/* Coluna da Logo alinhada à largura da sidebar (w-60) no desktop */}
        <div className="flex shrink-0 items-center gap-3 px-4 lg:w-60 lg:border-r lg:border-slate-100">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to={isAdmin ? '/admin/painel' : '/parceiro/painel'} className="flex items-center gap-2.5">
            <img
              src={brand.logoUrl || '/logo-autosinistros.png'}
              alt={brand.siteName}
              className="h-10 w-auto max-w-[168px] object-contain"
            />
          </Link>
        </div>

        {/* Área central do Navbar: Título + Subtítulo da rota ativa + Ações do usuário */}
        <div className="flex min-w-0 flex-1 items-center justify-between gap-4 px-4 lg:px-6">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-base font-bold tracking-tight text-[#10203D] sm:text-lg">
                {activeNav.title}
              </h1>
              {!isAdmin && (
                <span className="hidden shrink-0 rounded-md bg-[#D41724] px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-sm md:inline-flex">
                  Painel do Parceiro
                </span>
              )}
            </div>
            <p className="hidden truncate text-xs text-slate-500 sm:block">{activeNav.subtitle}</p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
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
