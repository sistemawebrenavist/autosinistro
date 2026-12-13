import { Router } from 'express';
import { InvoiceStatus, PayoutStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database';
import { AuthenticatedRequest, requireAuth, requireRoles } from '../middlewares/authMiddleware';
import { recordAudit } from '../services/auditService';
import { markPayoutAsPaid, rejectOrCancelPayoutRequest } from '../services/ledgerService';

const router = Router();

router.use(requireAuth, requireRoles('SUPER_ADMIN'));

function parseDateRange(reqQuery: Record<string, unknown>) {
  const from = reqQuery.from ? new Date(String(reqQuery.from)) : undefined;
  const to = reqQuery.to ? new Date(String(reqQuery.to)) : undefined;
  if (!from && !to) return undefined;
  return {
    ...(from && !Number.isNaN(from.getTime()) ? { gte: from } : {}),
    ...(to && !Number.isNaN(to.getTime()) ? { lte: to } : {}),
  };
}

// ============================================================================
// VISÃO FINANCEIRA CONSOLIDADA (EXCLUSIVA SUPER ADMIN)
// ============================================================================

router.get('/finance/summary', async (req, res, next) => {
  try {
    const createdAt = parseDateRange(req.query as Record<string, unknown>);

    const [queryTotals, payoutsPaid, payoutsPending, openInvoices] = await Promise.all([
      prisma.query.aggregate({
        where: { status: 'COMPLETED', ...(createdAt ? { createdAt } : {}) },
        _sum: {
          chargedAmount: true,
          discountAmount: true,
          partnerShareAmount: true,
          platformRevenueAmount: true,
          internalCostSnapshot: true,
        },
        _count: { id: true },
      }),
      prisma.payoutRequest.aggregate({
        where: { status: 'PAID', ...(createdAt ? { paidAt: createdAt } : {}) },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.payoutRequest.aggregate({
        where: { status: { in: ['REQUESTED', 'IN_ANALYSIS', 'APPROVED'] } },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.invoice.aggregate({
        where: { status: { in: ['OPEN', 'CLOSED', 'OVERDUE'] } },
        _sum: { totalAmount: true },
        _count: { id: true },
      }),
    ]);

    const grossRevenue = Number(queryTotals._sum.chargedAmount || 0);
    const platformRevenue = Number(queryTotals._sum.platformRevenueAmount || 0);
    const partnerCommissions = Number(queryTotals._sum.partnerShareAmount || 0);
    const queryInternalCosts = Number(queryTotals._sum.internalCostSnapshot || 0);
    const operationalResult = Number((platformRevenue - queryInternalCosts).toFixed(2));

    res.json({
      success: true,
      summary: {
        totalQueries: queryTotals._count.id,
        grossRevenue,
        platformRevenue,
        partnerCommissions,
        queryInternalCosts,
        avgQueryCost:
          queryTotals._count.id > 0
            ? Number((queryInternalCosts / queryTotals._count.id).toFixed(4))
            : 0,
        operationalResult,
        payoutsPaidAmount: Number(payoutsPaid._sum.amount || 0),
        payoutsPaidCount: payoutsPaid._count.id,
        payoutsPendingAmount: Number(payoutsPending._sum.amount || 0),
        payoutsPendingCount: payoutsPending._count.id,
        receivablesAmount: Number(openInvoices._sum.totalAmount || 0),
        receivablesCount: openInvoices._count.id,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// RECEBIMENTOS (PIX, CARTÃO, RECARGAS, FATURAS)
// ============================================================================

router.get('/finance/payments', async (_req, res, next) => {
  try {
    const payments = await prisma.payment.findMany({
      include: {
        client: { select: { id: true, name: true, document: true, billingMode: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    res.json({ success: true, payments });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// FATURAS E COBRANÇAS (PÓS-PAGO PJ)
// ============================================================================

router.get('/finance/invoices', async (req, res, next) => {
  try {
    const status = req.query.status as InvoiceStatus | undefined;
    const invoices = await prisma.invoice.findMany({
      where: { ...(status ? { status } : {}) },
      include: {
        client: { select: { id: true, name: true, document: true, billingDueDay: true } },
      },
      orderBy: { dueDate: 'desc' },
      take: 200,
    });
    res.json({ success: true, invoices });
  } catch (err) {
    next(err);
  }
});

const createInvoiceSchema = z.object({
  clientId: z.string().uuid('Selecione o cliente pós-pago.'),
  cycleStart: z.string().min(8, 'Informe o início do ciclo.'),
  cycleEnd: z.string().min(8, 'Informe o fim do ciclo.'),
  dueDate: z.string().min(8, 'Informe a data de vencimento.'),
  notes: z.string().trim().optional().nullable(),
});

router.post('/finance/invoices', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createInvoiceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const cycleStart = new Date(parsed.data.cycleStart);
    const cycleEnd = new Date(parsed.data.cycleEnd);

    const agg = await prisma.query.aggregate({
      where: {
        clientId: parsed.data.clientId,
        status: 'COMPLETED',
        createdAt: { gte: cycleStart, lte: cycleEnd },
      },
      _sum: { chargedAmount: true },
      _count: { id: true },
    });

    const invoice = await prisma.invoice.create({
      data: {
        clientId: parsed.data.clientId,
        cycleStart,
        cycleEnd,
        dueDate: new Date(parsed.data.dueDate),
        totalQueries: agg._count.id,
        totalAmount: agg._sum.chargedAmount || new Prisma.Decimal(0),
        status: 'OPEN',
        notes: parsed.data.notes || null,
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'INVOICE_GENERATED',
      entityType: 'Invoice',
      entityId: invoice.id,
      newData: invoice,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({ success: true, invoice });
  } catch (err) {
    next(err);
  }
});

router.post('/finance/invoices/:id/recalculate', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.invoice.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Fatura não encontrada.' });
      return;
    }
    if (existing.status !== 'OPEN') {
      res.status(400).json({ success: false, message: 'Apenas faturas em aberto podem ser recalculadas.' });
      return;
    }

    const agg = await prisma.query.aggregate({
      where: {
        clientId: existing.clientId,
        status: 'COMPLETED',
        createdAt: { gte: existing.cycleStart, lte: existing.cycleEnd },
      },
      _sum: { chargedAmount: true },
      _count: { id: true },
    });

    const invoice = await prisma.invoice.update({
      where: { id: existing.id },
      data: {
        totalQueries: agg._count.id,
        totalAmount: agg._sum.chargedAmount || new Prisma.Decimal(0),
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'INVOICE_RECALCULATED',
      entityType: 'Invoice',
      entityId: invoice.id,
      previousData: { totalQueries: existing.totalQueries, totalAmount: existing.totalAmount },
      newData: { totalQueries: invoice.totalQueries, totalAmount: invoice.totalAmount },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, invoice });
  } catch (err) {
    next(err);
  }
});

router.post('/finance/invoices/:id/mark-paid', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.invoice.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Fatura não encontrada.' });
      return;
    }
    if (existing.status === 'PAID' || existing.status === 'CANCELLED') {
      res.status(400).json({ success: false, message: 'Esta fatura já foi liquidada ou cancelada.' });
      return;
    }

    const invoice = await prisma.invoice.update({
      where: { id: existing.id },
      data: { status: 'PAID', paidAt: new Date() },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'INVOICE_PAID',
      entityType: 'Invoice',
      entityId: invoice.id,
      previousData: { status: existing.status },
      newData: { status: invoice.status, paidAt: invoice.paidAt },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, invoice });
  } catch (err) {
    next(err);
  }
});

router.delete('/finance/invoices/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.invoice.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Fatura não encontrada.' });
      return;
    }
    if (existing.status !== 'OPEN') {
      res.status(400).json({ success: false, message: 'Somente faturas em aberto podem ser canceladas.' });
      return;
    }
    const cancelled = await prisma.invoice.update({
      where: { id: existing.id },
      data: { status: 'CANCELLED' },
    });
    await recordAudit({
      userId: req.auth!.userId,
      action: 'INVOICE_CANCELLED',
      entityType: 'Invoice',
      entityId: cancelled.id,
      previousData: { status: existing.status },
      newData: { status: cancelled.status },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, message: 'Fatura cancelada com sucesso.' });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// PAGAMENTOS E REPASSES (FILA DE SOLICITAÇÕES DE SAQUE)
// ============================================================================

router.get('/finance/payouts', async (req, res, next) => {
  try {
    const status = req.query.status as PayoutStatus | undefined;
    const payouts = await prisma.payoutRequest.findMany({
      where: { ...(status ? { status } : {}) },
      include: {
        partner: {
          select: {
            id: true,
            type: true,
            siteName: true,
            artisticName: true,
            responsibleName: true,
            responsibleEmail: true,
          },
        },
        reviewedBy: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, payouts });
  } catch (err) {
    next(err);
  }
});

router.patch('/finance/payouts/:id/approve', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.payoutRequest.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Solicitação de repasse não encontrada.' });
      return;
    }
    const updated = await prisma.payoutRequest.update({
      where: { id: existing.id },
      data: {
        status: 'APPROVED',
        reviewedByUserId: req.auth!.userId,
        reviewedAt: new Date(),
      },
    });
    await recordAudit({
      userId: req.auth!.userId,
      action: 'PAYOUT_APPROVED',
      entityType: 'PayoutRequest',
      entityId: updated.id,
      previousData: { status: existing.status },
      newData: { status: updated.status },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, payout: updated });
  } catch (err) {
    next(err);
  }
});

router.patch('/finance/payouts/:id/reject', async (req: AuthenticatedRequest, res, next) => {
  try {
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 3) {
      res.status(400).json({ success: false, message: 'Informe o motivo da recusa.' });
      return;
    }
    const payout = await rejectOrCancelPayoutRequest({
      payoutId: req.params.id,
      actorUserId: req.auth!.userId,
      nextStatus: 'REJECTED',
      reason,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, payout });
  } catch (err) {
    next(err);
  }
});

router.patch('/finance/payouts/:id/mark-paid', async (req: AuthenticatedRequest, res, next) => {
  try {
    const receiptUrl = req.body?.receiptUrl ? String(req.body.receiptUrl).trim() : null;
    const notes = req.body?.notes ? String(req.body.notes).trim() : null;
    const payout = await markPayoutAsPaid({
      payoutId: req.params.id,
      actorUserId: req.auth!.userId,
      receiptUrl,
      notes,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, payout });
  } catch (err) {
    next(err);
  }
});

router.get('/finance/ledger', async (_req, res, next) => {
  try {
    const entries = await prisma.ledgerEntry.findMany({
      include: {
        client: { select: { name: true } },
        partner: { select: { siteName: true, responsibleName: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
    res.json({ success: true, entries });
  } catch (err) {
    next(err);
  }
});

export default router;
