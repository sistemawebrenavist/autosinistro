import { Router } from 'express';
import { Prisma, ProductCategory, ShareType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database';
import { AuthenticatedRequest, requireAuth, requireRoles } from '../middlewares/authMiddleware';
import { recordAudit } from '../services/auditService';

const router = Router();

router.use(requireAuth, requireRoles('SUPER_ADMIN'));

// ============================================================================
// FORNECEDORES DE DADOS (APIs)
// ============================================================================

const providerSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do fornecedor.'),
  baseUrl: z.string().url('Informe uma URL válida para o fornecedor.'),
  authType: z.string().trim().min(2, 'Informe o tipo de autenticação.'),
  credentialsRef: z.string().trim().optional().nullable(),
  isActive: z.boolean().optional(),
});

router.get('/providers', async (_req, res, next) => {
  try {
    const providers = await prisma.apiProvider.findMany({
      include: {
        _count: { select: { products: true } },
        costHistory: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { product: { select: { id: true, name: true, code: true } } },
        },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, providers });
  } catch (err) {
    next(err);
  }
});

router.post('/providers', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = providerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const provider = await prisma.apiProvider.create({
      data: {
        name: parsed.data.name,
        baseUrl: parsed.data.baseUrl,
        authType: parsed.data.authType,
        credentialsRef: parsed.data.credentialsRef || null,
        isActive: parsed.data.isActive ?? true,
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'PROVIDER_CREATED',
      entityType: 'ApiProvider',
      entityId: provider.id,
      newData: provider,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({ success: true, provider });
  } catch (err) {
    next(err);
  }
});

router.put('/providers/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = providerSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const previous = await prisma.apiProvider.findUnique({ where: { id: req.params.id } });
    if (!previous) {
      res.status(404).json({ success: false, message: 'Fornecedor não encontrado.' });
      return;
    }

    const provider = await prisma.apiProvider.update({
      where: { id: req.params.id },
      data: parsed.data,
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'PROVIDER_UPDATED',
      entityType: 'ApiProvider',
      entityId: provider.id,
      previousData: previous,
      newData: provider,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, provider });
  } catch (err) {
    next(err);
  }
});

router.delete('/providers/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const provider = await prisma.apiProvider.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { products: true } } },
    });

    if (!provider) {
      res.status(404).json({ success: false, message: 'Fornecedor não encontrado.' });
      return;
    }

    if (provider._count.products > 0) {
      const updated = await prisma.apiProvider.update({
        where: { id: provider.id },
        data: { isActive: false },
      });
      await recordAudit({
        userId: req.auth!.userId,
        action: 'PROVIDER_DEACTIVATED',
        entityType: 'ApiProvider',
        entityId: provider.id,
        previousData: provider,
        newData: updated,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });
      res.json({
        success: true,
        archived: true,
        message: 'Fornecedor possui produtos vinculados e foi desativado para preservar o histórico.',
      });
      return;
    }

    await prisma.apiProvider.delete({ where: { id: provider.id } });
    await recordAudit({
      userId: req.auth!.userId,
      action: 'PROVIDER_DELETED',
      entityType: 'ApiProvider',
      entityId: provider.id,
      previousData: provider,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, message: 'Fornecedor excluído com sucesso.' });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// PRODUTOS E CONSULTAS
// ============================================================================

const productSchema = z.object({
  code: z.string().trim().min(2, 'Informe o código do produto.').toUpperCase(),
  name: z.string().trim().min(2, 'Informe o nome do produto.'),
  description: z.string().trim().optional().nullable(),
  category: z.nativeEnum(ProductCategory),
  internalCost: z.coerce.number().nonnegative('O custo interno não pode ser negativo.'),
  standardPrice: z.coerce.number().positive('O preço de venda padrão deve ser maior que zero.'),
  apiProviderId: z.string().uuid().optional().nullable(),
  isActive: z.boolean().optional(),
});

router.get('/products', async (_req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      include: {
        apiProvider: { select: { id: true, name: true, isActive: true } },
        volumeTiers: { orderBy: { minQuantity: 'asc' } },
        _count: { select: { queries: true, clientAccess: true, partnerRules: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, products });
  } catch (err) {
    next(err);
  }
});

router.post('/products', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = productSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const product = await prisma.product.create({
      data: {
        code: parsed.data.code,
        name: parsed.data.name,
        description: parsed.data.description || null,
        category: parsed.data.category,
        internalCost: new Prisma.Decimal(parsed.data.internalCost),
        standardPrice: new Prisma.Decimal(parsed.data.standardPrice),
        apiProviderId: parsed.data.apiProviderId || null,
        isActive: parsed.data.isActive ?? true,
      },
    });

    if (product.apiProviderId) {
      await prisma.providerCostHistory.create({
        data: {
          apiProviderId: product.apiProviderId,
          productId: product.id,
          previousCost: null,
          newCost: product.internalCost,
          changedById: req.auth!.userId,
        },
      });
    }

    await recordAudit({
      userId: req.auth!.userId,
      action: 'PRODUCT_CREATED',
      entityType: 'Product',
      entityId: product.id,
      newData: product,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({ success: true, product });
  } catch (err) {
    next(err);
  }
});

