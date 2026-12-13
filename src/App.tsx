import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AuthProvider, useAuth, UserRole } from '@/contexts/AuthContext';
import { BrandProvider } from '@/contexts/BrandContext';
import { AppShell } from '@/components/layout/AppShell';
import { LandingPage } from '@/pages/LandingPage';
import { Login } from '@/pages/Login';
import { Register } from '@/pages/Register';
import { PainelCliente } from '@/pages/PainelCliente';

// Super Admin (12 módulos consolidados)
import { PainelGeral } from '@/pages/admin/PainelGeral';
import { Clientes } from '@/pages/admin/Clientes';
import { WhiteLabels } from '@/pages/admin/WhiteLabels';
import { IndicacaoInfluenciadores } from '@/pages/admin/IndicacaoInfluenciadores';
import { ProdutosPrecos } from '@/pages/admin/ProdutosPrecos';
import { Financeiro } from '@/pages/admin/Financeiro';
import { Producao } from '@/pages/admin/Producao';
import { InteligenciaVeicular } from '@/pages/admin/InteligenciaVeicular';
import { RelatoriosExtratos } from '@/pages/admin/RelatoriosExtratos';
import { MarketingSuporte } from '@/pages/admin/MarketingSuporte';
import { Auditoria } from '@/pages/admin/Auditoria';
import { Configuracoes } from '@/pages/admin/Configuracoes';

// Painel do Parceiro — White Label / Indicador (10 módulos)
import { PainelControleParceiro } from '@/pages/partner/PainelControleParceiro';
import { MeusClientesParceiro } from '@/pages/partner/MeusClientesParceiro';
import { ProducaoParceiro } from '@/pages/partner/ProducaoParceiro';
import { InteligenciaParceiro } from '@/pages/partner/InteligenciaParceiro';
import { RelatoriosParceiro } from '@/pages/partner/RelatoriosParceiro';
import { FinanceiroParceiro } from '@/pages/partner/FinanceiroParceiro';
import { MarketingParceiro } from '@/pages/partner/MarketingParceiro';
import { MeuLinkParceiro } from '@/pages/partner/MeuLinkParceiro';
import { MinhaContaParceiro } from '@/pages/partner/MinhaContaParceiro';
import { SuporteParceiro } from '@/pages/partner/SuporteParceiro';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm text-slate-600">
        Carregando sua sessão...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    const dest =
      user.role === 'SUPER_ADMIN'
        ? '/admin/painel'
        : user.role === 'WHITE_LABEL_ADMIN' || user.role === 'REFERRAL_PARTNER'
          ? '/parceiro/painel'
          : '/cliente/painel';
    return <Navigate to={dest} replace />;
  }

  return <>{children}</>;
}

function RootRedirect() {
  return <LandingPage />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrandProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<Login />} />
              <Route path="/cadastro" element={<Register />} />
              <Route
                path="/cliente/painel"
                element={
                  <ProtectedRoute allowedRoles={['CLIENT_ADMIN', 'CLIENT_USER', 'SUPER_ADMIN']}>
                    <PainelCliente />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <AppShell mode="admin" />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="painel" replace />} />
                <Route path="painel" element={<PainelGeral />} />
                <Route path="clientes" element={<Clientes />} />
                <Route path="white-labels" element={<WhiteLabels />} />
                <Route path="indicacoes" element={<IndicacaoInfluenciadores />} />
                <Route path="produtos" element={<ProdutosPrecos />} />
                <Route path="financeiro" element={<Financeiro />} />
                <Route path="producao" element={<Producao />} />
                <Route path="inteligencia-veicular" element={<InteligenciaVeicular />} />
                <Route path="relatorios" element={<RelatoriosExtratos />} />
                <Route path="marketing-suporte" element={<MarketingSuporte />} />
                <Route path="auditoria" element={<Auditoria />} />
                <Route path="configuracoes" element={<Configuracoes />} />
              </Route>

              <Route
                path="/parceiro"
                element={
                  <ProtectedRoute allowedRoles={['WHITE_LABEL_ADMIN', 'REFERRAL_PARTNER']}>
                    <AppShell mode="partner" />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="painel" replace />} />
                <Route path="painel" element={<PainelControleParceiro />} />
                <Route path="clientes" element={<MeusClientesParceiro />} />
                <Route path="producao" element={<ProducaoParceiro />} />
                <Route path="inteligencia-veicular" element={<InteligenciaParceiro />} />
                <Route path="relatorios" element={<RelatoriosParceiro />} />
                <Route path="financeiro" element={<FinanceiroParceiro />} />
                <Route path="marketing" element={<MarketingParceiro />} />
                <Route path="meu-link" element={<MeuLinkParceiro />} />
                <Route path="minha-conta" element={<MinhaContaParceiro />} />
                <Route path="suporte" element={<SuporteParceiro />} />
              </Route>

              <Route path="*" element={<RootRedirect />} />
            </Routes>
          </BrowserRouter>
          <Toaster position="top-right" richColors closeButton />
        </AuthProvider>
      </BrandProvider>
    </QueryClientProvider>
  );
}

export default App;
