import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CarFront,
  CheckCircle2,
  Coins,
  Handshake,
  Landmark,
  Link2,
  Megaphone,
  Monitor,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { BrazilMapChart } from '@/components/charts/BrazilMapChart';
import { formatCurrencyBrl } from '@/utils/masks';

interface PartnerDashboardResponse {
  partner: {
    siteName?: string | null;
    artisticName?: string | null;
    responsibleName: string;
    type: string;
    customDomain?: string | null;
  };
  alertsCount: number;
  primaryReferralCode: string | null;
  updatedAt: string;
  financial: {
    monthTotalGenerated: number;
    monthPartnerShare: number;
    availableBalance: number;
    totalPaid: number;
  };
  trends: {
    generatedPct: number | null;
    partnerSharePct: number | null;
    queriesPct: number | null;
    newClientsPct: number | null;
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
    referralPct: number;
    whiteLabelPct: number;
  };
  monthlySeries: Array<{
    month: string;
    queries: number;
    revenue: number;
    partnerShare: number;
  }>;
  intelligence: {
    totalQueries: number;
    totalDistinctVehicles: number;
    vehiclesWithOccurrencesPct: number;
    occurrences: Array<{ category: string; count: number; percentage: number }>;
    topBrands: Array<{ brand: string; count: number; percentage: number }>;
    yearsDistribution: Array<{ year: number; count: number }>;
    byState: Array<{ state: string; queries: number; distinctVehicles: number; percentage: number }>;
  };
  marketingAssets: Array<{
    id: string;
    title: string;
    category: string;
    imageUrl: string;
    suggestedCopy: string;
  }>;
  funnel: {
    visits: number;
    signups: number;
    buyers: number;
    signupConversionPct: number;
    buyerConversionPct: number;
  };
}

const PARTNER_PERIODS = [
  { id: 'this_month', label: 'Este Mês' },
  { id: '7d', label: 'Últimos 7 dias' },
  { id: '30d', label: 'Últimos 30 dias' },
  { id: 'last_month', label: 'Mês anterior' },
  { id: 'this_year', label: 'Este ano' },
];

const OCCURRENCE_META: Record<string, { label: string; color: string }> = {
  LEILAO: { label: 'Leilão', color: '#D41724' },
  PERDA_TOTAL: { label: 'Perda Total', color: '#2563EB' },
  ROUBO_FURTO: { label: 'Roubo e Furto', color: '#F59E0B' },
  ACIDENTE_COLISAO: { label: 'Acidente / Colisão', color: '#16A34A' },
  ALAGAMENTO: { label: 'Alagamento', color: '#7C3AED' },
  RECUPERADO: { label: 'Recuperado', color: '#0891B2' },
  OUTRAS: { label: 'Outras', color: '#94A3B8' },
};

function TrendInline({ value, suffix }: { value: number | null | undefined; suffix?: string }) {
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
      {suffix ? <span className="ml-0.5 font-normal text-slate-500">{suffix}</span> : null}
    </span>
  );
}

function CardSparkWave({ stroke, fill }: { stroke: string; fill: string }) {
  return (
    <svg
      viewBox="0 0 220 44"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 bottom-0 h-11 w-full"
      aria-hidden="true"
    >
      <path d="M0 36 Q40 34, 80 26 T160 18 T220 10 L220 44 L0 44 Z" fill={fill} />
      <path d="M0 36 Q40 34, 80 26 T160 18 T220 10" fill="none" stroke={stroke} strokeWidth="2" />
    </svg>
  );
}

