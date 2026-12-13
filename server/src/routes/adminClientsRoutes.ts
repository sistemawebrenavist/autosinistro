import { Router } from 'express';
import crypto from 'crypto';
import { BillingMode, ClientStatus, PersonType, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database';
import { AuthenticatedRequest, requireAuth, requireRoles } from '../middlewares/authMiddleware';
import { recordAudit } from '../services/auditService';
import {
  addressSchema,
  isValidCnpj,
  isValidCpf,
  onlyDigits,
} from '../validators/addressValidator';

const router = Router();

router.use(requireAuth, requireRoles('SUPER_ADMIN'));

const clientBaseSchema = z
  .object({
    personType: z.nativeEnum(PersonType),
    document: z.string().transform(onlyDigits),
    name: z.string().trim().min(2, 'Informe o nome completo ou razão social.'),
    tradeName: z.string().trim().optional().nullable(),
    email: z.string().email('Informe um e-mail válido.'),
    phone: z.string().transform(onlyDigits).optional().nullable(),
    responsibleName: z.string().trim().optional().nullable(),
    address: addressSchema.optional().nullable(),
    billingMode: z.nativeEnum(BillingMode),
    creditLimit: z.coerce.number().nonnegative().optional().nullable(),
    billingDueDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
    status: z.nativeEnum(ClientStatus).optional(),
    partnerId: z.string().uuid().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.personType === 'PF' && !isValidCpf(data.document)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['document'],
        message: 'Informe um CPF válido.',
      });
    }
    if (data.personType === 'PJ' && !isValidCnpj(data.document)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['document'],
        message: 'Informe um CNPJ válido.',
      });
    }
    if (data.billingMode === 'POST_PAID' && !data.billingDueDay) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['billingDueDay'],
        message: 'Informe o dia de vencimento (1 a 31) para clientes pós-pagos.',
      });
    }
  });

async function getClientBalance(clientId: string): Promise<number> {
  const last = await prisma.ledgerEntry.findFirst({
    where: { ownerType: 'CLIENT', clientId },
    orderBy: { createdAt: 'desc' },
    select: { balanceAfter: true },
  });
  return last ? Number(last.balanceAfter) : 0;
}

