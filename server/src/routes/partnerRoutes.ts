import crypto from 'crypto';
import { Router } from 'express';
import { BankAccountType, OccurrenceCategory, PixKeyType, QueryStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database';
import {
  AuthenticatedRequest,
  requireAuth,
  requirePartnerScope,
  requireRoles,
} from '../middlewares/authMiddleware';
import { recordAudit } from '../services/auditService';
import { getVehicleIntelligence } from '../services/intelligenceService';
import {
  createPartnerPayoutRequest,
  getPartnerBalances,
  rejectOrCancelPayoutRequest,
} from '../services/ledgerService';
import { addressSchema, maskDocumentPartial, onlyDigits } from '../validators/addressValidator';

const router = Router();

router.use(
  requireAuth,
  requireRoles('WHITE_LABEL_ADMIN', 'REFERRAL_PARTNER'),
  requirePartnerScope
);

// ============================================================================
// 1. PAINEL DE CONTROLE DO PARCEIRO
// ============================================================================

function resolvePartnerPeriod(period?: string): { from: Date; to: Date } {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  switch (period) {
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
    case 'last_month':
      return {
        from: new Date(now.getFullYear(), now.getMonth() - 1, 1),
        to: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999),
      };
    case 'this_year':
      return { from: new Date(now.getFullYear(), 0, 1), to: endOfDay(now) };
    case 'this_month':
    default:
      return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: endOfDay(now) };
  }
}

