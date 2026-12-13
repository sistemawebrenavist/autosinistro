import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { recordAudit } from './auditService';

export interface PartnerBalanceSummary {
  totalGenerated: number;
  totalReleased: number;
  pendingBalance: number;
  reservedBalance: number;
  availableBalance: number;
  totalPaid: number;
}

/**
 * Calcula todos os saldos do parceiro exclusivamente a partir de lançamentos financeiros (LedgerEntry).
 */
export async function getPartnerBalances(partnerId: string): Promise<PartnerBalanceSummary> {
  const grouped = await prisma.ledgerEntry.groupBy({
    by: ['entryType'],
    where: { ownerType: 'PARTNER', partnerId },
    _sum: { amount: true },
  });

  const sumOf = (type: string) => {
    const row = grouped.find((g) => g.entryType === type);
    return row?._sum.amount ? Number(row._sum.amount) : 0;
  };

  const pending = sumOf('COMMISSION_PENDING');
  const released = sumOf('COMMISSION_RELEASED');
  const reserved = Math.abs(sumOf('PAYOUT_RESERVE'));
  const refunded = sumOf('PAYOUT_REFUND');
  const settled = Math.abs(sumOf('PAYOUT_SETTLED'));

  const netReserved = Math.max(0, reserved - refunded - settled);
  const available = Math.max(0, Number((released - netReserved - settled).toFixed(2)));
  const totalGenerated = Number((pending + released).toFixed(2));

  return {
    totalGenerated,
    totalReleased: Number(released.toFixed(2)),
    pendingBalance: Number(pending.toFixed(2)),
    reservedBalance: Number(netReserved.toFixed(2)),
    availableBalance: available,
    totalPaid: Number(settled.toFixed(2)),
  };
}

function generatePayoutProtocol(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rnd = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `REP-${y}${m}${d}-${rnd}`;
}