router.get('/clients', async (req, res, next) => {
  try {
    const personType = req.query.personType as PersonType | undefined;
    const billingMode = req.query.billingMode as BillingMode | undefined;
    const status = req.query.status as ClientStatus | undefined;
    const search = req.query.search ? String(req.query.search).trim() : undefined;

    const clients = await prisma.client.findMany({
      where: {
        ...(personType ? { personType } : {}),
        ...(billingMode ? { billingMode } : {}),
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { tradeName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { document: { contains: onlyDigits(search) || search } },
              ],
            }
          : {}),
      },
      include: {
        partner: { select: { id: true, siteName: true, responsibleName: true, type: true } },
        productAccess: {
          include: { product: { select: { id: true, code: true, name: true, standardPrice: true } } },
        },
        _count: { select: { queries: true, users: true, apiKeys: true, invoices: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const enriched = await Promise.all(
      clients.map(async (c) => ({
        ...c,
        currentBalance: await getClientBalance(c.id),
      }))
    );

    res.json({ success: true, clients: enriched });
  } catch (err) {
    next(err);
  }
});

router.get('/clients/:id', async (req, res, next) => {
  try {
    const client = await prisma.client.findUnique({
      where: { id: req.params.id },
      include: {
        partner: { select: { id: true, siteName: true, responsibleName: true } },
        productAccess: {
          include: { product: { select: { id: true, code: true, name: true, standardPrice: true } } },
        },
        users: {
          select: { id: true, name: true, email: true, role: true, isActive: true, lastLoginAt: true },
        },
        apiKeys: {
          select: {
            id: true,
            name: true,
            keyPrefix: true,
            allowedIps: true,
            allowedProducts: true,
            rateLimitPerMin: true,
            totalCalls: true,
            lastUsedAt: true,
            isActive: true,
            createdAt: true,
          },
        },
        ledgerEntries: {
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
        queries: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { product: { select: { name: true, code: true } } },
        },
      },
    });

    if (!client) {
      res.status(404).json({ success: false, message: 'Cliente não encontrado.' });
      return;
    }

    const currentBalance = await getClientBalance(client.id);
    res.json({ success: true, client: { ...client, currentBalance } });
  } catch (err) {
    next(err);
  }
});

router.post('/clients', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = clientBaseSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const d = parsed.data;
    const addr = d.address;

    const client = await prisma.client.create({
      data: {
        personType: d.personType,
        document: d.document,
        name: d.name,
        tradeName: d.tradeName || null,
        email: d.email.trim().toLowerCase(),
        phone: d.phone || null,
        responsibleName: d.responsibleName || null,
        zipCode: addr?.zipCode || null,
        street: addr?.street || null,
        number: addr?.number || null,
        complement: addr?.complement || null,
        neighborhood: addr?.neighborhood || null,
        city: addr?.city || null,
        state: addr?.state || null,
        billingMode: d.billingMode,
        creditLimit: d.creditLimit !== undefined && d.creditLimit !== null ? new Prisma.Decimal(d.creditLimit) : null,
        billingDueDay: d.billingDueDay ?? null,
        status: d.status ?? 'ACTIVE',
        partnerId: d.partnerId || null,
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'CLIENT_CREATED',
      entityType: 'Client',
      entityId: client.id,
      newData: client,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({ success: true, client });
  } catch (err) {
    next(err);
  }
});

router.put('/clients/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const previous = await prisma.client.findUnique({ where: { id: req.params.id } });
    if (!previous) {
      res.status(404).json({ success: false, message: 'Cliente não encontrado.' });
      return;
    }

    const updateSchema = z.object({
      name: z.string().trim().min(2).optional(),
      tradeName: z.string().trim().optional().nullable(),
      email: z.string().email().optional(),
      phone: z.string().transform(onlyDigits).optional().nullable(),
      responsibleName: z.string().trim().optional().nullable(),
      address: addressSchema.optional().nullable(),
      billingMode: z.nativeEnum(BillingMode).optional(),
      creditLimit: z.coerce.number().nonnegative().optional().nullable(),
      billingDueDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
      status: z.nativeEnum(ClientStatus).optional(),
      partnerId: z.string().uuid().optional().nullable(),
    });

    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const d = parsed.data;
    const addr = d.address;

    const client = await prisma.client.update({
      where: { id: previous.id },
      data: {
        ...(d.name !== undefined ? { name: d.name } : {}),
        ...(d.tradeName !== undefined ? { tradeName: d.tradeName || null } : {}),
        ...(d.email !== undefined ? { email: d.email.trim().toLowerCase() } : {}),
        ...(d.phone !== undefined ? { phone: d.phone || null } : {}),
        ...(d.responsibleName !== undefined ? { responsibleName: d.responsibleName || null } : {}),
        ...(addr
          ? {
              zipCode: addr.zipCode,
              street: addr.street,
              number: addr.number,
              complement: addr.complement || null,
              neighborhood: addr.neighborhood,
              city: addr.city,
              state: addr.state,
            }
          : {}),
        ...(d.billingMode !== undefined ? { billingMode: d.billingMode } : {}),
        ...(d.creditLimit !== undefined
          ? { creditLimit: d.creditLimit === null ? null : new Prisma.Decimal(d.creditLimit) }
          : {}),
        ...(d.billingDueDay !== undefined ? { billingDueDay: d.billingDueDay } : {}),
        ...(d.status !== undefined ? { status: d.status } : {}),
        ...(d.partnerId !== undefined ? { partnerId: d.partnerId || null } : {}),
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'CLIENT_UPDATED',
      entityType: 'Client',
      entityId: client.id,
      previousData: previous,
      newData: client,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, client });
  } catch (err) {
    next(err);
  }
});

router.delete('/clients/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const client = await prisma.client.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { queries: true, ledgerEntries: true, invoices: true } } },
    });

    if (!client) {
      res.status(404).json({ success: false, message: 'Cliente não encontrado.' });
      return;
    }

    const hasHistory =
      client._count.queries > 0 || client._count.ledgerEntries > 0 || client._count.invoices > 0;

    if (hasHistory) {
      const archived = await prisma.client.update({
        where: { id: client.id },
        data: { status: 'ARCHIVED' },
      });
      await recordAudit({
        userId: req.auth!.userId,
        action: 'CLIENT_ARCHIVED',
        entityType: 'Client',
        entityId: client.id,
        previousData: client,
        newData: archived,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });
      res.json({
        success: true,
        archived: true,
        message: 'Cliente possui histórico financeiro/consultas e foi arquivado para preservar a auditoria.',
      });
      return;
    }

    await prisma.client.delete({ where: { id: client.id } });
    await recordAudit({
      userId: req.auth!.userId,
      action: 'CLIENT_DELETED',
      entityType: 'Client',
      entityId: client.id,
      previousData: client,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, message: 'Cliente excluído com sucesso.' });
  } catch (err) {
    next(err);
  }
});

