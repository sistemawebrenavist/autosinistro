import { Router } from 'express';
import { OccurrenceCategory, QueryStatus } from '@prisma/client';
import { prisma } from '../config/database';
import { requireAuth, requireRoles } from '../middlewares/authMiddleware';

const router = Router();

router.use(requireAuth, requireRoles('SUPER_ADMIN'));

function buildDateFilter(from?: string, to?: string) {
  if (!from && !to) return undefined;
  const start = from ? new Date(from) : undefined;
  const end = to ? new Date(to) : undefined;
  return {
    ...(start && !Number.isNaN(start.getTime()) ? { gte: start } : {}),
    ...(end && !Number.isNaN(end.getTime()) ? { lte: end } : {}),
  };
}

router.get('/production/summary', async (req, res, next) => {
  try {
    const createdAt = buildDateFilter(
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );

    const where = createdAt ? { createdAt } : {};

    const [byStatus, byProductRaw, byOrigin, products] = await Promise.all([
      prisma.query.groupBy({
        by: ['status'],
        where,
        _count: { id: true },
        _sum: { chargedAmount: true },
      }),
      prisma.query.groupBy({
        by: ['productId'],
        where: { ...where, status: 'COMPLETED' },
        _count: { id: true },
        _sum: { chargedAmount: true, internalCostSnapshot: true },
      }),
      prisma.query.groupBy({
        by: ['origin'],
        where: { ...where, status: 'COMPLETED' },
        _count: { id: true },
        _sum: { chargedAmount: true },
      }),
      prisma.product.findMany({ select: { id: true, name: true, code: true } }),
    ]);

    const productMap = new Map(products.map((p) => [p.id, p]));

    const statusCount = (st: QueryStatus) =>
      byStatus.find((s) => s.status === st)?._count.id ?? 0;

    res.json({
      success: true,
      production: {
        completed: statusCount('COMPLETED'),
        error: statusCount('ERROR'),
        cancelled: statusCount('CANCELLED'),
        total: byStatus.reduce((acc, row) => acc + row._count.id, 0),
        byProduct: byProductRaw.map((row) => ({
          productId: row.productId,
          productName: productMap.get(row.productId)?.name || 'Produto removido',
          productCode: productMap.get(row.productId)?.code || '',
          count: row._count.id,
          revenue: Number(row._sum.chargedAmount || 0),
          internalCost: Number(row._sum.internalCostSnapshot || 0),
        })),
        byOrigin: byOrigin.map((row) => ({
          origin: row.origin,
          count: row._count.id,
          revenue: Number(row._sum.chargedAmount || 0),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/queries', async (req, res, next) => {
  try {
    const createdAt = buildDateFilter(
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );
    const productId = req.query.productId ? String(req.query.productId) : undefined;
    const status = req.query.status as QueryStatus | undefined;
    const state = req.query.state ? String(req.query.state).toUpperCase() : undefined;
    const occurrence = req.query.occurrence as OccurrenceCategory | undefined;
    const take = Math.min(Number(req.query.limit || 200), 1000);

    const rows = await prisma.query.findMany({
      where: {
        ...(createdAt ? { createdAt } : {}),
        ...(productId ? { productId } : {}),
        ...(status ? { status } : {}),
        ...(state ? { state } : {}),
        ...(occurrence ? { occurrences: { some: { category: occurrence } } } : {}),
      },
      include: {
        client: { select: { name: true, document: true } },
        partner: { select: { siteName: true, artisticName: true, responsibleName: true } },
        product: { select: { name: true, code: true } },
        occurrences: { select: { category: true } },
      },
      orderBy: { createdAt: 'desc' },
      take,
    });

    res.json({
      success: true,
      rows: rows.map((q) => ({
        id: q.id,
        createdAt: q.createdAt,
        plate: q.vehiclePlate || q.targetIdentifier,
        productName: q.product.name,
        clientName: q.client.name,
        origin: q.origin,
        partnerName:
          q.partner?.siteName || q.partner?.artisticName || q.partner?.responsibleName || 'Direto',
        city: q.city || '',
        state: q.state || '',
        chargedAmount: Number(q.chargedAmount),
        partnerShareAmount: Number(q.partnerShareAmount),
        platformRevenueAmount: Number(q.platformRevenueAmount),
        internalCost: Number(q.internalCostSnapshot),
        status: q.status,
        occurrences: q.occurrences.map((o) => o.category),
      })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