export function PainelControleParceiro() {
  const [period, setPeriod] = useState('this_month');

  const query = useQuery({
    queryKey: ['partner', 'dashboard', period],
    queryFn: async () => {
      const { data } = await api.get<{ dashboard: PartnerDashboardResponse }>('/api/partner/dashboard', {
        params: { period },
      });
      return data.dashboard;
    },
  });

  const d = query.data;
  const greetingName =
    d?.partner.siteName || d?.partner.artisticName || d?.partner.responsibleName || 'Parceiro';

  const occurrenceList = (d?.intelligence.occurrences || []).map((o) => {
    const meta = OCCURRENCE_META[o.category] || { label: o.category, color: '#94A3B8' };
    return { ...o, label: meta.label, color: meta.color };
  });
  const hasOccurrences = occurrenceList.some((o) => o.count > 0);

  const statesTop = (d?.intelligence.byState || []).slice(0, 6);
  const statesRestQueries = (d?.intelligence.byState || [])
    .slice(6)
    .reduce((acc, s) => acc + s.queries, 0);
  const statesRestPct = Math.max(
    0,
    Number((100 - statesTop.reduce((acc, s) => acc + s.percentage, 0)).toFixed(1))
  );

  const yearsTop = [...(d?.intelligence.yearsDistribution || [])]
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const totalYearQueries = yearsTop.reduce((acc, y) => acc + y.count, 0) || 1;

  const handleShareAsset = async (asset: { title: string; suggestedCopy: string }) => {
    const originUrl = window.location.origin;
    const shareLink = d?.primaryReferralCode ? `${originUrl}/?ref=${d.primaryReferralCode}` : originUrl;
    const text = `${asset.suggestedCopy}\n\nConsulte agora: ${shareLink}`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Texto de "${asset.title}" copiado com seu link de indicação!`);
    } catch {
      toast.error('Não foi possível copiar automaticamente. Acesse a aba Marketing.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho com saudação e Período de análise (Foto 2) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#10203D]">Olá, {greetingName}!</h1>
          <p className="mt-0.5 text-sm text-slate-600">Acompanhe os resultados da sua operação.</p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Período de análise:</span>
          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
            <Calendar className="h-4 w-4 text-slate-500" />
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              aria-label="Selecionar período de análise"
              className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
            >
              {PARTNER_PERIODS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Linha 1: 4 Cards Financeiros do Parceiro (Foto 2 — sem custo interno nem margem da plataforma) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 pb-8 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-[#D41724]">
              <Coins className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-600">Total gerado no período</p>
              <p className="mt-1 truncate text-2xl font-extrabold tabular-nums text-[#10203D]">
                {formatCurrencyBrl(d?.financial.monthTotalGenerated ?? 0)}
              </p>
              <div className="mt-1">
                <TrendInline value={d?.trends.generatedPct} suffix="vs. período anterior" />
              </div>
            </div>
          </div>
          <CardSparkWave stroke="#EF4444" fill="rgba(239,68,68,0.09)" />
        </div>

        <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 pb-8 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#10203D]">
              <Handshake className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-600">Minha participação</p>
              <p className="mt-1 truncate text-2xl font-extrabold tabular-nums text-[#10203D]">
                {formatCurrencyBrl(d?.financial.monthPartnerShare ?? 0)}
              </p>
              <div className="mt-1">
                <TrendInline value={d?.trends.partnerSharePct} />
              </div>
            </div>
          </div>
          <CardSparkWave stroke="#2563EB" fill="rgba(37,99,235,0.09)" />
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#10203D]">
                <Wallet className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold text-slate-600">Saldo disponível</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#10203D]">
                  {formatCurrencyBrl(d?.financial.availableBalance ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {(d?.financial.availableBalance ?? 0) > 0
                    ? 'Pronto para solicitar o repasse'
                    : 'Acumule consultas para solicitar repasse'}
                </p>
              </div>
            </div>
            <CheckCircle2
              className={`h-5 w-5 shrink-0 ${
                (d?.financial.availableBalance ?? 0) > 0 ? 'text-emerald-500' : 'text-slate-300'
              }`}
            />
          </div>

          <Link
            to="/parceiro/financeiro"
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#D41724] px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#B8131E]"
          >
            <span>Solicitar meu repasse</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 pb-8 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-[#D41724]">
              <Landmark className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-600">Total recebido</p>
              <p className="mt-1 truncate text-2xl font-extrabold tabular-nums text-[#10203D]">
                {formatCurrencyBrl(d?.financial.totalPaid ?? 0)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">Repasses já pagos</p>
            </div>
          </div>
          <CardSparkWave stroke="#7C3AED" fill="rgba(124,58,237,0.09)" />
        </div>
      </div>

      {/* Linha 2: 5 Cards Operacionais Compactos (Foto 2) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <CarFront className="h-4 w-4 text-[#10203D]" />
            <span>Consultas realizadas</span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#10203D]">
            {(d?.production.monthQueries ?? 0).toLocaleString('pt-BR')}
          </p>
          <div className="mt-1">
            <TrendInline value={d?.trends.queriesPct} />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Users className="h-4 w-4 text-[#10203D]" />
            <span>Clientes cadastrados</span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#10203D]">
            {(d?.production.totalClients ?? 0).toLocaleString('pt-BR')}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Ativos: {(d?.production.activeClients ?? 0).toLocaleString('pt-BR')}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <UserPlus className="h-4 w-4 text-[#10203D]" />
            <span>Novos clientes</span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#10203D]">
            {(d?.production.newClientsMonth ?? 0).toLocaleString('pt-BR')}
          </p>
          <div className="mt-1">
            <TrendInline value={d?.trends.newClientsPct} />
          </div>
        </div>

        <div className="rounded-xl border border-red-100 bg-gradient-to-br from-white to-red-50/40 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Link2 className="h-4 w-4 text-[#D41724]" />
            <span>Consultas pelo meu link</span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#10203D]">
            {(d?.production.referralQueries ?? 0).toLocaleString('pt-BR')}
          </p>
          <p className="mt-1 text-[11px] font-medium text-slate-500">
            {d?.production.referralPct ?? 0}% do total
          </p>
        </div>

        <div className="rounded-xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/50 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Monitor className="h-4 w-4 text-[#10203D]" />
            <span>Consultas pelo meu site</span>
          </div>
          <p className="mt-2 text-2xl font-extrabold tabular-nums text-[#10203D]">
            {(d?.production.whiteLabelQueries ?? 0).toLocaleString('pt-BR')}
          </p>
          <p className="mt-1 text-[11px] font-medium text-blue-700">
            {d?.production.whiteLabelPct ?? 0}% do total
          </p>
        </div>
      </div>

      {/* Linha 3: Produção Mensal + Consultas por Estado + Tipos de Ocorrência (Foto 2) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Produção Mensal (Consultas) */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <h2 className="mb-3 text-sm font-bold text-[#10203D]">
            Produção Mensal <span className="font-normal text-slate-500">(Consultas)</span>
          </h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={d?.monthlySeries || []} margin={{ top: 18, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip formatter={(val: number) => [`${val.toLocaleString('pt-BR')} consultas`, 'Produção']} />
                <Bar dataKey="queries" fill="#D41724" radius={[4, 4, 0, 0]} maxBarSize={32}>
                  <LabelList
                    dataKey="queries"
                    position="top"
                    formatter={(v: number) => (v > 0 ? v.toLocaleString('pt-BR') : '')}
                    style={{ fontSize: 11, fontWeight: 700, fill: '#10203D' }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Consultas por Estado (Mapa SVG Brasil) */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <div>
            <h2 className="mb-2 text-sm font-bold text-[#10203D]">Consultas por Estado</h2>
            <div className="flex items-center gap-3">
              <div className="h-44 w-40 shrink-0">
                <BrazilMapChart data={d?.intelligence.byState || []} className="h-full w-full" />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                {statesTop.length > 0 ? (
                  <>
                    {statesTop.map((st) => (
                      <div key={st.state} className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#10203D]">{st.state}</span>
                        <span className="tabular-nums text-slate-500">{st.percentage}%</span>
                        <span className="font-semibold tabular-nums text-slate-900">
                          {st.queries.toLocaleString('pt-BR')}
                        </span>
                      </div>
                    ))}
                    {statesRestQueries > 0 && (
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-1 text-slate-500">
                        <span>Outros</span>
                        <span className="tabular-nums">{statesRestPct}%</span>
                        <span className="tabular-nums">{statesRestQueries.toLocaleString('pt-BR')}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-xs text-slate-400">
                    Nenhuma consulta com localização registrada no período.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-3 text-center">
            <Link
              to="/parceiro/inteligencia-veicular"
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/50 px-3 py-1.5 text-xs font-semibold text-[#D41724] transition-colors hover:bg-red-50"
            >
              <span>Ver detalhamento por estado</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Tipos de Ocorrência (Veículos) */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
          <h2 className="mb-3 text-sm font-bold text-[#10203D]">
            Tipos de Ocorrência <span className="font-normal text-slate-500">(Veículos)</span>
          </h2>
          <div className="flex items-center gap-3">
            <div className="relative h-44 w-40 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={
                      hasOccurrences
                        ? occurrenceList.filter((o) => o.count > 0)
                        : [{ label: 'Sem ocorrências', count: 1, color: '#E2E8F0' }]
                    }
                    dataKey="count"
                    nameKey="label"
                    innerRadius={44}
                    outerRadius={66}
                    paddingAngle={2}
                  >
                    {(hasOccurrences
                      ? occurrenceList.filter((o) => o.count > 0)
                      : [{ label: 'Sem ocorrências', count: 1, color: '#E2E8F0' }]
                    ).map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Pie>
                  {hasOccurrences && (
                    <Tooltip formatter={(val: number) => [`${val.toLocaleString('pt-BR')} veículos`, 'Total']} />
                  )}
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-lg font-extrabold tabular-nums text-[#10203D]">
                  {d?.intelligence.vehiclesWithOccurrencesPct ?? 0}%
                </span>
                <span className="text-[10px] leading-tight text-slate-500">
                  com
                  <br />
                  apontamentos
                </span>
              </div>
            </div>

            <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
              {occurrenceList.slice(0, 6).map((occ) => (
                <li key={occ.category} className="flex items-center justify-between gap-2">
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-slate-700">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: occ.color }}
                    />
                    <span className="truncate">{occ.label}</span>
                  </span>
                  <span className="whitespace-nowrap tabular-nums text-[11px] font-semibold text-slate-800">
                    {occ.count.toLocaleString('pt-BR')}{' '}
                    <span className="font-normal text-slate-400">({occ.percentage}%)</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Linha 4: Marcas Mais Consultadas + Anos Mais Consultados + Marketing (Foto 2) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Marcas Mais Consultadas */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-3">
          <div>
            <h2 className="mb-3 text-sm font-bold text-[#10203D]">Marcas Mais Consultadas</h2>
            {d?.intelligence.topBrands.length ? (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                  <tr>
                    <th className="pb-2">Marca</th>
                    <th className="pb-2 text-right">Consultas</th>
                    <th className="pb-2 text-right">Participação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {d.intelligence.topBrands.slice(0, 5).map((b) => (
                    <tr key={b.brand}>
                      <td className="py-2 font-medium text-slate-800">{b.brand}</td>
                      <td className="py-2 text-right font-bold tabular-nums text-[#10203D]">
                        {b.count.toLocaleString('pt-BR')}
                      </td>
                      <td className="py-2 text-right tabular-nums text-slate-500">{b.percentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="py-8 text-center text-xs text-slate-400">
                Nenhuma marca registrada no período.
              </p>
            )}
          </div>
          <div className="mt-3 text-center">
            <Link
              to="/parceiro/inteligencia-veicular"
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/50 px-3 py-1.5 text-xs font-semibold text-[#D41724] hover:bg-red-50"
            >
              <span>Ver todas as marcas</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Anos Mais Consultados */}
        <div className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-3">
          <div>
            <h2 className="mb-3 text-sm font-bold text-[#10203D]">Anos Mais Consultados</h2>
            {yearsTop.length ? (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-[11px] font-semibold text-slate-500">
                  <tr>
                    <th className="pb-2">Ano</th>
                    <th className="pb-2 text-right">Consultas</th>
                    <th className="pb-2 text-right">Participação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {yearsTop.map((y) => {
                    const pct = Number(((y.count / totalYearQueries) * 100).toFixed(1));
                    return (
                      <tr key={y.year}>
                        <td className="py-2 font-bold tabular-nums text-[#10203D]">{y.year}</td>
                        <td className="py-2 text-right font-bold tabular-nums text-[#10203D]">
                          {y.count.toLocaleString('pt-BR')}
                        </td>
                        <td className="py-2 text-right tabular-nums text-slate-500">{pct}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p className="py-8 text-center text-xs text-slate-400">
                Nenhum ano de fabricação registrado no período.
              </p>
            )}
          </div>
          <div className="mt-3 text-center">
            <Link
              to="/parceiro/inteligencia-veicular"
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/50 px-3 py-1.5 text-xs font-semibold text-[#D41724] hover:bg-red-50"
            >
              <span>Ver todos os anos</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Marketing – Carros (materiais cadastrados pelo Super Admin) */}
        <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-[#D41724]" />
              <div>
                <h2 className="text-sm font-bold text-[#10203D]">Marketing – Materiais Prontos</h2>
                <p className="text-[11px] text-slate-500">
                  Materiais prontos para você divulgar e atrair mais clientes.
                </p>
              </div>
            </div>
            <Link
              to="/parceiro/marketing"
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/50 px-3 py-1.5 text-xs font-semibold text-[#D41724] hover:bg-red-50"
            >
              <span>Ver todos os materiais</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {d?.marketingAssets.length ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {d.marketingAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60"
                >
                  <div className="h-24 w-full overflow-hidden bg-slate-200">
                    <img
                      src={asset.imageUrl}
                      alt={asset.title}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-3 text-center">
                    <div>
                      <p className="line-clamp-2 text-xs font-bold text-[#10203D]">{asset.title}</p>
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">
                        {asset.suggestedCopy}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleShareAsset(asset)}
                      className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#D41724] px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#B8131E]"
                    >
                      <span>Compartilhar</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center">
              <p className="text-xs font-semibold text-slate-700">
                Nenhum material de divulgação publicado ainda.
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Assim que a equipe AutoSinistros cadastrar peças de campanha, elas aparecerão aqui prontas para compartilhar.
              </p>
              <Link
                to="/parceiro/meu-link"
                className="mt-3 inline-flex items-center gap-1 rounded-lg bg-[#D41724] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B8131E]"
              >
                <span>Copiar meu link de indicação</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