router.put('/products/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = productSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const previous = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!previous) {
      res.status(404).json({ success: false, message: 'Produto não encontrado.' });
      return;
    }

    const data: Prisma.ProductUpdateInput = {
      ...(parsed.data.code !== undefined ? { code: parsed.data.code } : {}),
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.description !== undefined ? { description: parsed.data.description || null } : {}),
      ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
      ...(parsed.data.internalCost !== undefined
        ? { internalCost: new Prisma.Decimal(parsed.data.internalCost) }
        : {}),
      ...(parsed.data.standardPrice !== undefined
        ? { standardPrice: new Prisma.Decimal(parsed.data.standardPrice) }
        : {}),
      ...(parsed.data.apiProviderId !== undefined
        ? {
            apiProvider: parsed.data.apiProviderId
              ? { connect: { id: parsed.data.apiProviderId } }
              : { disconnect: true },
          }
        : {}),
      ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
    };

    const product = await prisma.product.update({
      where: { id: previous.id },
      data,
    });

    if (
      parsed.data.internalCost !== undefined &&
      !previous.internalCost.equals(product.internalCost) &&
      product.apiProviderId
    ) {
      await prisma.providerCostHistory.create({
        data: {
          apiProviderId: product.apiProviderId,
          productId: product.id,
          previousCost: previous.internalCost,
          newCost: product.internalCost,
          changedById: req.auth!.userId,
        },
      });
    }

    await recordAudit({
      userId: req.auth!.userId,
      action: 'PRODUCT_UPDATED',
      entityType: 'Product',
      entityId: product.id,
      previousData: previous,
      newData: product,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, product });
  } catch (err) {
    next(err);
  }
});

router.delete('/products/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { queries: true } } },
    });

    if (!product) {
      res.status(404).json({ success: false, message: 'Produto não encontrado.' });
      return;
    }

    if (product._count.queries > 0) {
      const updated = await prisma.product.update({
        where: { id: product.id },
        data: { isActive: false },
      });
      await recordAudit({
        userId: req.auth!.userId,
        action: 'PRODUCT_DEACTIVATED',
        entityType: 'Product',
        entityId: product.id,
        previousData: product,
        newData: updated,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });
      res.json({
        success: true,
        archived: true,
        message: 'Produto já possui consultas registradas e foi desativado para preservar o histórico.',
      });
      return;
    }

    await prisma.product.delete({ where: { id: product.id } });
    await recordAudit({
      userId: req.auth!.userId,
      action: 'PRODUCT_DELETED',
      entityType: 'Product',
      entityId: product.id,
      previousData: product,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, message: 'Produto excluído com sucesso.' });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// CAMPANHAS DE PREÇO & DESCONTOS POR VOLUME
// ============================================================================

const campaignSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome da campanha.'),
  description: z.string().trim().optional().nullable(),
  discountType: z.nativeEnum(ShareType),
  discountValue: z.coerce.number().positive('O desconto deve ser maior que zero.'),
  productIds: z.array(z.string().uuid()).min(1, 'Selecione ao menos um produto.'),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().optional().nullable(),
  isActive: z.boolean().optional(),
});

router.get('/campaigns', async (_req, res, next) => {
  try {
    const campaigns = await prisma.priceCampaign.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ success: true, campaigns });
  } catch (err) {
    next(err);
  }
});

router.post('/campaigns', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = campaignSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const campaign = await prisma.priceCampaign.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description || null,
        discountType: parsed.data.discountType,
        discountValue: new Prisma.Decimal(parsed.data.discountValue),
        productIds: parsed.data.productIds,
        startsAt: new Date(parsed.data.startsAt),
        endsAt: parsed.data.endsAt ? new Date(parsed.data.endsAt) : null,
        isActive: parsed.data.isActive ?? true,
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'CAMPAIGN_CREATED',
      entityType: 'PriceCampaign',
      entityId: campaign.id,
      newData: campaign,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({ success: true, campaign });
  } catch (err) {
    next(err);
  }
});

router.delete('/campaigns/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.priceCampaign.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Campanha não encontrada.' });
      return;
    }
    await prisma.priceCampaign.delete({ where: { id: existing.id } });
    await recordAudit({
      userId: req.auth!.userId,
      action: 'CAMPAIGN_DELETED',
      entityType: 'PriceCampaign',
      entityId: existing.id,
      previousData: existing,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, message: 'Campanha excluída com sucesso.' });
  } catch (err) {
    next(err);
  }
});

export default router;
