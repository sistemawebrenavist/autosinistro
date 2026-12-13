import { OccurrenceCategory, Prisma } from '@prisma/client';
import { prisma } from '../config/database';

export interface IntelligenceFilter {
  partnerId?: string;
  from?: Date;
  to?: Date;
  state?: string;
  brand?: string;
}

const ALL_CATEGORIES: OccurrenceCategory[] = [
  'LEILAO',
  'PERDA_TOTAL',
  'ROUBO_FURTO',
  'ACIDENTE_COLISAO',
  'ALAGAMENTO',
  'RECUPERADO',
  'OUTRAS',
];

/**
 * Calcula estatísticas agregadas de Inteligência Veicular e Geográfica.
 * Garante contagem de veículos distintos (sem duplicidade) dentro de cada categoria
 * e nunca expõe dados pessoais de proprietários.
 */
export async function getVehicleIntelligence(filter: IntelligenceFilter) {
  const queryWhere: Prisma.QueryWhereInput = {
    status: 'COMPLETED',
    ...(filter.partnerId ? { partnerId: filter.partnerId } : {}),
    ...(filter.state ? { state: filter.state.toUpperCase() } : {}),
    ...(filter.brand ? { vehicleBrand: { equals: filter.brand, mode: 'insensitive' } } : {}),
    ...(filter.from || filter.to
      ? {
          createdAt: {
            ...(filter.from ? { gte: filter.from } : {}),
            ...(filter.to ? { lte: filter.to } : {}),
          },
        }
      : {}),
  };

  const queries = await prisma.query.findMany({
    where: queryWhere,
    select: {
      id: true,
      vehicleKey: true,
      vehicleBrand: true,
      vehicleModel: true,
      vehicleYear: true,
      city: true,
      state: true,
      occurrences: {
        select: { category: true, vehicleKey: true },
      },
    },
  });

  const distinctVehicles = new Set<string>();
  const categorySets = new Map<OccurrenceCategory, Set<string>>();
  for (const cat of ALL_CATEGORIES) {
    categorySets.set(cat, new Set<string>());
  }

  const brandCounts = new Map<string, number>();
  const modelCounts = new Map<string, { brand: string; model: string; year: number | null; count: number }>();
  const yearCounts = new Map<number, number>();
  const stateCounts = new Map<string, { queries: number; vehicles: Set<string> }>();
  const cityCounts = new Map<string, { city: string; state: string; count: number }>();

  for (const q of queries) {
    if (q.vehicleKey) {
      distinctVehicles.add(q.vehicleKey);
    }

    for (const occ of q.occurrences) {
      const key = occ.vehicleKey || q.vehicleKey || q.id;
      categorySets.get(occ.category)?.add(key);
    }

    if (q.vehicleBrand) {
      brandCounts.set(q.vehicleBrand, (brandCounts.get(q.vehicleBrand) || 0) + 1);
    }

    if (q.vehicleBrand && q.vehicleModel) {
      const mk = `${q.vehicleBrand}|${q.vehicleModel}|${q.vehicleYear ?? ''}`;
      const existing = modelCounts.get(mk);
      if (existing) {
        existing.count += 1;
      } else {
        modelCounts.set(mk, {
          brand: q.vehicleBrand,
          model: q.vehicleModel,
          year: q.vehicleYear,
          count: 1,
        });
      }
    }

    if (q.vehicleYear) {
      yearCounts.set(q.vehicleYear, (yearCounts.get(q.vehicleYear) || 0) + 1);
    }

    if (q.state) {
      const st = stateCounts.get(q.state) || { queries: 0, vehicles: new Set<string>() };
      st.queries += 1;
      if (q.vehicleKey) st.vehicles.add(q.vehicleKey);
      stateCounts.set(q.state, st);
    }

    if (q.city && q.state) {
      const ck = `${q.city}|${q.state}`;
      const existing = cityCounts.get(ck);
      if (existing) {
        existing.count += 1;
      } else {
        cityCounts.set(ck, { city: q.city, state: q.state, count: 1 });
      }
    }
  }

  const totalQueries = queries.length;
  const totalDistinctVehicles = distinctVehicles.size;

  const occurrences = ALL_CATEGORIES.map((category) => {
    const count = categorySets.get(category)?.size ?? 0;
    const percentage =
      totalDistinctVehicles > 0 ? Number(((count / totalDistinctVehicles) * 100).toFixed(2)) : 0;
    return { category, count, percentage };
  });

  const topBrands = Array.from(brandCounts.entries())
    .map(([brand, count]) => ({
      brand,
      count,
      percentage: totalQueries > 0 ? Number(((count / totalQueries) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  const topModels = Array.from(modelCounts.values())
    .map((m) => ({
      ...m,
      percentage: totalQueries > 0 ? Number(((m.count / totalQueries) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  const yearsDistribution = Array.from(yearCounts.entries())
    .map(([year, count]) => ({ year, count }))
    .sort((a, b) => a.year - b.year);

  const byState = Array.from(stateCounts.entries())
    .map(([state, data]) => ({
      state,
      queries: data.queries,
      distinctVehicles: data.vehicles.size,
      percentage: totalQueries > 0 ? Number(((data.queries / totalQueries) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.queries - a.queries);

  const byCity = Array.from(cityCounts.values())
    .map((c) => ({
      ...c,
      percentage: totalQueries > 0 ? Number(((c.count / totalQueries) * 100).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  return {
    totalQueries,
    totalDistinctVehicles,
    occurrences,
    topBrands,
    topModels,
    yearsDistribution,
    byState,
    byCity,
  };
}