export async function createPartnerPayoutRequest(params: {
  partnerId: string;
  requestedByUserId: string;
  amount: number;
  notes?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  if (params.amount <= 0) {
    throw Object.assign(new Error('Informe um valor maior que zero para o repasse.'), { status: 400 });
  }

  const partner = await prisma.partner.findUnique({ where: { id: params.partnerId } });
  if (!partner) {
    throw Object.assign(new Error('Operação parceira não encontrada.'), { status: 404 });
  }

  if (!partner.pixKey && (!partner.bankCode || !partner.bankAgency || !partner.bankAccount)) {
    throw Object.assign(
      new Error('Cadastre seus dados bancários ou chave Pix em Minha Conta antes de solicitar repasse.'),
      { status: 400 }
    );
  }

  const balances = await getPartnerBalances(params.partnerId);
  if (params.amount > balances.availableBalance) {
    throw Object.assign(
      new Error('O valor solicitado é maior do que o seu saldo disponível para repasse.'),
      { status: 400 }
    );
  }

  const protocol = generatePayoutProtocol();

  const payout = await prisma.$transaction(async (tx) => {
    const last = await tx.ledgerEntry.findFirst({
      where: { ownerType: 'PARTNER', partnerId: params.partnerId },
      orderBy: { createdAt: 'desc' },
    });
    const currentLedger = last ? Number(last.balanceAfter) : 0;
    const balanceAfter = Number((currentLedger - params.amount).toFixed(2));

    const created = await tx.payoutRequest.create({
      data: {
        protocol,
        partnerId: params.partnerId,
        amount: new Prisma.Decimal(params.amount),
        bankSnapshotJson: {
          holderName: partner.bankHolderName || partner.responsibleName,
          holderDoc: partner.bankHolderDoc || partner.responsibleCpf,
          bankCode: partner.bankCode,
          bankName: partner.bankName,
          bankAgency: partner.bankAgency,
          bankAccount: partner.bankAccount,
          bankAccountType: partner.bankAccountType,
          pixKeyType: partner.pixKeyType,
          pixKey: partner.pixKey,
        },
        status: 'REQUESTED',
        notes: params.notes || null,
      },
    });

    await tx.ledgerEntry.create({
      data: {
        ownerType: 'PARTNER',
        partnerId: params.partnerId,
        entryType: 'PAYOUT_RESERVE',
        amount: new Prisma.Decimal(-params.amount),
        balanceAfter: new Prisma.Decimal(balanceAfter),
        description: `Valor reservado para solicitação de repasse ${protocol}`,
        referenceType: 'PayoutRequest',
        referenceId: created.id,
        createdByUserId: params.requestedByUserId,
      },
    });

    return created;
  });

  await recordAudit({
    userId: params.requestedByUserId,
    action: 'PAYOUT_REQUESTED',
    entityType: 'PayoutRequest',
    entityId: payout.id,
    newData: { protocol: payout.protocol, amount: payout.amount, partnerId: payout.partnerId },
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return payout;
}

export async function rejectOrCancelPayoutRequest(params: {
  payoutId: string;
  actorUserId: string;
  nextStatus: 'REJECTED' | 'CANCELLED';
  reason: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const existing = await prisma.payoutRequest.findUnique({ where: { id: params.payoutId } });
  if (!existing) {
    throw Object.assign(new Error('Solicitação de repasse não encontrada.'), { status: 404 });
  }
  if (!['REQUESTED', 'IN_ANALYSIS', 'APPROVED'].includes(existing.status)) {
    throw Object.assign(new Error('Esta solicitação não pode mais ser recusada ou cancelada.'), {
      status: 400,
    });
  }

  const amount = Number(existing.amount);

  const updated = await prisma.$transaction(async (tx) => {
    const last = await tx.ledgerEntry.findFirst({
      where: { ownerType: 'PARTNER', partnerId: existing.partnerId },
      orderBy: { createdAt: 'desc' },
    });
    const currentLedger = last ? Number(last.balanceAfter) : 0;
    const balanceAfter = Number((currentLedger + amount).toFixed(2));

    const next = await tx.payoutRequest.update({
      where: { id: existing.id },
      data: {
        status: params.nextStatus,
        rejectionReason: params.reason,
        reviewedByUserId: params.actorUserId,
        reviewedAt: new Date(),
      },
    });

    await tx.ledgerEntry.create({
      data: {
        ownerType: 'PARTNER',
        partnerId: existing.partnerId,
        entryType: 'PAYOUT_REFUND',
        amount: new Prisma.Decimal(amount),
        balanceAfter: new Prisma.Decimal(balanceAfter),
        description: `Estorno de reserva do repasse ${existing.protocol} (${params.reason})`,
        referenceType: 'PayoutRequest',
        referenceId: existing.id,
        createdByUserId: params.actorUserId,
      },
    });

    return next;
  });

  await recordAudit({
    userId: params.actorUserId,
    action: params.nextStatus === 'REJECTED' ? 'PAYOUT_REJECTED' : 'PAYOUT_CANCELLED',
    entityType: 'PayoutRequest',
    entityId: updated.id,
    previousData: { status: existing.status },
    newData: { status: updated.status, reason: params.reason },
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return updated;
}

export async function markPayoutAsPaid(params: {
  payoutId: string;
  actorUserId: string;
  receiptUrl?: string | null;
  notes?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const existing = await prisma.payoutRequest.findUnique({ where: { id: params.payoutId } });
  if (!existing) {
    throw Object.assign(new Error('Solicitação de repasse não encontrada.'), { status: 404 });
  }
  if (!['REQUESTED', 'IN_ANALYSIS', 'APPROVED'].includes(existing.status)) {
    throw Object.assign(new Error('Esta solicitação não está apta para registro de pagamento.'), {
      status: 400,
    });
  }

  const amount = Number(existing.amount);

  const updated = await prisma.$transaction(async (tx) => {
    const last = await tx.ledgerEntry.findFirst({
      where: { ownerType: 'PARTNER', partnerId: existing.partnerId },
      orderBy: { createdAt: 'desc' },
    });
    const balanceAfter = last ? Number(last.balanceAfter) : 0;

    const next = await tx.payoutRequest.update({
      where: { id: existing.id },
      data: {
        status: 'PAID',
        receiptUrl: params.receiptUrl || null,
        notes: params.notes || existing.notes,
        reviewedByUserId: params.actorUserId,
        reviewedAt: new Date(),
        paidAt: new Date(),
      },
    });

    await tx.ledgerEntry.create({
      data: {
        ownerType: 'PARTNER',
        partnerId: existing.partnerId,
        entryType: 'PAYOUT_SETTLED',
        amount: new Prisma.Decimal(-amount),
        balanceAfter: new Prisma.Decimal(balanceAfter),
        description: `Pagamento realizado do repasse ${existing.protocol}`,
        referenceType: 'PayoutRequest',
        referenceId: existing.id,
        createdByUserId: params.actorUserId,
      },
    });

    return next;
  });

  await recordAudit({
    userId: params.actorUserId,
    action: 'PAYOUT_PAID',
    entityType: 'PayoutRequest',
    entityId: updated.id,
    previousData: { status: existing.status },
    newData: { status: updated.status, receiptUrl: updated.receiptUrl, paidAt: updated.paidAt },
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  return updated;
}
