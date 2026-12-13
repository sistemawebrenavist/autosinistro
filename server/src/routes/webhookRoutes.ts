import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';
import { env } from '../config/env';
import { logger } from '../utils/logger';

const router = Router();

/**
 * Retorno automático de pagamento InfinitePay (idempotente).
 */
router.post('/infinitepay', async (req, res, next) => {
  try {
    if (env.INFINITEPAY_WEBHOOK_SECRET) {
      const provided = String(req.headers['x-webhook-secret'] || '');
      if (provided !== env.INFINITEPAY_WEBHOOK_SECRET) {
        res.status(401).json({ success: false, message: 'Assinatura de confirmação inválida.' });
        return;
      }
    }

    const orderNsu = String(req.body?.order_nsu || req.body?.orderNsu || '').trim();
    const transactionNsu = req.body?.transaction_nsu ? String(req.body.transaction_nsu) : null;
    const paidAmount = req.body?.paid_amount ? Number(req.body.paid_amount) / 100 : null;

    if (!orderNsu) {
      res.status(400).json({ success: false, message: 'Identificador do pedido ausente.' });
      return;
    }

    const payment = await prisma.payment.findUnique({ where: { orderNsu } });
    if (!payment) {
      logger.warn(`[INFINITEPAY] Pedido ${orderNsu} não encontrado.`);
      res.status(404).json({ success: false, message: 'Pagamento não localizado.' });
      return;
    }

    if (payment.status === 'PAID') {
      res.json({ success: true, message: 'Pagamento já processado anteriormente.' });
      return;
    }

    const finalAmount = paidAmount ?? Number(payment.amount);

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'PAID',
          transactionNsu,
          paidAmount: new Prisma.Decimal(finalAmount),
          paidAt: new Date(),
        },
      });

      if (payment.invoiceId) {
        await tx.invoice.update({
          where: { id: payment.invoiceId },
          data: { status: 'PAID', paidAt: new Date() },
        });
      } else {
        const last = await tx.ledgerEntry.findFirst({
          where: { ownerType: 'CLIENT', clientId: payment.clientId },
          orderBy: { createdAt: 'desc' },
        });
        const current = last ? Number(last.balanceAfter) : 0;
        await tx.ledgerEntry.create({
          data: {
            ownerType: 'CLIENT',
            clientId: payment.clientId,
            entryType: 'RECHARGE',
            amount: new Prisma.Decimal(finalAmount),
            balanceAfter: new Prisma.Decimal(Number((current + finalAmount).toFixed(2))),
            description: `Recarga confirmada via InfinitePay (${orderNsu})`,
            referenceType: 'Payment',
            referenceId: payment.id,
          },
        });
      }
    });

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
