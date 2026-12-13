import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { api } from '@/services/api';
import { formatCurrencyBrl } from '@/utils/masks';

interface ProductionSummary {
  completed: number;
  error: number;
  cancelled: number;
  total: number;
  byProduct: Array<{
    productId: string;
    productName: string;
    count: number;
    revenue: number;
    internalCost: number;
  }>;
  byOrigin: Array<{
    origin: string;
    count: number;
    revenue: number;
  }>;
}

const ORIGIN_LABELS: Record<string, string> = {
  DIRECT: 'Venda Direta',
  WHITE_LABEL: 'White Label',
  REFERRAL_LINK: 'Link de Indicação',
  COUPON: 'Cupom de Desconto',
  API: 'Integração API',
};

export function Producao() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const prodQuery = useQuery({
    queryKey: ['admin', 'production', from, to],
    queryFn: async () => {
      const { data } = await api.get<{ production: ProductionSummary }>(
        '/api/admin/production/summary',
        { params: { ...(from ? { from } : {}), ...(to ? { to } : {}) } }
      );
      return data.production;
    },
  });

  const p = prodQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Produção</h1>
          <p className="mt-1 text-sm text-slate-600">
            Acompanhe o volume operacional de consultas por produto, canal de origem e situação.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          />
          <span className="text-xs text-slate-500">até</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Total de consultas</span>
            <Activity className="h-4 w-4 text-brand-navy" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{p?.total ?? 0}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Concluídas</span>
            <CheckCircle2 className="h-4 w-4 text-status-positive" />
          </div>
          <p className="mt-2 text-2xl font-bold text-status-positive tabular-nums">
            {p?.completed ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Com erro</span>
            <AlertTriangle className="h-4 w-4 text-status-warning" />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">{p?.error ?? 0}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Canceladas</span>
            <XCircle className="h-4 w-4 text-status-negative" />
          </div>
          <p className="mt-2 text-2xl font-bold text-status-negative tabular-nums">
            {p?.cancelled ?? 0}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Consultas por produto</h2>
          {!p?.byProduct.length ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Nenhuma consulta registrada no período selecionado.
            </p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={p.byProduct}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="productName" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Consultas" fill="#0b2a4a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">Produção por canal de origem</h2>
          {!p?.byOrigin.length ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Nenhum dado de origem registrado no período.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 text-sm">
              {p.byOrigin.map((item) => (
                <div key={item.origin} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {ORIGIN_LABELS[item.origin] || item.origin}
                    </p>
                    <p className="text-xs text-slate-500">{item.count} consultas</p>
                  </div>
                  <p className="font-semibold text-brand-navy tabular-nums">
                    {formatCurrencyBrl(item.revenue)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
