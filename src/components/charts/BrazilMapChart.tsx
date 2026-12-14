import { useMemo, useState } from 'react';

export interface BrazilStateDatum {
  state: string;
  queries: number;
  percentage: number;
}

interface BrazilMapChartProps {
  data: BrazilStateDatum[];
  className?: string;
}

interface StateShape {
  uf: string;
  name: string;
  path: string;
}

// Mapa estilizado e proporcional dos 27 estados brasileiros (viewBox 0 0 360 360)
const BRAZIL_STATES: StateShape[] = [
  { uf: 'RR', name: 'Roraima', path: 'M105,18 L128,14 L138,34 L125,52 L106,44 Z' },
  { uf: 'AP', name: 'Amapá', path: 'M186,28 L208,24 L218,52 L198,64 L182,50 Z' },
  { uf: 'AM', name: 'Amazonas', path: 'M32,56 L104,44 L140,56 L146,112 L94,126 L44,114 L22,88 Z' },
  { uf: 'PA', name: 'Pará', path: 'M140,54 L184,48 L224,68 L222,124 L178,136 L146,112 Z' },
  { uf: 'AC', name: 'Acre', path: 'M14,108 L46,114 L64,132 L32,138 L12,124 Z' },
  { uf: 'RO', name: 'Rondônia', path: 'M66,124 L106,122 L116,154 L84,160 L62,142 Z' },
  { uf: 'MT', name: 'Mato Grosso', path: 'M106,124 L168,128 L178,186 L130,198 L102,164 Z' },
  { uf: 'TO', name: 'Tocantins', path: 'M180,126 L216,122 L222,174 L184,178 L176,148 Z' },
  { uf: 'MA', name: 'Maranhão', path: 'M218,74 L254,80 L254,128 L220,136 L214,104 Z' },
  { uf: 'PI', name: 'Piauí', path: 'M246,96 L274,100 L272,146 L236,154 L232,126 Z' },
  { uf: 'CE', name: 'Ceará', path: 'M274,90 L306,96 L300,124 L274,122 Z' },
  { uf: 'RN', name: 'Rio Grande do Norte', path: 'M304,102 L332,106 L330,122 L302,118 Z' },
  { uf: 'PB', name: 'Paraíba', path: 'M300,118 L334,120 L332,134 L298,132 Z' },
  { uf: 'PE', name: 'Pernambuco', path: 'M284,132 L336,134 L330,148 L278,146 Z' },
  { uf: 'AL', name: 'Alagoas', path: 'M304,146 L330,148 L322,160 L300,156 Z' },
  { uf: 'SE', name: 'Sergipe', path: 'M296,156 L320,158 L312,170 L292,166 Z' },
  { uf: 'BA', name: 'Bahia', path: 'M222,146 L296,146 L304,172 L286,216 L240,214 L222,184 Z' },
  { uf: 'GO', name: 'Goiás', path: 'M176,174 L222,174 L224,222 L178,228 L168,198 Z' },
  { uf: 'DF', name: 'Distrito Federal', path: 'M202,194 L214,194 L214,204 L202,204 Z' },
  { uf: 'MS', name: 'Mato Grosso do Sul', path: 'M130,198 L178,200 L182,252 L144,258 L124,228 Z' },
  { uf: 'MG', name: 'Minas Gerais', path: 'M216,204 L282,208 L280,256 L226,262 L204,234 Z' },
  { uf: 'ES', name: 'Espírito Santo', path: 'M278,224 L298,226 L292,256 L274,252 Z' },
  { uf: 'RJ', name: 'Rio de Janeiro', path: 'M256,256 L290,254 L286,272 L252,272 Z' },
  { uf: 'SP', name: 'São Paulo', path: 'M180,242 L254,252 L254,278 L208,284 L176,264 Z' },
  { uf: 'PR', name: 'Paraná', path: 'M168,266 L216,274 L216,300 L166,294 Z' },
  { uf: 'SC', name: 'Santa Catarina', path: 'M174,294 L216,298 L212,320 L176,314 Z' },
  { uf: 'RS', name: 'Rio Grande do Sul', path: 'M152,312 L208,318 L194,352 L162,344 L144,328 Z' },
];

function getHeatFill(queries: number, maxQueries: number): string {
  if (!queries || queries <= 0 || maxQueries <= 0) return '#F8D7DA';
  const ratio = queries / maxQueries;
  if (ratio >= 0.75) return '#B91C1C';
  if (ratio >= 0.5) return '#DC2626';
  if (ratio >= 0.25) return '#EF4444';
  return '#F87171';
}

export function BrazilMapChart({ data, className = '' }: BrazilMapChartProps) {
  const [hovered, setHovered] = useState<{ uf: string; name: string; queries: number; percentage: number } | null>(
    null
  );

  const { byUf, maxQueries } = useMemo(() => {
    const map = new Map<string, BrazilStateDatum>();
    let max = 0;
    for (const item of data) {
      const uf = item.state.toUpperCase();
      map.set(uf, item);
      if (item.queries > max) max = item.queries;
    }
    return { byUf: map, maxQueries: max };
  }, [data]);

  return (
    <div className={`relative select-none ${className}`}>
      <svg
        viewBox="0 0 350 365"
        className="h-full w-full"
        role="img"
        aria-label="Mapa de consultas por estado no Brasil"
      >
        {BRAZIL_STATES.map((st) => {
          const item = byUf.get(st.uf);
          const queries = item?.queries ?? 0;
          const percentage = item?.percentage ?? 0;
          const isHovered = hovered?.uf === st.uf;
          return (
            <path
              key={st.uf}
              d={st.path}
              fill={getHeatFill(queries, maxQueries)}
              stroke="#FFFFFF"
              strokeWidth={isHovered ? 2.2 : 1.2}
              strokeLinejoin="round"
              className="cursor-pointer transition-opacity duration-150"
              style={{ opacity: isHovered ? 0.92 : 1 }}
              onMouseEnter={() => setHovered({ uf: st.uf, name: st.name, queries, percentage })}
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}
      </svg>

      {hovered && (
        <div className="pointer-events-none absolute left-1/2 top-1 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900/95 px-2.5 py-1.5 text-[11px] font-medium text-white shadow-md">
          <span className="font-bold">{hovered.uf}</span> — {hovered.name}:{' '}
          <span className="tabular-nums font-semibold">{hovered.queries.toLocaleString('pt-BR')}</span>{' '}
          ({hovered.percentage}%)
        </div>
      )}
    </div>
  );
}
