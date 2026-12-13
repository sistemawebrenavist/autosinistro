import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '@/services/api';
import { formatCurrencyBrl, formatDateTimeBr, formatPercentage } from '@/utils/masks';

interface PartnerDashboard {
  partner: {
    siteName?: string | null;
    artisticName?: string | null;
    responsibleName: string;
    type: string;
  };
  updatedAt: string;
  financial: {
    monthTotalGenerated: number;
    monthPartnerShare: number;
    availableBalance: number;
    totalPaid: number;
  };
  production: {
    monthQueries: number;
    totalClients: number;
    activeClients: number;
    newClientsMonth: number;
    creditQueries: number;
    vehicleQueries: number;
    referralQueries: number;
    whiteLabelQueries: number;
  };
  monthlySeries: Array<{
    month: string;
    queries: number;
    revenue: number;
    partnerShare: number;
  }>;
  funnel: {
    visits: number;
    signups: number;
    buyers: number;
    signupConversionPct: number;
    buyerConversionPct: number;
  };
}

export function PainelControleParceiro() {
  const [chartMetric, setChartMetric] = useState<'queries' | 'revenue' | 'partnerShare'>('queries');

  const query = useQuery({
    queryKey: ['partner', 'dashboard'],
    queryFn: async () => {
      const { data } = await api.get<{ dashboard: PartnerDashboard }>('/api/partner/dashboard');
      return data.dashboard;
    },
  });

  const d = query.data;
  const greetingName =
    d?.partner.siteName || d?.partner.artisticName || d?.partner.responsibleName || 'Parceiro';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Olá, {greetingName}!</h1>
          <p className="mt-1 text-sm text-slate-600">Bem-vindo ao seu painel de resultados.</p>
        </div>
        {d?.updatedAt && (
          <p className="text-xs text-slate-500">
            Última atualização: {formatDateTimeBr(d.updatedAt)}
          </p>
        )}
      </div>

      {/* 4 Cartões Financeiros do Parceiro (sem custo de API nem margem da plataforma) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total gerado no mês</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyBrl(d?.financial.monthTotalGenerated ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Minha participação</p>
          <p className="mt-2 text-2xl font-bold text-brand-navy tabular-nums">
            {formatCurrencyBrl(d?.financial.monthPartnerShare ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Saldo disponível</p>
          <p className="mt-2 text-2xl font-bold text-status-positive tabular-nums">
            {formatCurrencyBrl(d?.financial.availableBalance ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total recebido</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyBrl(d?.financial.totalPaid ?? 0)}
          </p>
        </div>
      </div>

      {/* Indicadores de Produção */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Consultas no mês', value: d?.production.monthQueries ?? 0 },
          { label: 'Clientes cadastrados', value: d?.production.totalClients ?? 0 },
          { label: 'Clientes novos no mês', value: d?.production.newClientsMonth ?? 0 },
          {
            label: 'Crédito / Veículos',
            value: `${d?.production.creditQueries ?? 0} / ${d?.production.vehicleQueries ?? 0}`,
          },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Produção mensal (últimos 6 meses)</h2>
            <div className="flex gap-1">
              {[
                { id: 'queries', label: 'Consultas' },
                { id: 'revenue', label: 'Faturamento' },
                { id: 'partnerShare', label: 'Participação' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChartMetric(m.id as typeof chartMetric)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                    chartMetric === m.id
                      ? 'bg-brand-navy text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d?.monthlySeries || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey={chartMetric} fill="#0b2a4a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Origem e conversão</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-600">Acessos pelo link / site</dt>
              <dd className="font-semibold tabular-nums text-slate-900">{d?.funnel.visits ?? 0}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Cadastros originados</dt>
              <dd className="font-semibold tabular-nums text-slate-900">{d?.funnel.signups ?? 0}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600">Clientes que consultaram</dt>
              <dd className="font-semibold tabular-nums text-status-positive">
                {d?.funnel.buyers ?? 0}
              </dd>
            </div>
            <div className="border-t border-slate-200 pt-3">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Conversão acessos → cadastros</span>
                <span className="font-semibold tabular-nums text-brand-navy">
                  {formatPercentage(d?.funnel.signupConversionPct ?? 0)}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between text-xs">
                <span className="text-slate-500">Conversão cadastros → compras</span>
                <span className="font-semibold tabular-nums text-status-positive">
                  {formatPercentage(d?.funnel.buyerConversionPct ?? 0)}
                </span>
              </div>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
