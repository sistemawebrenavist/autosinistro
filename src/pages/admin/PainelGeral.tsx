import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { api } from '@/services/api';
import { formatCurrencyBrl, formatDateTimeBr } from '@/utils/masks';

interface DashboardResponse {
  financial: {
    grossRevenue: number;
    platformRevenue: number;
    partnerCommissions: number;
    payoutsPaid: number;
    payoutsPending: number;
    queryInternalCosts: number;
    avgQueryCost: number;
  };
  operational: {
    totalQueries: number;
    activeClients: number;
    pfClients: number;
    pjClients: number;
    prePaidClients: number;
    postPaidClients: number;
    activeWhiteLabels: number;
    activeReferrals: number;
    receivablesAmount: number;
  };
  recentActivities: Array<{
    id: string;
    createdAt: string;
    clientName: string;
    productName: string;
    amount: number;
    origin: string;
    status: string;
  }>;
}

const PERIOD_OPTIONS = [
  { id: 'this_month', label: 'Este mês' },
  { id: 'today', label: 'Hoje' },
  { id: 'yesterday', label: 'Ontem' },
  { id: '7d', label: 'Últimos 7 dias' },
  { id: '30d', label: 'Últimos 30 dias' },
  { id: 'last_month', label: 'Mês anterior' },
  { id: 'this_year', label: 'Este ano' },
];

export function PainelGeral() {
  const [period, setPeriod] = useState('this_month');

  const dashQuery = useQuery({
    queryKey: ['admin', 'dashboard', period],
    queryFn: async () => {
      const { data } = await api.get<{ dashboard: DashboardResponse }>('/api/admin/dashboard', {
        params: { period },
      });
      return data.dashboard;
    },
  });

  const d = dashQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Painel Geral</h1>
          <p className="mt-1 text-sm text-slate-600">
            Visão consolidada da operação comercial, financeira e de inteligência da AutoSinistros.
          </p>
        </div>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none"
        >
          {PERIOD_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* 4 Cartões Financeiros Principais */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Faturamento bruto</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyBrl(d?.financial.grossRevenue ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {d?.operational.totalQueries ?? 0} consultas no período
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Receita da plataforma</p>
          <p className="mt-2 text-2xl font-bold text-brand-navy tabular-nums">
            {formatCurrencyBrl(d?.financial.platformRevenue ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Participação líquida AutoSinistros</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Repasses aos parceiros</p>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">
            {formatCurrencyBrl(d?.financial.payoutsPending ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pendentes • Pagos: {formatCurrencyBrl(d?.financial.payoutsPaid ?? 0)}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-amber-900">Custo das consultas</p>
            <Lock className="h-3.5 w-3.5 text-amber-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyBrl(d?.financial.queryInternalCosts ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Média: {formatCurrencyBrl(d?.financial.avgQueryCost ?? 0)} / consulta
          </p>
        </div>
      </div>

      {/* Indicadores Operacionais */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'Clientes ativos', value: d?.operational.activeClients ?? 0 },
          {
            label: 'PF / PJ',
            value: `${d?.operational.pfClients ?? 0} / ${d?.operational.pjClients ?? 0}`,
          },
          {
            label: 'Pré / Pós-pago',
            value: `${d?.operational.prePaidClients ?? 0} / ${d?.operational.postPaidClients ?? 0}`,
          },
          {
            label: 'White Labels / Indicadores',
            value: `${d?.operational.activeWhiteLabels ?? 0} / ${d?.operational.activeReferrals ?? 0}`,
          },
          {
            label: 'Valores a receber',
            value: formatCurrencyBrl(d?.operational.receivablesAmount ?? 0),
          },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">{kpi.label}</p>
            <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Últimas Atividades */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base font-semibold text-slate-900">Últimas atividades</h2>
        </div>
        {!d?.recentActivities.length ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhuma consulta registrada neste período.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Data e hora</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Produto</th>
                  <th className="px-4 py-3">Origem</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {d.recentActivities.map((act) => (
                  <tr key={act.id}>
                    <td className="px-4 py-3 tabular-nums text-xs text-slate-600">
                      {formatDateTimeBr(act.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{act.clientName}</td>
                    <td className="px-4 py-3 text-slate-700">{act.productName}</td>
                    <td className="px-4 py-3 text-slate-600">{act.origin}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrencyBrl(act.amount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{act.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
