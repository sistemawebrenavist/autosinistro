import { Router } from 'express';
import { ProductCategory, Prisma, QueryOrigin, SupportTicketStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database';
import { AuthenticatedRequest, requireAuth, requireRoles } from '../middlewares/authMiddleware';
import { recordAudit } from '../services/auditService';
import { getVehicleIntelligence } from '../services/intelligenceService';

const router = Router();

router.use(requireAuth, requireRoles('SUPER_ADMIN'));

function resolvePeriod(period?: string, fromStr?: string, toStr?: string): { from?: Date; to?: Date } {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  switch (period) {
    case 'today':
      return { from: startOfDay(now), to: endOfDay(now) };
    case 'yesterday': {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      return { from: startOfDay(y), to: endOfDay(y) };
    }
    case '7d': {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      return { from: startOfDay(d), to: endOfDay(now) };
    }
    case '30d': {
      const d = new Date(now);
      d.setDate(d.getDate() - 29);
      return { from: startOfDay(d), to: endOfDay(now) };
    }
    case 'this_month':
      return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: endOfDay(now) };
    case 'last_month':
      return {
        from: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        to: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999),
      };
    case 'this_year':
      return { from: new Date(now.getFullYear(), 0, 1), to: endOfDay(now) };
    case 'custom':
      return {
        from: fromStr ? new Date(fromStr) : undefined,
        to: toStr ? new Date(toStr) : undefined,
      };
    default: {
      const d = new Date(now);
      d.setDate(d.getDate() - 29);
      return { from: startOfDay(d), to: endOfDay(now) };
    }
  }
}

