import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Coins,
  Download,
  Eye,
  FileText,
  Landmark,
  Lock,
  Search,
  Store,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { useBrand } from '@/contexts/BrandContext';
import { BrazilMapChart } from '@/components/charts/BrazilMapChart';
import { exportInstitutionalPdf } from '@/utils/exporters';
import { formatCurrencyBrl, formatDateTimeBr } from '@/utils/masks';

interface AdminDashboardResponse {
  alertsCount: number;
  financial: {
    grossRevenue: number;
    platformRevenue: number;
    partnerCommissions: number;
    payoutsPaid: number;
    payoutsPending: number;
    queryInternalCosts: number;
    avgQueryCost: number;
  };
  trends: {
    grossRevenuePct: number | null;
    platformRevenuePct: number | null;
    partnerCommissionsPct: number | null;
    internalCostPct: number | null;
    totalQueriesPct: number | null;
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
  charts: {
    revenueSeries: Array<{
      label: string;
      dailyRevenue: number;
      cumulativeRevenue: number;
    }>;
    queriesByProduct: Array<{
      productId: string;
      name: string;
      category: string;
      count: number;
      percentage: number;
    }>;
    whiteLabelProduction: Array<{
      partnerId: string;
      name: string;
      queries: number;
      revenue: number;
      percentage: number;
    }>;
    financialShare: {
      totalRevenue: number;
      platformAmount: number;
      partnerAmount: number;
      platformPct: number;
      partnerPct: number;
    };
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
  intelligence: {
    totalQueries: number;
    totalDistinctVehicles: number;
    occurrences: Array<{ category: string; count: number; percentage: number }>;
    topModels: Array<{ brand: string; model: string; year: number | null; count: number; percentage: number }>;
    byState: Array<{ state: string; queries: number; distinctVehicles: number; percentage: number }>;
  };
}

const PERIOD_OPTIONS = [
  { id: '30d', label: 'Últimos 30 dias' },
  { id: 'this_month', label: 'Este mês' },
  { id: 'today', label: 'Hoje' },
  { id: 'yesterday', label: 'Ontem' },
  { id: '7d', label: 'Últimos 7 dias' },
  { id: 'last_month', label: 'Mês anterior' },
  { id: 'this_year', label: 'Este ano' },
];

const CATEGORY_OPTIONS = [
  { id: '', label: 'Todos' },
  { id: 'VEHICLE_COMPLETE', label: 'Relatório Completo' },
  { id: 'VEHICLE_ESSENTIAL', label: 'Relatório Essencial' },
  { id: 'CREDIT_PF', label: 'Crédito PF' },
  { id: 'CREDIT_PJ', label: 'Crédito PJ' },
];

const ORIGIN_OPTIONS = [
  { id: '', label: 'Todos' },
  { id: 'DIRECT', label: 'Venda Direta' },
  { id: 'WHITE_LABEL', label: 'White Label' },
  { id: 'REFERRAL_LINK', label: 'Link de Indicação' },
  { id: 'COUPON', label: 'Cupom' },
  { id: 'API', label: 'Integração API' },
];

const PRODUCT_COLORS = ['#2563EB', '#D41724', '#16A34A', '#7C3AED', '#F59E0B', '#0891B2'];

const OCCURRENCE_META: Record<string, { label: string; dotColor: string }> = {
  LEILAO: { label: 'Leilão', dotColor: '#D41724' },
  PERDA_TOTAL: { label: 'Perda Total', dotColor: '#EA580C' },
  ROUBO_FURTO: { label: 'Roubo e Furto', dotColor: '#2563EB' },
  ACIDENTE_COLISAO: { label: 'Acidente / Colisão', dotColor: '#0F172A' },
  ALAGAMENTO: { label: 'Alagamento', dotColor: '#0284C7' },
  RECUPERADO: { label: 'Recuperado', dotColor: '#16A34A' },
  OUTRAS: { label: 'Outras', dotColor: '#64748B' },
};

function TrendBadge({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) return null;
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-xs font-semibold tabular-nums ${
        positive ? 'text-emerald-600' : 'text-red-600'
      }`}
    >
      {positive ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
      {Math.abs(value).toFixed(1).replace('.', ',')}%
    </span>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'COMPLETED') {
    return (
      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
        Concluída
      </span>
    );
  }
  if (status === 'ERROR') {
    return (
      <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
        Erro
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
      Cancelada
    </span>
  );
}

export function PainelGeral() {
  const { brand } = useBrand();
  const [period, setPeriod] = useState('30d');
  const [category, setCategory] = useState('');
  const [origin, setOrigin] = useState('');
  const [occurrenceTab, setOccurrenceTab] = useState<'vehicles' | 'occurrences'>('vehicles');

  const dashQuery = useQuery({
    queryKey: ['admin', 'dashboard', period, category, origin],
    queryFn: async () => {
      const { data } = await api.get<{ dashboard: AdminDashboardResponse }>('/api/admin/dashboard', {
        params: {
          period,
          ...(category ? { category } : {}),
          ...(origin ? { origin } : {}),
        },
      });
      return data.dashboard;
    },
  });

  const d = dashQuery.data;
  const periodLabel = PERIOD_OPTIONS.find((p) => p.id === period)?.label || 'Período selecionado';

  const productDonutData = d?.charts.queriesByProduct || [];
  const shareDonutData = [
    { name: 'Plataforma', value: d?.charts.financialShare.platformAmount || 0, color: '#D41724' },
    { name: 'Parceiros', value: d?.charts.financialShare.partnerAmount || 0, color: '#10203D' },
  ];
  const hasShareData = shareDonutData.some((s) => s.value > 0);

  const statesTop = (d?.intelligence.byState || []).slice(0, 5);
  const statesRestPct = Math.max(
    0,
    Number(
      (
        100 -
        statesTop.reduce((acc, s) => acc + s.percentage, 0)
      ).toFixed(1)
    )
  );

  const handleExportSummaryPdf = () => {
    if (!d) {
      toast.error('Aguarde o carregamento dos dados para gerar o relatório.');
      return;
    }

    exportInstitutionalPdf({
      brandName: brand.siteName,
      reportTitle: 'Relatório Executivo — Painel Geral Super Admin',
      periodLabel,
      scopeLabel: `Tipo: ${CATEGORY_OPTIONS.find((c) => c.id === category)?.label || 'Todos'} | Origem: ${
        ORIGIN_OPTIONS.find((o) => o.id === origin)?.label || 'Todos'
      }`,
      summaryHighlight: `Faturamento: ${formatCurrencyBrl(d.financial.grossRevenue)} | Receita Plataforma: ${formatCurrencyBrl(
        d.financial.platformRevenue
      )} | Consultas: ${d.operational.totalQueries.toLocaleString('pt-BR')}`,
      headers: ['Data / Hora', 'Cliente', 'Produto', 'Origem', 'Valor', 'Situação'],
      rows: d.recentActivities.map((act) => [
        formatDateTimeBr(act.createdAt),
        act.clientName,
        act.productName,
        act.origin,
        formatCurrencyBrl(act.amount),
        act.status === 'COMPLETED' ? 'Concluída' : act.status,
      ]),
      filename: `autosinistros-painel-geral-${period}.pdf`,
    });
    toast.success('Relatório PDF gerado com sucesso.');
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho + Seletor de Período (Foto 1) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#10203D]">Painel Geral</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Acompanhe o desempenho da plataforma e o resultado do seu negócio.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
          <Calendar className="h-4 w-4 text-slate-500" />
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            aria-label="Selecionar período do painel"
            className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Linha 1: 4 Cards Financeiros Principais (Foto 1) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D41724] text-white shadow-sm">
              <Coins className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">Faturamento do período</p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <p className="truncate text-xl font-bold tabular-nums text-[#10203D]">
                  {formatCurrencyBrl(d?.financial.grossRevenue ?? 0)}
                </p>
                <TrendBadge value={d?.trends.grossRevenuePct} />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Receita bruta</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Landmark className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">Receita da plataforma</p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <p className="truncate text-xl font-bold tabular-nums text-[#10203D]">
                  {formatCurrencyBrl(d?.financial.platformRevenue ?? 0)}
                </p>
                <TrendBadge value={d?.trends.platformRevenuePct} />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                Sua participação ({d?.charts.financialShare.platformPct ?? 0}%)
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">Repasses aos parceiros</p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <p className="truncate text-xl font-bold tabular-nums text-[#10203D]">
                  {formatCurrencyBrl(d?.financial.partnerCommissions ?? 0)}
                </p>
                <TrendBadge value={d?.trends.partnerCommissionsPct} />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">White labels e influenciadores</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white shadow-sm">
              <Lock className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">Custo das consultas</p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <p className="truncate text-xl font-bold tabular-nums text-[#10203D]">
                  {formatCurrencyBrl(d?.financial.queryInternalCosts ?? 0)}
                </p>
                <TrendBadge value={d?.trends.internalCostPct} />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Fornecedores / bases de dados</p>
            </div>
          </div>
        </div>
      </div>

      {/* Linha 2: 4 Cards Operacionais (Foto 1) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E11D48] text-white shadow-sm">
              <Search className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">Consultas realizadas</p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <p className="text-xl font-bold tabular-nums text-[#10203D]">
                  {(d?.operational.totalQueries ?? 0).toLocaleString('pt-BR')}
                </p>
                <TrendBadge value={d?.trends.totalQueriesPct} />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">Total no período</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#10203D] text-white shadow-sm">
              <UserCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">Clientes ativos</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#10203D]">
                {(d?.operational.activeClients ?? 0).toLocaleString('pt-BR')}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                PF ({d?.operational.pfClients ?? 0}) e PJ ({d?.operational.pjClients ?? 0})
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
              <Store className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">White labels ativos</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#10203D]">
                {(d?.operational.activeWhiteLabels ?? 0).toLocaleString('pt-BR')}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Parceiros comerciais • Indicadores: {d?.operational.activeReferrals ?? 0}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <Wallet className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500">Valores a receber</p>
              <p className="mt-1 truncate text-xl font-bold tabular-nums text-[#10203D]">
                {formatCurrencyBrl(d?.operational.receivablesAmount ?? 0)}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Faturas em aberto</p>
            </div>
          </div>
        </div>
      </div>

      {/* Linha 3: 4 Gráficos Analíticos (Foto 1) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-12">
        {/* Faturamento (Diário + Acumulado) */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] 2xl:col-span-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#10203D]">Faturamento</h2>
            <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#D41724]" /> Diário
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#10203D]" /> Acumulado
              </span>
            </div>
          </div>
          <div className="h-52">
            {d?.charts.revenueSeries.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={d.charts.revenueSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#64748B' }} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 10, fill: '#64748B' }} width={48} />
                  <Tooltip
                    formatter={(val: number, name: string) => [
                      formatCurrencyBrl(val),
                      name === 'dailyRevenue' ? 'Diário' : 'Acumulado',
                    ]}
                  />
                  <Bar dataKey="dailyRevenue" fill="#D41724" radius={[3, 3, 0, 0]} maxBarSize={14} />
                  <Line
                    type="monotone"
                    dataKey="cumulativeRevenue"
                    stroke="#10203D"
                    strokeWidth={2}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                Sem movimentação de faturamento no período.
              </div>
            )}
          </div>
        </div>

        {/* Consultas por Produto */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] 2xl:col-span-3">
          <h2 className="mb-3 text-sm font-bold text-[#10203D]">Consultas por Produto</h2>
          {productDonutData.length > 0 ? (
            <div className="flex h-52 items-center gap-2">
              <div className="relative h-44 w-40 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={productDonutData}
                      dataKey="count"
                      nameKey="name"
                      innerRadius={44}
                      outerRadius={64}
                      paddingAngle={2}
                    >
                      {productDonutData.map((entry, idx) => (
                        <Cell key={entry.productId} fill={PRODUCT_COLORS[idx % PRODUCT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => [`${val} consultas`, 'Volume']} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-base font-bold tabular-nums text-[#10203D]">
                    {(d?.operational.totalQueries ?? 0).toLocaleString('pt-BR')}
                  </span>
                  <span className="text-[10px] text-slate-500">consultas</span>
                </div>
              </div>
              <ul className="min-w-0 flex-1 space-y-2 text-[11px]">
                {productDonutData.slice(0, 4).map((p, idx) => (
                  <li key={p.productId} className="flex items-start gap-2">
                    <span
                      className="mt-1 h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: PRODUCT_COLORS[idx % PRODUCT_COLORS.length] }}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-800">{p.name}</p>
                      <p className="tabular-nums text-slate-500">
                        {p.percentage}% ({p.count.toLocaleString('pt-BR')})
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="flex h-52 items-center justify-center text-center text-xs text-slate-400">
              Nenhuma consulta concluída no período.
            </div>
          )}
        </div>

        {/* Produção dos White Labels */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] 2xl:col-span-3">
          <h2 className="mb-3 text-sm font-bold text-[#10203D]">Produção dos White Labels</h2>
          {d?.charts.whiteLabelProduction.length ? (
            <div className="space-y-3 pt-1">
              {d.charts.whiteLabelProduction.map((wl) => (
                <div key={wl.partnerId}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="truncate font-medium text-slate-700">{wl.name}</span>
                    <span className="ml-2 font-bold tabular-nums text-[#10203D]">
                      {wl.queries.toLocaleString('pt-BR')}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#D41724]"
                      style={{ width: `${Math.max(6, wl.percentage)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-52 items-center justify-center text-center text-xs text-slate-400">
              Nenhuma produção de White Label registrada no período.
            </div>
          )}
        </div>

        {/* Participação Financeira */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] 2xl:col-span-2">
          <h2 className="mb-2 text-sm font-bold text-[#10203D]">Participação Financeira</h2>
          <div className="flex flex-col items-center justify-between">
            <div className="relative h-36 w-36">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      hasShareData
                        ? shareDonutData
                        : [{ name: 'Sem movimentação', value: 1, color: '#E2E8F0' }]
                    }
                    dataKey="value"
                    innerRadius={42}
                    outerRadius={60}
                    startAngle={90}
                    endAngle={-270}
                  >
                    {(hasShareData
                      ? shareDonutData
                      : [{ name: 'Sem movimentação', value: 1, color: '#E2E8F0' }]
                    ).map((s) => (
                      <Cell key={s.name} fill={s.color} />
                    ))}
                  </Pie>
                  {hasShareData && (
                    <Tooltip formatter={(val: number) => [formatCurrencyBrl(val), 'Valor']} />
                  )}
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
                <span className="text-xs font-bold tabular-nums text-[#10203D]">
                  {formatCurrencyBrl(d?.charts.financialShare.totalRevenue ?? 0)}
                </span>
                <span className="text-[10px] text-slate-400">faturamento</span>
              </div>
            </div>
            <div className="mt-2 w-full space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D41724]" /> Plataforma
                </span>
                <span className="font-bold tabular-nums text-[#10203D]">
                  {d?.charts.financialShare.platformPct ?? 0}%
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#10203D]" /> Parceiros
                </span>
                <span className="font-bold tabular-nums text-[#10203D]">
                  {d?.charts.financialShare.partnerPct ?? 0}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Linha 4: 4 Widgets Operacionais e Inteligência (Foto 1) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-12">
        {/* Últimas Atividades */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] 2xl:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#10203D]">Últimas Atividades</h2>
            <Link
              to="/admin/producao"
              className="text-xs font-semibold text-[#10203D] hover:text-[#D41724]"
            >
              Ver todas →
            </Link>
          </div>
          {!d?.recentActivities.length ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Nenhuma consulta registrada neste período.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                  <tr>
                    <th className="pb-2 pr-2">Data/Hora</th>
                    <th className="pb-2 pr-2">Cliente</th>
                    <th className="pb-2 pr-2">Produto</th>
                    <th className="pb-2 pr-2 text-right">Valor</th>
                    <th className="pb-2 pr-2">Status</th>
                    <th className="pb-2 text-center">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {d.recentActivities.slice(0, 6).map((act) => (
                    <tr key={act.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap py-2.5 pr-2 tabular-nums text-[11px] text-slate-500">
                        {formatDateTimeBr(act.createdAt)}
                      </td>
                      <td className="max-w-[120px] truncate py-2.5 pr-2 font-medium text-slate-800">
                        {act.clientName}
                      </td>
                      <td className="max-w-[120px] truncate py-2.5 pr-2 text-slate-600">
                        {act.productName}
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-2 text-right font-semibold tabular-nums text-slate-900">
                        {formatCurrencyBrl(act.amount)}
                      </td>
                      <td className="py-2.5 pr-2">
                        <StatusBadge status={act.status} />
                      </td>
                      <td className="py-2.5 text-center">
                        <Link
                          to="/admin/producao"
                          className="inline-flex rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#10203D]"
                          title="Ver detalhes na Produção"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Resumo por Ocorrência */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] 2xl:col-span-2">
          <h2 className="mb-2.5 text-sm font-bold text-[#10203D]">Resumo por Ocorrência</h2>
          <div className="mb-3 grid grid-cols-2 rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setOccurrenceTab('vehicles')}
              className={`rounded-md py-1 transition-colors ${
                occurrenceTab === 'vehicles' ? 'bg-[#D41724] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Veículos
            </button>
            <button
              type="button"
              onClick={() => setOccurrenceTab('occurrences')}
              className={`rounded-md py-1 transition-colors ${
                occurrenceTab === 'occurrences' ? 'bg-[#D41724] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Ocorrências
            </button>
          </div>

          <ul className="space-y-2 text-xs">
            {(d?.intelligence.occurrences || []).map((occ) => {
              const meta = OCCURRENCE_META[occ.category] || { label: occ.category, dotColor: '#64748B' };
              return (
                <li key={occ.category} className="flex items-center justify-between gap-1">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-700">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: meta.dotColor }}
                    />
                    <span className="truncate">{meta.label}</span>
                  </span>
                  <span className="whitespace-nowrap tabular-nums text-[11px] text-slate-600">
                    <strong className="font-semibold text-slate-900">
                      {occ.count.toLocaleString('pt-BR')}
                    </strong>{' '}
                    <span className="text-slate-400">{occ.percentage}%</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Veículos Mais Consultados */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] 2xl:col-span-2">
          <h2 className="mb-3 text-sm font-bold text-[#10203D]">Veículos Mais Consultados</h2>
          {d?.intelligence.topModels.length ? (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                <tr>
                  <th className="pb-2">Marca/Modelo</th>
                  <th className="pb-2 text-right">Qtd.</th>
                  <th className="pb-2 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.intelligence.topModels.slice(0, 6).map((m) => (
                  <tr key={`${m.brand}-${m.model}-${m.year ?? ''}`}>
                    <td className="max-w-[110px] truncate py-2 font-medium text-slate-800">
                      {m.brand} {m.model}
                    </td>
                    <td className="py-2 text-right font-semibold tabular-nums text-slate-900">
                      {m.count.toLocaleString('pt-BR')}
                    </td>
                    <td className="py-2 text-right tabular-nums text-slate-500">{m.percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="flex h-44 items-center justify-center text-center text-xs text-slate-400">
              Sem consultas veiculares no período.
            </div>
          )}
        </div>

        {/* Consultas por Estado (Mapa SVG Brasil) */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] 2xl:col-span-3">
          <h2 className="mb-2 text-sm font-bold text-[#10203D]">Consultas por Estado</h2>
          <div className="flex items-center gap-2">
            <div className="h-44 w-36 shrink-0">
              <BrazilMapChart data={d?.intelligence.byState || []} className="h-full w-full" />
            </div>
            <div className="min-w-0 flex-1 space-y-1.5 text-xs">
              {statesTop.length > 0 ? (
                <>
                  {statesTop.map((st, idx) => (
                    <div key={st.state} className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                        <span
                          className="h-2 w-2 rounded-sm"
                          style={{
                            backgroundColor: idx === 0 ? '#B91C1C' : idx === 1 ? '#DC2626' : '#EF4444',
                          }}
                        />
                        {st.state}
                      </span>
                      <span className="tabular-nums text-slate-600">{st.percentage}%</span>
                    </div>
                  ))}
                  {statesRestPct > 0 && (
                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-1 text-slate-500">
                      <span>Outros</span>
                      <span className="tabular-nums">{statesRestPct}%</span>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-[11px] text-slate-400">Sem distribuição geográfica no período.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Faixa inferior: Dados que geram inteligência + Filtros + Gerar Relatório (Foto 1) */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#D41724]">
            <BarChart3 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-[#10203D]">Dados que geram inteligência.</p>
            <p className="text-xs text-slate-500">
              Mais do que consultas, a {brand.siteName} transforma dados em oportunidades.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Período
            </label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#10203D] focus:outline-none"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Tipo de consulta
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#10203D] focus:outline-none"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Origem
            </label>
            <select
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-[#10203D] focus:outline-none"
            >
              {ORIGIN_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleExportSummaryPdf}
            className="inline-flex items-center gap-2 rounded-lg bg-[#D41724] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#B8131E]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Gerar Relatório</span>
          </button>
        </div>
      </div>
    </div>
  );
}
