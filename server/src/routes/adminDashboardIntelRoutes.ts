import { Router } from 'express';
import { SupportTicketStatus } from '@prisma/client';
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
      d.setDate(d.getDate() - 7);
      return { from: startOfDay(d), to: endOfDay(now) };
    }
    case '30d': {
      const d = new Date(now);
      d.setDate(d.getDate() - 30);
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
    default:
      return {};
  }
}

router.get('/dashboard', async (req, res, next) => {
  try {
    const { from, to } = resolvePeriod(
      req.query.period ? String(req.query.period) : undefined,
      req.query.from ? String(req.query.from) : undefined,
      req.query.to ? String(req.query.to) : undefined
    );
    const createdAt = from || to ? { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } : undefined;

    const [
      queryAgg,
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
    ] = await Promise.all([
      prisma.query.aggregate({
        where: { status: 'COMPLETED', ...(createdAt ? { createdAt } : {}) },
        _count: { id: true },
        _sum: {
          chargedAmount: true,
          platformRevenueAmount: true,
          partnerShareAmount: true,
          internalCostSnapshot: true,
        },
      }),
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
        where: createdAt ? { createdAt } : {},
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: {
          client: { select: { name: true } },
          product: { select: { name: true } },
          partner: { select: { siteName: true, artisticName: true, responsibleName: true } },
        },
      }),
      getVehicleIntelligence({ from, to }),
    ]);

    const totalQueries = queryAgg._count.id;
    const internalCost = Number(queryAgg._sum.internalCostSnapshot || 0);

    res.json({
      success: true,
      dashboard: {
        financial: {
          grossRevenue: Number(queryAgg._sum.chargedAmount || 0),
          platformRevenue: Number(queryAgg._sum.platformRevenueAmount || 0),
          partnerCommissions: Number(queryAgg._sum.partnerShareAmount || 0),
          payoutsPaid: Number(payoutsPaid._sum.amount || 0),
          payoutsPending: Number(payoutsPending._sum.amount || 0),
          queryInternalCosts: internalCost,
          avgQueryCost: totalQueries > 0 ? Number((internalCost / totalQueries).toFixed(4)) : 0,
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