function calcTrendPct(current: number, previous: number): number | null {
  if (!previous || previous <= 0) return null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

const VALID_CATEGORIES = new Set<string>(['CREDIT_PF', 'CREDIT_PJ', 'VEHICLE_ESSENTIAL', 'VEHICLE_COMPLETE']);
const VALID_ORIGINS = new Set<string>(['DIRECT', 'WHITE_LABEL', 'REFERRAL_LINK', 'COUPON', 'API']);

router.get('/dashboard', async (req, res, next) => {
  try {
    const periodParam = req.query.period ? String(req.query.period) : '30d';
    const { from, to } = resolvePeriod(
      periodParam,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );
    const categoryParam = req.query.category ? String(req.query.category) : '';
    const originParam = req.query.origin ? String(req.query.origin) : '';

    const createdAt = from || to ? { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } : undefined;

    let prevCreatedAt: { gte: Date; lte: Date } | undefined;
    if (from && to) {
      const spanMs = Math.max(to.getTime() - from.getTime(), 86400000);
      prevCreatedAt = {
        gte: new Date(from.getTime() - spanMs),
        lte: new Date(from.getTime() - 1),
      };
    }

    const baseQueryWhere: Prisma.QueryWhereInput = {
      status: 'COMPLETED',
      ...(createdAt ? { createdAt } : {}),
      ...(VALID_CATEGORIES.has(categoryParam)
        ? { product: { category: categoryParam as ProductCategory } }
        : {}),
      ...(VALID_ORIGINS.has(originParam) ? { origin: originParam as QueryOrigin } : {}),
    };

    const prevQueryWhere: Prisma.QueryWhereInput | null = prevCreatedAt
      ? {
          status: 'COMPLETED',
          createdAt: prevCreatedAt,
          ...(VALID_CATEGORIES.has(categoryParam)
            ? { product: { category: categoryParam as ProductCategory } }
            : {}),
          ...(VALID_ORIGINS.has(originParam) ? { origin: originParam as QueryOrigin } : {}),
        }
      : null;

    const [
      queryAgg,
      prevQueryAgg,
      activeClients,
      pfClients,
      pjClients,
      prePaidClients,
      postPaidClients,
      activeWhiteLabels,
      activeReferrals,
      payoutsPaid,
      payoutsPending,
      receivables,
      recentActivities,
      intelligence,
      periodQueriesForCharts,
      openTicketsCount,
      pendingPayoutsCount,
    ] = await Promise.all([
      prisma.query.aggregate({
        where: baseQueryWhere,
        _count: { id: true },
        _sum: {
          chargedAmount: true,
          platformRevenueAmount: true,
          partnerShareAmount: true,
          internalCostSnapshot: true,
        },
      }),
      prevQueryWhere
        ? prisma.query.aggregate({
            where: prevQueryWhere,
            _count: { id: true },
            _sum: {
              chargedAmount: true,
              platformRevenueAmount: true,
              partnerShareAmount: true,
              internalCostSnapshot: true,
            },
          })
        : Promise.resolve(null),
      prisma.client.count({ where: { status: 'ACTIVE' } }),
      prisma.client.count({ where: { personType: 'PF', status: { not: 'ARCHIVED' } } }),
      prisma.client.count({ where: { personType: 'PJ', status: { not: 'ARCHIVED' } } }),
      prisma.client.count({ where: { billingMode: 'PRE_PAID', status: { not: 'ARCHIVED' } } }),
      prisma.client.count({ where: { billingMode: 'POST_PAID', status: { not: 'ARCHIVED' } } }),
      prisma.partner.count({ where: { type: 'WHITE_LABEL', operationalStatus: 'ACTIVE' } }),
      prisma.partner.count({
        where: { type: { in: ['INFLUENCER', 'REFERRAL'] }, operationalStatus: 'ACTIVE' },
      }),
      prisma.payoutRequest.aggregate({
        where: { status: 'PAID' },
        _sum: { amount: true },
      }),
      prisma.payoutRequest.aggregate({
        where: { status: { in: ['REQUESTED', 'IN_ANALYSIS', 'APPROVED'] } },
        _sum: { amount: true },
      }),
      prisma.invoice.aggregate({
        where: { status: { in: ['OPEN', 'CLOSED', 'OVERDUE'] } },
        _sum: { totalAmount: true },
      }),
      prisma.query.findMany({
        where: {
          ...(createdAt ? { createdAt } : {}),
          ...(VALID_CATEGORIES.has(categoryParam)
            ? { product: { category: categoryParam as ProductCategory } }
            : {}),
          ...(VALID_ORIGINS.has(originParam) ? { origin: originParam as QueryOrigin } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          client: { select: { name: true } },
          product: { select: { name: true } },
          partner: { select: { siteName: true, artisticName: true, responsibleName: true } },
        },
      }),
      getVehicleIntelligence({ from, to }),
      prisma.query.findMany({
        where: baseQueryWhere,
        select: {
          createdAt: true,
          chargedAmount: true,
          productId: true,
          partnerId: true,
          product: { select: { name: true, category: true } },
          partner: { select: { id: true, type: true, siteName: true, artisticName: true, responsibleName: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.supportTicket.count({ where: { status: 'OPEN' } }),
      prisma.payoutRequest.count({ where: { status: { in: ['REQUESTED', 'IN_ANALYSIS'] } } }),
    ]);

    const totalQueries = queryAgg._count.id;
    const grossRevenue = Number(queryAgg._sum.chargedAmount || 0);
    const platformRevenue = Number(queryAgg._sum.platformRevenueAmount || 0);
    const partnerCommissions = Number(queryAgg._sum.partnerShareAmount || 0);
    const internalCost = Number(queryAgg._sum.internalCostSnapshot || 0);

    // 1. Série de faturamento (diária para períodos curtos, mensal para ano)
    const useMonthlyBuckets = periodParam === 'this_year';
    const revenueMap = new Map<string, { label: string; dailyRevenue: number; cumulativeRevenue: number }>();

    if (useMonthlyBuckets) {
      const year = new Date().getFullYear();
      const maxMonth = new Date().getMonth();
      for (let m = 0; m <= maxMonth; m++) {
        const d = new Date(year, m, 1);
        const key = `${year}-${String(m + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
        revenueMap.set(key, { label: label.charAt(0).toUpperCase() + label.slice(1), dailyRevenue: 0, cumulativeRevenue: 0 });
      }
    } else if (from && to) {
      const cursor = new Date(from.getFullYear(), from.getMonth(), from.getDate());
      const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
      let safety = 0;
      while (cursor <= end && safety < 62) {
        const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
        const label = `${String(cursor.getDate()).padStart(2, '0')}/${String(cursor.getMonth() + 1).padStart(2, '0')}`;
        revenueMap.set(key, { label, dailyRevenue: 0, cumulativeRevenue: 0 });
        cursor.setDate(cursor.getDate() + 1);
        safety++;
      }
    }

    for (const q of periodQueriesForCharts) {
      const key = useMonthlyBuckets
        ? `${q.createdAt.getFullYear()}-${String(q.createdAt.getMonth() + 1).padStart(2, '0')}`
        : `${q.createdAt.getFullYear()}-${String(q.createdAt.getMonth() + 1).padStart(2, '0')}-${String(q.createdAt.getDate()).padStart(2, '0')}`;
      const bucket = revenueMap.get(key);
      if (bucket) {
        bucket.dailyRevenue = Number((bucket.dailyRevenue + Number(q.chargedAmount)).toFixed(2));
      }
    }

    let runningTotal = 0;
    const revenueSeries = Array.from(revenueMap.values()).map((item) => {
      runningTotal = Number((runningTotal + item.dailyRevenue).toFixed(2));
      return {
        label: item.label,
        dailyRevenue: item.dailyRevenue,
        cumulativeRevenue: runningTotal,
      };
    });

    // 2. Consultas por Produto
    const productMap = new Map<string, { productId: string; name: string; category: string; count: number }>();
    for (const q of periodQueriesForCharts) {
      const existing = productMap.get(q.productId);
      if (existing) {
        existing.count += 1;
      } else {
        productMap.set(q.productId, {
          productId: q.productId,
          name: q.product.name,
          category: q.product.category,
          count: 1,
        });
      }
    }
    const queriesByProduct = Array.from(productMap.values())
      .map((p) => ({
        ...p,
        percentage: totalQueries > 0 ? Number(((p.count / totalQueries) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // 3. Produção dos White Labels
    const wlMap = new Map<string, { partnerId: string; name: string; queries: number; revenue: number }>();
    for (const q of periodQueriesForCharts) {
      if (q.partner && q.partner.type === 'WHITE_LABEL') {
        const name = q.partner.siteName || q.partner.artisticName || q.partner.responsibleName;
        const existing = wlMap.get(q.partner.id);
        if (existing) {
          existing.queries += 1;
          existing.revenue = Number((existing.revenue + Number(q.chargedAmount)).toFixed(2));
        } else {
          wlMap.set(q.partner.id, {
            partnerId: q.partner.id,
            name,
            queries: 1,
            revenue: Number(q.chargedAmount),
          });
        }
      }
    }
    const sortedWl = Array.from(wlMap.values()).sort((a, b) => b.queries - a.queries);
    const maxWlQueries = sortedWl[0]?.queries || 1;
    const topWl = sortedWl.slice(0, 5).map((item) => ({
      ...item,
      percentage: Number(((item.queries / maxWlQueries) * 100).toFixed(1)),
    }));
    if (sortedWl.length > 5) {
      const others = sortedWl.slice(5).reduce(
        (acc, cur) => ({ queries: acc.queries + cur.queries, revenue: acc.revenue + cur.revenue }),
        { queries: 0, revenue: 0 }
      );
      topWl.push({
        partnerId: 'others',
        name: 'Outros',
        queries: others.queries,
        revenue: Number(others.revenue.toFixed(2)),
        percentage: Number(((others.queries / maxWlQueries) * 100).toFixed(1)),
      });
    }

    // 4. Participação Financeira (Plataforma vs Parceiros)
    const shareDenominator = platformRevenue + partnerCommissions;
    const platformPct = shareDenominator > 0 ? Number(((platformRevenue / shareDenominator) * 100).toFixed(1)) : 0;
    const partnerPct = shareDenominator > 0 ? Number(((partnerCommissions / shareDenominator) * 100).toFixed(1)) : 0;

    res.json({
      success: true,
      dashboard: {
        alertsCount: openTicketsCount + pendingPayoutsCount,
        financial: {
          grossRevenue,
          platformRevenue,
          partnerCommissions,
          payoutsPaid: Number(payoutsPaid._sum.amount || 0),
          payoutsPending: Number(payoutsPending._sum.amount || 0),
          queryInternalCosts: internalCost,
          avgQueryCost: totalQueries > 0 ? Number((internalCost / totalQueries).toFixed(4)) : 0,
        },
        trends: {
          grossRevenuePct: calcTrendPct(grossRevenue, Number(prevQueryAgg?._sum.chargedAmount || 0)),
          platformRevenuePct: calcTrendPct(platformRevenue, Number(prevQueryAgg?._sum.platformRevenueAmount || 0)),
          partnerCommissionsPct: calcTrendPct(partnerCommissions, Number(prevQueryAgg?._sum.partnerShareAmount || 0)),
          internalCostPct: calcTrendPct(internalCost, Number(prevQueryAgg?._sum.internalCostSnapshot || 0)),
          totalQueriesPct: calcTrendPct(totalQueries, prevQueryAgg?._count.id || 0),
        },
        operational: {
          totalQueries,
          activeClients,
          pfClients,
          pjClients,
          prePaidClients,
          postPaidClients,
          activeWhiteLabels,
          activeReferrals,
          receivablesAmount: Number(receivables._sum.totalAmount || 0),
        },
        charts: {
          revenueSeries,
          queriesByProduct,
          whiteLabelProduction: topWl,
          financialShare: {
            totalRevenue: grossRevenue,
            platformAmount: platformRevenue,
            partnerAmount: partnerCommissions,
            platformPct,
            partnerPct,
          },
        },
        recentActivities: recentActivities.map((q) => ({
          id: q.id,
          createdAt: q.createdAt,
          clientName: q.client.name,
          productName: q.product.name,
          amount: Number(q.chargedAmount),
          origin:
            q.partner?.siteName || q.partner?.artisticName || q.partner?.responsibleName || 'Venda Direta',
          status: q.status,
        })),
        intelligence,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/intelligence', async (req, res, next) => {
  try {
    const data = await getVehicleIntelligence({
      from: req.query.from ? new Date(String(req.query.from)) : undefined,
      to: req.query.to ? new Date(String(req.query.to)) : undefined,
      state: req.query.state ? String(req.query.state) : undefined,
      brand: req.query.brand ? String(req.query.brand) : undefined,
    });
    res.json({ success: true, intelligence: data });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// MARKETING (CRUD DE MATERIAIS PARA O PAINEL DO PARCEIRO)
// ============================================================================

const marketingSchema = z.object({
  title: z.string().trim().min(2, 'Informe o título do material.'),
  category: z.string().trim().min(2, 'Informe a categoria.'),
  imageUrl: z.string().url('Informe uma URL válida da imagem.'),
  suggestedCopy: z.string().trim().min(5, 'Informe o texto sugerido de divulgação.'),
  isActive: z.boolean().optional(),
});

router.get('/marketing-assets', async (_req, res, next) => {
  try {
    const assets = await prisma.marketingAsset.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ success: true, assets });
  } catch (err) {
    next(err);
  }
});

router.post('/marketing-assets', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = marketingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }
    const asset = await prisma.marketingAsset.create({
      data: {
        title: parsed.data.title,
        category: parsed.data.category,
        imageUrl: parsed.data.imageUrl,
        suggestedCopy: parsed.data.suggestedCopy,
        isActive: parsed.data.isActive ?? true,
      },
    });
    await recordAudit({
      userId: req.auth!.userId,
      action: 'MARKETING_ASSET_CREATED',
      entityType: 'MarketingAsset',
      entityId: asset.id,
      newData: asset,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.status(201).json({ success: true, asset });
  } catch (err) {
    next(err);
  }
});

router.delete('/marketing-assets/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.marketingAsset.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Material de marketing não encontrado.' });
      return;
    }
    await prisma.marketingAsset.delete({ where: { id: existing.id } });
    await recordAudit({
      userId: req.auth!.userId,
      action: 'MARKETING_ASSET_DELETED',
      entityType: 'MarketingAsset',
      entityId: existing.id,
      previousData: existing,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, message: 'Material removido com sucesso.' });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// SUPORTE / CHAMADOS E FAQ (GESTÃO SUPER ADMIN)
// ============================================================================

router.get('/support/tickets', async (_req, res, next) => {
  try {
    const tickets = await prisma.supportTicket.findMany({
      include: {
        partner: { select: { siteName: true, artisticName: true, responsibleName: true } },
        messages: {
          orderBy: { createdAt: 'asc' },
          include: { sender: { select: { name: true, role: true } } },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
    res.json({ success: true, tickets });
  } catch (err) {
    next(err);
  }
});

router.post('/support/tickets/:id/reply', async (req: AuthenticatedRequest, res, next) => {
  try {
    const content = String(req.body?.content || '').trim();
    const status = (req.body?.status as SupportTicketStatus) || 'ANSWERED';
    if (!content) {
      res.status(400).json({ success: false, message: 'Digite uma resposta antes de enviar.' });
      return;
    }
    const msg = await prisma.supportMessage.create({
      data: {
        ticketId: req.params.id,
        senderId: req.auth!.userId,
        content,
      },
    });
    await prisma.supportTicket.update({
      where: { id: req.params.id },
      data: { status },
    });
    res.status(201).json({ success: true, message: msg });
  } catch (err) {
    next(err);
  }
});

router.get('/faq', async (_req, res, next) => {
  try {
    const items = await prisma.faqItem.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] });
    res.json({ success: true, items });
  } catch (err) {
    next(err);
  }
});

router.post('/faq', async (req, res, next) => {
  try {
    const question = String(req.body?.question || '').trim();
    const answer = String(req.body?.answer || '').trim();
    if (!question || !answer) {
      res.status(400).json({ success: false, message: 'Informe pergunta e resposta.' });
      return;
    }
    const item = await prisma.faqItem.create({
      data: {
        question,
        answer,
        category: req.body?.category ? String(req.body.category).trim() : null,
      },
    });
    res.status(201).json({ success: true, item });
  } catch (err) {
    next(err);
  }
});

router.delete('/faq/:id', async (req, res, next) => {
  try {
    await prisma.faqItem.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: 'Pergunta removida.' });
  } catch (err) {
    next(err);
  }
});

export default router;
