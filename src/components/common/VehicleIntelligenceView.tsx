import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CarFront, Filter, MapPin } from 'lucide-react';
import { api } from '@/services/api';
import { formatPercentage } from '@/utils/masks';
import { UF_OPTIONS } from '@/components/common/AddressCepField';

export interface IntelligenceData {
  totalQueries: number;
  totalDistinctVehicles: number;
  occurrences: Array<{ category: string; count: number; percentage: number }>;
  topBrands: Array<{ brand: string; count: number; percentage: number }>;
  topModels: Array<{ brand: string; model: string; year: number | null; count: number; percentage: number }>;
  yearsDistribution: Array<{ year: number; count: number }>;
  byState: Array<{ state: string; queries: number; distinctVehicles: number; percentage: number }>;
  byCity: Array<{ city: string; state: string; count: number; percentage: number }>;
}

const OCCURRENCE_LABELS: Record<string, string> = {
  LEILAO: 'Leilão',
  PERDA_TOTAL: 'Perda Total',
  ROUBO_FURTO: 'Roubo e Furto',
  ACIDENTE_COLISAO: 'Acidente / Colisão',
  ALAGAMENTO: 'Alagamento',
  RECUPERADO: 'Veículo Recuperado',
  OUTRAS: 'Outras Ocorrências',
};

export function VehicleIntelligenceView({
  endpoint,
  title,
  subtitle,
}: {
  endpoint: string;
  title: string;
  subtitle: string;
}) {
  const [selectedState, setSelectedState] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');

  const intelQuery = useQuery({
    queryKey: ['intelligence', endpoint, selectedState, selectedBrand],
    queryFn: async () => {
      const { data } = await api.get<{ intelligence: IntelligenceData }>(endpoint, {
        params: {
          ...(selectedState ? { state: selectedState } : {}),
          ...(selectedBrand ? { brand: selectedBrand } : {}),
        },
      });
      return data.intelligence;
    },
  });

  const data = intelQuery.data;
  const stateMap = new Map((data?.byState || []).map((s) => [s.state, s]));
  const maxStateQueries = Math.max(1, ...(data?.byState || []).map((s) => s.queries));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="h-4 w-4 text-slate-400" />
          <select
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          >
            <option value="">Todos os estados (Brasil)</option>
            {UF_OPTIONS.map((uf) => (
              <option key={uf} value={uf}>
                {uf}
              </option>
            ))}
          </select>
          <select
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
          >
            <option value="">Todas as marcas</option>
            {data?.topBrands.map((b) => (
              <option key={b.brand} value={b.brand}>
                {b.brand}
              </option>
            ))}
          </select>
          {(selectedState || selectedBrand) && (
            <button
              type="button"
              onClick={() => {
                setSelectedState('');
                setSelectedBrand('');
              }}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {/* Resumo de veículos distintos */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Consultas analisadas</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
            {data?.totalQueries ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Veículos distintos consultados</p>
          <p className="mt-1 text-2xl font-bold text-brand-navy tabular-nums">
            {data?.totalDistinctVehicles ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Cada veículo é contado uma única vez por categoria de ocorrência (dados 100% agregados).
          </p>
        </div>
      </div>

      {/* Cartões por tipo de ocorrência */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {(data?.occurrences || []).map((occ) => (
          <div key={occ.category} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">
              {OCCURRENCE_LABELS[occ.category] || occ.category}
            </p>
            <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">{occ.count}</p>
            <p className="text-xs font-medium text-brand-red tabular-nums">
              {formatPercentage(occ.percentage)}
            </p>
          </div>
        ))}
      </div>

      {/* Mapa Interativo por Estado (Grade Brasil) + Ranking */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-brand-red" />
              <h2 className="text-base font-semibold text-slate-900">
                Mapa interativo por estado (clique para filtrar)
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-9">
            {UF_OPTIONS.map((uf) => {
              const st = stateMap.get(uf);
              const intensity = st ? Math.max(0.2, st.queries / maxStateQueries) : 0;
              const isSelected = selectedState === uf;
              return (
                <button
                  key={uf}
                  type="button"
                  onClick={() => setSelectedState(isSelected ? '' : uf)}
                  style={
                    st
                      ? { backgroundColor: `rgba(11, 42, 74, ${0.15 + intensity * 0.85})` }
                      : undefined
                  }
                  className={`flex flex-col items-center justify-center rounded-lg border p-2 text-xs font-semibold transition-transform hover:scale-105 ${
                    isSelected
                      ? 'border-brand-red ring-2 ring-brand-red/40'
                      : 'border-slate-200'
                  } ${st ? 'text-white' : 'bg-slate-50 text-slate-500'}`}
                >
                  <span>{uf}</span>
                  <span className="text-[10px] font-normal tabular-nums">{st?.queries ?? 0}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Distribuição de ocorrências
          </h2>
          {!data?.totalQueries ? (
            <div className="flex h-56 flex-col items-center justify-center text-center text-sm text-slate-500">
              <CarFront className="mb-2 h-7 w-7 text-slate-300" />
              Sem consultas veiculares suficientes para exibir gráficos.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.occurrences.map((o) => ({
                    name: OCCURRENCE_LABELS[o.category] || o.category,
                    count: o.count,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Veículos distintos" fill="#c8102e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Rankings: Marcas, Anos e Cidades */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Marcas mais consultadas</h2>
          {!data?.topBrands.length ? (
            <p className="text-xs text-slate-500">Sem dados no filtro atual.</p>
          ) : (
            <ul className="divide-y divide-slate-200 text-sm">
              {data.topBrands.slice(0, 8).map((b) => (
                <li key={b.brand} className="flex items-center justify-between py-2">
                  <button
                    type="button"
                    onClick={() => setSelectedBrand(b.brand)}
                    className="font-medium text-brand-navy hover:underline"
                  >
                    {b.brand}
                  </button>
                  <span className="tabular-nums text-xs text-slate-600">
                    {b.count} ({formatPercentage(b.percentage)})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Principais cidades</h2>
          {!data?.byCity.length ? (
            <p className="text-xs text-slate-500">Sem dados no filtro atual.</p>
          ) : (
            <ul className="divide-y divide-slate-200 text-sm">
              {data.byCity.slice(0, 8).map((c) => (
                <li key={`${c.city}-${c.state}`} className="flex items-center justify-between py-2">
                  <span className="text-slate-800">
                    {c.city} / {c.state}
                  </span>
                  <span className="tabular-nums text-xs text-slate-600">
                    {c.count} ({formatPercentage(c.percentage)})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Anos dos veículos</h2>
          {!data?.yearsDistribution.length ? (
            <p className="text-xs text-slate-500">Sem dados no filtro atual.</p>
          ) : (
            <ul className="divide-y divide-slate-200 text-sm">
              {data.yearsDistribution.slice(-8).reverse().map((y) => (
                <li key={y.year} className="flex items-center justify-between py-2">
                  <span className="font-medium tabular-nums text-slate-800">{y.year}</span>
                  <span className="tabular-nums text-xs text-slate-600">{y.count} consultas</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