function calcPartnerTrendPct(current: number, previous: number): number | null {
  if (!previous || previous <= 0) return null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

router.get('/dashboard', async (req: AuthenticatedRequest, res, next) => {
  try {
    const partnerId = req.auth!.partnerId!;
    const periodParam = req.query.period ? String(req.query.period) : 'this_month';
    const { from, to } = resolvePartnerPeriod(periodParam);
    const spanMs = Math.max(to.getTime() - from.getTime(), 86400000);
    const prevRange = { gte: new Date(from.getTime() - spanMs), lte: new Date(from.getTime() - 1) };

    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      partner,
      balances,
      periodQueries,
      prevPeriodQueries,
      totalClients,
      activeClients,
      newClientsPeriod,
      prevNewClientsPeriod,
      creditQueries,
      vehicleQueries,
      referralQueries,
      whiteLabelQueries,
      visitsCount,
      sixMonthRaw,
      intelligence,
      marketingAssets,
      primaryLink,
      answeredTicketsCount,
    ] = await Promise.all([
      prisma.partner.findUnique({
        where: { id: partnerId },
        select: {
          id: true,
          type: true,
          siteName: true,
          artisticName: true,
          responsibleName: true,
          customDomain: true,
          logoUrl: true,
        },
      }),
      getPartnerBalances(partnerId),
      prisma.query.aggregate({
        where: { partnerId, status: 'COMPLETED', createdAt: { gte: from, lte: to } },
        _count: { id: true },
        _sum: { chargedAmount: true, partnerShareAmount: true },
      }),
      prisma.query.aggregate({
        where: { partnerId, status: 'COMPLETED', createdAt: prevRange },
        _count: { id: true },
        _sum: { chargedAmount: true, partnerShareAmount: true },
      }),
      prisma.client.count({ where: { partnerId, status: { not: 'ARCHIVED' } } }),
      prisma.client.count({ where: { partnerId, status: 'ACTIVE' } }),
      prisma.client.count({ where: { partnerId, createdAt: { gte: from, lte: to } } }),
      prisma.client.count({ where: { partnerId, createdAt: prevRange } }),
      prisma.query.count({
        where: {
          partnerId,
          status: 'COMPLETED',
          createdAt: { gte: from, lte: to },
          product: { category: { in: ['CREDIT_PF', 'CREDIT_PJ'] } },
        },
      }),
      prisma.query.count({
        where: {
          partnerId,
          status: 'COMPLETED',
          createdAt: { gte: from, lte: to },
          product: { category: { in: ['VEHICLE_ESSENTIAL', 'VEHICLE_COMPLETE'] } },
        },
      }),
      prisma.query.count({
        where: {
          partnerId,
          status: 'COMPLETED',
          createdAt: { gte: from, lte: to },
          origin: { in: ['REFERRAL_LINK', 'COUPON'] },
        },
      }),
      prisma.query.count({
        where: {
          partnerId,
          status: 'COMPLETED',
          createdAt: { gte: from, lte: to },
          origin: 'WHITE_LABEL',
        },
      }),
      prisma.referralVisit.count({ where: { referralLink: { partnerId } } }),
      prisma.query.findMany({
        where: { partnerId, status: 'COMPLETED', createdAt: { gte: sixMonthsAgo } },
        select: { createdAt: true, chargedAmount: true, partnerShareAmount: true },
      }),
      getVehicleIntelligence({ partnerId, from, to }),
      prisma.marketingAsset.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
        take: 3,
        select: { id: true, title: true, category: true, imageUrl: true, suggestedCopy: true },
      }),
      prisma.referralLink.findFirst({
        where: { partnerId, isActive: true },
        select: { slug: true },
      }),
      prisma.supportTicket.count({ where: { partnerId, status: 'ANSWERED' } }),
    ]);

    const monthlySeriesMap = new Map<
      string,
      { month: string; queries: number; revenue: number; partnerShare: number }
    >();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const rawLabel = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
      const label = rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1);
      monthlySeriesMap.set(key, { month: label, queries: 0, revenue: 0, partnerShare: 0 });
    }

    for (const q of sixMonthRaw) {
      const key = `${q.createdAt.getFullYear()}-${String(q.createdAt.getMonth() + 1).padStart(2, '0')}`;
      const bucket = monthlySeriesMap.get(key);
      if (bucket) {
        bucket.queries += 1;
        bucket.revenue = Number((bucket.revenue + Number(q.chargedAmount)).toFixed(2));
        bucket.partnerShare = Number((bucket.partnerShare + Number(q.partnerShareAmount)).toFixed(2));
      }
    }

    const buyingClients = await prisma.query.groupBy({
      by: ['clientId'],
      where: { partnerId, status: 'COMPLETED' },
    });

    const periodQueriesCount = periodQueries._count.id;
    const periodTotalGenerated = Number(periodQueries._sum.chargedAmount || 0);
    const periodPartnerShare = Number(periodQueries._sum.partnerShareAmount || 0);

    const totalOccurrences = intelligence.occurrences.reduce((acc, o) => acc + o.count, 0);
    const vehiclesWithOccurrencesPct =
      intelligence.totalDistinctVehicles > 0
        ? Math.min(100, Number(((totalOccurrences / intelligence.totalDistinctVehicles) * 100).toFixed(0)))
        : 0;

    res.json({
      success: true,
      dashboard: {
        partner,
        alertsCount: answeredTicketsCount,
        primaryReferralCode: primaryLink?.slug || null,
        updatedAt: new Date().toISOString(),
        financial: {
          monthTotalGenerated: periodTotalGenerated,
          monthPartnerShare: periodPartnerShare,
          availableBalance: balances.availableBalance,
          totalPaid: balances.totalPaid,
        },
        trends: {
          generatedPct: calcPartnerTrendPct(periodTotalGenerated, Number(prevPeriodQueries._sum.chargedAmount || 0)),
          partnerSharePct: calcPartnerTrendPct(periodPartnerShare, Number(prevPeriodQueries._sum.partnerShareAmount || 0)),
          queriesPct: calcPartnerTrendPct(periodQueriesCount, prevPeriodQueries._count.id),
          newClientsPct: calcPartnerTrendPct(newClientsPeriod, prevNewClientsPeriod),
        },
        production: {
          monthQueries: periodQueriesCount,
          totalClients,
          activeClients,
          newClientsMonth: newClientsPeriod,
          creditQueries,
          vehicleQueries,
          referralQueries,
          whiteLabelQueries,
          referralPct: periodQueriesCount > 0 ? Number(((referralQueries / periodQueriesCount) * 100).toFixed(1)) : 0,
          whiteLabelPct: periodQueriesCount > 0 ? Number(((whiteLabelQueries / periodQueriesCount) * 100).toFixed(1)) : 0,
        },
        monthlySeries: Array.from(monthlySeriesMap.values()),
        intelligence: {
          ...intelligence,
          vehiclesWithOccurrencesPct,
        },
        marketingAssets,
        funnel: {
          visits: visitsCount,
          signups: totalClients,
          buyers: buyingClients.length,
          signupConversionPct:
            visitsCount > 0 ? Number(((totalClients / visitsCount) * 100).toFixed(2)) : 0,
          buyerConversionPct:
            totalClients > 0 ? Number(((buyingClients.length / totalClients) * 100).toFixed(2)) : 0,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 2. MEUS CLIENTES (CPF/CNPJ PARCIALMENTE MASCARADO NO SERVIDOR)
// ============================================================================

router.get('/clients', async (req: AuthenticatedRequest, res, next) => {
  try {
    const partnerId = req.auth!.partnerId!;
    const clients = await prisma.client.findMany({
      where: { partnerId, status: { not: 'ARCHIVED' } },
      select: {
        id: true,
        name: true,
        document: true,
        personType: true,
        billingMode: true,
        status: true,
        createdAt: true,
        queries: {
          where: { status: 'COMPLETED' },
          select: { chargedAmount: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      clients: clients.map((c) => ({
        id: c.id,
        name: c.name,
        maskedDocument: maskDocumentPartial(c.document),
        personType: c.personType,
        billingMode: c.billingMode,
        status: c.status,
        createdAt: c.createdAt,
        totalQueries: c.queries.length,
        totalConsumed: Number(
          c.queries.reduce((acc, q) => acc + Number(q.chargedAmount), 0).toFixed(2)
        ),
        lastActivityAt: c.queries[0]?.createdAt ?? null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 3. PRODUÇÃO E CONSULTAS (SEM CUSTO INTERNO E SEM MARGEM DA PLATAFORMA)
// ============================================================================

router.get('/queries', async (req: AuthenticatedRequest, res, next) => {
  try {
    const partnerId = req.auth!.partnerId!;
    const from = req.query.from ? new Date(String(req.query.from)) : undefined;
    const to = req.query.to ? new Date(String(req.query.to)) : undefined;
    const state = req.query.state ? String(req.query.state).toUpperCase() : undefined;
    const status = req.query.status as QueryStatus | undefined;
    const occurrence = req.query.occurrence as OccurrenceCategory | undefined;

    const queries = await prisma.query.findMany({
      where: {
        partnerId,
        ...(from || to
          ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
          : {}),
        ...(state ? { state } : {}),
        ...(status ? { status } : {}),
        ...(occurrence ? { occurrences: { some: { category: occurrence } } } : {}),
      },
      select: {
        id: true,
        createdAt: true,
        vehiclePlate: true,
        targetIdentifier: true,
        city: true,
        state: true,
        chargedAmount: true,
        partnerShareAmount: true,
        status: true,
        client: { select: { name: true } },
        product: { select: { name: true } },
        occurrences: { select: { category: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });

    res.json({
      success: true,
      rows: queries.map((q) => ({
        id: q.id,
        createdAt: q.createdAt,
        clientName: q.client.name,
        plate: q.vehiclePlate || q.targetIdentifier,
        productName: q.product.name,
        city: q.city || '',
        state: q.state || '',
        chargedAmount: Number(q.chargedAmount),
        partnerShareAmount: Number(q.partnerShareAmount),
        status: q.status,
        occurrences: q.occurrences.map((o) => o.category),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 4. INTELIGÊNCIA VEICULAR E GEOGRÁFICA DO PARCEIRO (AGREGADA, SEM PII)
// ============================================================================

router.get('/intelligence', async (req: AuthenticatedRequest, res, next) => {
  try {
    const partnerId = req.auth!.partnerId!;
    const data = await getVehicleIntelligence({
      partnerId,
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
// 5. FINANCEIRO DO PARCEIRO E SOLICITAÇÃO DE REPASSE
// ============================================================================

router.get('/finance', async (req: AuthenticatedRequest, res, next) => {
  try {
    const partnerId = req.auth!.partnerId!;
    const [balances, ledger, payouts, bank] = await Promise.all([
      getPartnerBalances(partnerId),
      prisma.ledgerEntry.findMany({
        where: { ownerType: 'PARTNER', partnerId },
        select: {
          id: true,
          entryType: true,
          amount: true,
          balanceAfter: true,
          description: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.payoutRequest.findMany({
        where: { partnerId },
        select: {
          id: true,
          protocol: true,
          amount: true,
          status: true,
          receiptUrl: true,
          rejectionReason: true,
          createdAt: true,
          paidAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.partner.findUnique({
        where: { id: partnerId },
        select: {
          bankHolderName: true,
          bankHolderDoc: true,
          bankCode: true,
          bankName: true,
          bankAgency: true,
          bankAccount: true,
          bankAccountType: true,
          pixKeyType: true,
          pixKey: true,
        },
      }),
    ]);

    res.json({ success: true, balances, ledger, payouts, bank });
  } catch (err) {
    next(err);
  }
});

router.post('/finance/payouts', async (req: AuthenticatedRequest, res, next) => {
  try {
    const amount = Number(req.body?.amount);
    const notes = req.body?.notes ? String(req.body.notes).trim() : null;
    const payout = await createPartnerPayoutRequest({
      partnerId: req.auth!.partnerId!,
      requestedByUserId: req.auth!.userId,
      amount,
      notes,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.status(201).json({ success: true, payout });
  } catch (err) {
    next(err);
  }
});

router.post('/finance/payouts/:id/cancel', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.payoutRequest.findFirst({
      where: { id: req.params.id, partnerId: req.auth!.partnerId! },
    });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Solicitação de repasse não encontrada.' });
      return;
    }
    if (existing.status !== 'REQUESTED') {
      res.status(400).json({
        success: false,
        message: 'Somente solicitações recém-enviadas podem ser canceladas.',
      });
      return;
    }
    const payout = await rejectOrCancelPayoutRequest({
      payoutId: existing.id,
      actorUserId: req.auth!.userId,
      nextStatus: 'CANCELLED',
      reason: 'Cancelado pelo parceiro',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, payout });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 6. MARKETING E MEU LINK DE INDICAÇÃO
// ============================================================================

router.get('/marketing', async (req: AuthenticatedRequest, res, next) => {
  try {
    const partnerId = req.auth!.partnerId!;
    const [assets, link, partner] = await Promise.all([
      prisma.marketingAsset.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.referralLink.findFirst({
        where: { partnerId, isActive: true },
        include: { coupon: { select: { code: true } } },
      }),
      prisma.partner.findUnique({
        where: { id: partnerId },
        select: { customDomain: true, siteName: true },
      }),
    ]);

    const exclusiveUrl = partner?.customDomain
      ? `https://${partner.customDomain}`
      : link
        ? `https://autosinistros.com.br/?ref=${link.slug}`
        : null;

    res.json({
      success: true,
      assets,
      exclusiveUrl,
      couponCode: link?.coupon?.code ?? null,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/referral-link', async (req: AuthenticatedRequest, res, next) => {
  try {
    const partnerId = req.auth!.partnerId!;
    const [partner, links, clientsCount, queriesAgg] = await Promise.all([
      prisma.partner.findUnique({
        where: { id: partnerId },
        select: { type: true, siteName: true, customDomain: true },
      }),
      prisma.referralLink.findMany({
        where: { partnerId },
        include: {
          coupon: { select: { code: true, isActive: true } },
          _count: { select: { visits: true } },
        },
      }),
      prisma.client.count({ where: { partnerId } }),
      prisma.query.aggregate({
        where: { partnerId, status: 'COMPLETED' },
        _count: { id: true },
        _sum: { chargedAmount: true, partnerShareAmount: true },
      }),
    ]);

    res.json({
      success: true,
      partner,
      links,
      stats: {
        visits: links.reduce((acc, l) => acc + l._count.visits, 0),
        signups: clientsCount,
        queriesCount: queriesAgg._count.id,
        totalGenerated: Number(queriesAgg._sum.chargedAmount || 0),
        partnerShare: Number(queriesAgg._sum.partnerShareAmount || 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 7. MINHA CONTA (DADOS PESSOAIS, COMERCIAIS, BANCÁRIOS E SEGURANÇA)
// ============================================================================

router.get('/account', async (req: AuthenticatedRequest, res, next) => {
  try {
    const partnerId = req.auth!.partnerId!;
    const [partner, accessLogs] = await Promise.all([
      prisma.partner.findUnique({
        where: { id: partnerId },
        select: {
          id: true,
          type: true,
          responsibleName: true,
          responsibleCpf: true,
          responsibleEmail: true,
          responsiblePhone: true,
          zipCode: true,
          street: true,
          number: true,
          complement: true,
          neighborhood: true,
          city: true,
          state: true,
          siteName: true,
          customDomain: true,
          logoUrl: true,
          supportEmail: true,
          supportPhone: true,
          bankHolderName: true,
          bankHolderDoc: true,
          bankCode: true,
          bankName: true,
          bankAgency: true,
          bankAccount: true,
          bankAccountType: true,
          pixKeyType: true,
          pixKey: true,
        },
      }),
      prisma.accessLog.findMany({
        where: { userId: req.auth!.userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    res.json({ success: true, partner, accessLogs });
  } catch (err) {
    next(err);
  }
});

const updateBankSchema = z.object({
  bankHolderName: z.string().trim().min(2, 'Informe o nome do titular.'),
  bankHolderDoc: z.string().transform(onlyDigits),
  bankCode: z.string().trim().optional().nullable(),
  bankName: z.string().trim().optional().nullable(),
  bankAgency: z.string().trim().optional().nullable(),
  bankAccount: z.string().trim().optional().nullable(),
  bankAccountType: z.nativeEnum(BankAccountType).optional().nullable(),
  pixKeyType: z.nativeEnum(PixKeyType).optional().nullable(),
  pixKey: z.string().trim().optional().nullable(),
});

router.put('/account/bank', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = updateBankSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const partnerId = req.auth!.partnerId!;
    const previous = await prisma.partner.findUnique({
      where: { id: partnerId },
      select: {
        bankHolderName: true,
        bankCode: true,
        bankAgency: true,
        bankAccount: true,
        pixKey: true,
      },
    });

    const updated = await prisma.partner.update({
      where: { id: partnerId },
      data: parsed.data,
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'PARTNER_BANK_UPDATED',
      entityType: 'Partner',
      entityId: partnerId,
      previousData: previous,
      newData: parsed.data,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, message: 'Dados bancários atualizados com sucesso.', partner: updated });
  } catch (err) {
    next(err);
  }
});

router.put('/account/address', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = addressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }
    const updated = await prisma.partner.update({
      where: { id: req.auth!.partnerId! },
      data: parsed.data,
    });
    res.json({ success: true, message: 'Endereço atualizado com sucesso.', partner: updated });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 8. SUPORTE / ATENDIMENTO DO PARCEIRO
// ============================================================================

router.get('/support', async (req: AuthenticatedRequest, res, next) => {
  try {
    const partnerId = req.auth!.partnerId!;
    const [tickets, faq] = await Promise.all([
      prisma.supportTicket.findMany({
        where: { partnerId },
        include: {
          messages: {
            orderBy: { createdAt: 'asc' },
            include: { sender: { select: { name: true, role: true } } },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.faqItem.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
      }),
    ]);

    res.json({ success: true, tickets, faq });
  } catch (err) {
    next(err);
  }
});

router.post('/support/tickets', async (req: AuthenticatedRequest, res, next) => {
  try {
    const subject = String(req.body?.subject || '').trim();
    const content = String(req.body?.content || '').trim();
    if (subject.length < 3 || content.length < 5) {
      res.status(400).json({
        success: false,
        message: 'Informe o assunto e descreva sua dúvida ou solicitação.',
      });
      return;
    }

    const protocol = `SUP-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const ticket = await prisma.supportTicket.create({
      data: {
        protocol,
        partnerId: req.auth!.partnerId!,
        subject,
        status: 'OPEN',
        messages: {
          create: {
            senderId: req.auth!.userId,
            content,
          },
        },
      },
      include: { messages: true },
    });

    res.status(201).json({ success: true, ticket });
  } catch (err) {
    next(err);
  }
});

export default router;