// Produtos liberados e preço individual por cliente
const productAccessSchema = z.object({
  productId: z.string().uuid(),
  isEnabled: z.boolean(),
  customPrice: z.coerce.number().positive().optional().nullable(),
});

router.put('/clients/:id/products', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = productAccessSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const access = await prisma.clientProductAccess.upsert({
      where: {
        clientId_productId: {
          clientId: req.params.id,
          productId: parsed.data.productId,
        },
      },
      update: {
        isEnabled: parsed.data.isEnabled,
        customPrice:
          parsed.data.customPrice !== undefined && parsed.data.customPrice !== null
            ? new Prisma.Decimal(parsed.data.customPrice)
            : null,
      },
      create: {
        clientId: req.params.id,
        productId: parsed.data.productId,
        isEnabled: parsed.data.isEnabled,
        customPrice:
          parsed.data.customPrice !== undefined && parsed.data.customPrice !== null
            ? new Prisma.Decimal(parsed.data.customPrice)
            : null,
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'CLIENT_PRODUCT_ACCESS_UPDATED',
      entityType: 'ClientProductAccess',
      entityId: access.id,
      newData: access,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, access });
  } catch (err) {
    next(err);
  }
});

// Ajuste manual de saldo via lançamento no Extrato Financeiro (Ledger)
const balanceAdjustSchema = z.object({
  amount: z.coerce.number().refine((v) => v !== 0, 'Informe um valor diferente de zero.'),
  description: z.string().trim().min(5, 'Informe o motivo do ajuste para auditoria.'),
});

router.post('/clients/:id/adjust-balance', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = balanceAdjustSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const entry = await prisma.$transaction(async (tx) => {
      const last = await tx.ledgerEntry.findFirst({
        where: { ownerType: 'CLIENT', clientId: req.params.id },
        orderBy: { createdAt: 'desc' },
      });
      const current = last ? Number(last.balanceAfter) : 0;
      const nextBalance = Number((current + parsed.data.amount).toFixed(2));

      return tx.ledgerEntry.create({
        data: {
          ownerType: 'CLIENT',
          clientId: req.params.id,
          entryType: 'MANUAL_ADJUSTMENT',
          amount: new Prisma.Decimal(parsed.data.amount),
          balanceAfter: new Prisma.Decimal(nextBalance),
          description: parsed.data.description,
          createdByUserId: req.auth!.userId,
        },
      });
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'CLIENT_BALANCE_ADJUSTED',
      entityType: 'LedgerEntry',
      entityId: entry.id,
      newData: entry,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({ success: true, entry });
  } catch (err) {
    next(err);
  }
});

// Chaves de Integração (API Keys)
const createApiKeySchema = z.object({
  name: z.string().trim().min(2, 'Informe um nome para a chave.'),
  allowedIps: z.array(z.string().trim()).optional(),
  allowedProducts: z.array(z.string().trim()).optional(),
  rateLimitPerMin: z.coerce.number().int().positive('Informe o limite de requisições por minuto.'),
});

router.post('/clients/:id/api-keys', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createApiKeySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const rawKey = `as_live_${crypto.randomBytes(24).toString('hex')}`;
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
    const keyPrefix = rawKey.slice(0, 14);

    const apiKey = await prisma.apiKey.create({
      data: {
        clientId: req.params.id,
        keyHash,
        keyPrefix,
        name: parsed.data.name,
        allowedIps: parsed.data.allowedIps ?? [],
        allowedProducts: parsed.data.allowedProducts ?? [],
        rateLimitPerMin: parsed.data.rateLimitPerMin,
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'API_KEY_CREATED',
      entityType: 'ApiKey',
      entityId: apiKey.id,
      newData: { id: apiKey.id, name: apiKey.name, keyPrefix: apiKey.keyPrefix },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({
      success: true,
      apiKey: { id: apiKey.id, name: apiKey.name, keyPrefix: apiKey.keyPrefix },
      plainKey: rawKey,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/clients/:clientId/api-keys/:keyId', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.apiKey.findFirst({
      where: { id: req.params.keyId, clientId: req.params.clientId },
    });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Chave de integração não encontrada.' });
      return;
    }

    await prisma.apiKey.delete({ where: { id: existing.id } });
    await recordAudit({
      userId: req.auth!.userId,
      action: 'API_KEY_REVOKED',
      entityType: 'ApiKey',
      entityId: existing.id,
      previousData: { id: existing.id, name: existing.name, keyPrefix: existing.keyPrefix },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, message: 'Chave revogada com sucesso.' });
  } catch (err) {
    next(err);
  }
});

export default router;
