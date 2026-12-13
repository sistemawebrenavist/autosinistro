import { Router } from 'express';
import {
  BankAccountType,
  PartnerApprovalStatus,
  PartnerOperationalStatus,
  PartnerType,
  PixKeyType,
  Prisma,
  ShareType,
} from '@prisma/client';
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

const partnerSchema = z
  .object({
    type: z.nativeEnum(PartnerType),
    approvalStatus: z.nativeEnum(PartnerApprovalStatus).optional(),
    operationalStatus: z.nativeEnum(PartnerOperationalStatus).optional(),
    responsibleName: z.string().trim().min(2, 'Informe o nome completo do responsável.'),
    responsibleCpf: z.string().transform(onlyDigits),
    responsibleEmail: z.string().email('Informe um e-mail válido para o responsável.'),
    responsiblePhone: z.string().transform(onlyDigits),
    birthDate: z.string().optional().nullable(),
    companyLegalName: z.string().trim().optional().nullable(),
    companyTradeName: z.string().trim().optional().nullable(),
    companyCnpj: z.string().transform(onlyDigits).optional().nullable(),
    legalRepresentative: z.string().trim().optional().nullable(),
    artisticName: z.string().trim().optional().nullable(),
    channelName: z.string().trim().optional().nullable(),
    agencyName: z.string().trim().optional().nullable(),
    category: z.string().trim().optional().nullable(),
    contentSegment: z.string().trim().optional().nullable(),
    profileBio: z.string().trim().optional().nullable(),
    address: addressSchema.optional().nullable(),
    siteName: z.string().trim().optional().nullable(),
    logoUrl: z.string().trim().optional().nullable(),
    primaryColor: z.string().trim().optional().nullable(),
    secondaryColor: z.string().trim().optional().nullable(),
    customDomain: z.string().trim().toLowerCase().optional().nullable(),
    supportEmail: z.string().email().optional().nullable().or(z.literal('')),
    supportPhone: z.string().transform(onlyDigits).optional().nullable(),
    bankHolderName: z.string().trim().optional().nullable(),
    bankHolderDoc: z.string().transform(onlyDigits).optional().nullable(),
    bankCode: z.string().trim().optional().nullable(),
    bankName: z.string().trim().optional().nullable(),
    bankAgency: z.string().trim().optional().nullable(),
    bankAccount: z.string().trim().optional().nullable(),
    bankAccountType: z.nativeEnum(BankAccountType).optional().nullable(),
    pixKeyType: z.nativeEnum(PixKeyType).optional().nullable(),
    pixKey: z.string().trim().optional().nullable(),
    contractNotes: z.string().trim().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (!isValidCpf(data.responsibleCpf)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['responsibleCpf'],
        message: 'Informe um CPF válido para o responsável.',
      });
    }
    if (data.companyCnpj && !isValidCnpj(data.companyCnpj)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['companyCnpj'],
        message: 'Informe um CNPJ válido para a empresa.',
      });
    }
  });

router.get('/partners', async (req, res, next) => {
  try {
    const type = req.query.type as PartnerType | undefined;
    const approvalStatus = req.query.approvalStatus as PartnerApprovalStatus | undefined;
    const operationalStatus = req.query.operationalStatus as PartnerOperationalStatus | undefined;

    const partners = await prisma.partner.findMany({
      where: {
        ...(type ? { type } : {}),
        ...(approvalStatus ? { approvalStatus } : {}),
        ...(operationalStatus ? { operationalStatus } : {}),
      },
      include: {
        socialChannels: true,
        productRules: {
          include: {
            product: { select: { id: true, code: true, name: true, internalCost: true, standardPrice: true } },
          },
        },
        coupons: { select: { id: true, code: true, isActive: true, currentUses: true } },
        referralLinks: { select: { id: true, slug: true, isActive: true } },
        _count: { select: { clients: true, queries: true, payoutRequests: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, partners });
  } catch (err) {
    next(err);
  }
});

router.post('/partners', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = partnerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const d = parsed.data;
    const addr = d.address;

    const partner = await prisma.partner.create({
      data: {
        type: d.type,
        approvalStatus: d.approvalStatus ?? 'APPROVED',
        operationalStatus: d.operationalStatus ?? 'ACTIVE',
        responsibleName: d.responsibleName,
        responsibleCpf: d.responsibleCpf,
        responsibleEmail: d.responsibleEmail.trim().toLowerCase(),
        responsiblePhone: d.responsiblePhone,
        birthDate: d.birthDate ? new Date(d.birthDate) : null,
        companyLegalName: d.companyLegalName || null,
        companyTradeName: d.companyTradeName || null,
        companyCnpj: d.companyCnpj || null,
        legalRepresentative: d.legalRepresentative || null,
        artisticName: d.artisticName || null,
        channelName: d.channelName || null,
        agencyName: d.agencyName || null,
        category: d.category || null,
        contentSegment: d.contentSegment || null,
        profileBio: d.profileBio || null,
        zipCode: addr?.zipCode || null,
        street: addr?.street || null,
        number: addr?.number || null,
        complement: addr?.complement || null,
        neighborhood: addr?.neighborhood || null,
        city: addr?.city || null,
        state: addr?.state || null,
        siteName: d.siteName || null,
        logoUrl: d.logoUrl || null,
        primaryColor: d.primaryColor || null,
        secondaryColor: d.secondaryColor || null,
        customDomain: d.customDomain || null,
        supportEmail: d.supportEmail || null,
        supportPhone: d.supportPhone || null,
        bankHolderName: d.bankHolderName || null,
        bankHolderDoc: d.bankHolderDoc || null,
        bankCode: d.bankCode || null,
        bankName: d.bankName || null,
        bankAgency: d.bankAgency || null,
        bankAccount: d.bankAccount || null,
        bankAccountType: d.bankAccountType ?? null,
        pixKeyType: d.pixKeyType ?? null,
        pixKey: d.pixKey || null,
        contractNotes: d.contractNotes || null,
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'PARTNER_CREATED',
      entityType: 'Partner',
      entityId: partner.id,
      newData: partner,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({ success: true, partner });
  } catch (err) {
    next(err);
  }
});

router.put('/partners/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const previous = await prisma.partner.findUnique({ where: { id: req.params.id } });
    if (!previous) {
      res.status(404).json({ success: false, message: 'Parceiro não encontrado.' });
      return;
    }

    const d = req.body as Record<string, unknown>;
    const addr = d.address as Record<string, string | null> | undefined;

    const partner = await prisma.partner.update({
      where: { id: previous.id },
      data: {
        ...(d.approvalStatus ? { approvalStatus: d.approvalStatus as PartnerApprovalStatus } : {}),
        ...(d.operationalStatus
          ? { operationalStatus: d.operationalStatus as PartnerOperationalStatus }
          : {}),
        ...(d.responsibleName !== undefined ? { responsibleName: String(d.responsibleName) } : {}),
        ...(d.responsibleEmail !== undefined
          ? { responsibleEmail: String(d.responsibleEmail).trim().toLowerCase() }
          : {}),
        ...(d.responsiblePhone !== undefined
          ? { responsiblePhone: onlyDigits(String(d.responsiblePhone)) }
          : {}),
        ...(d.companyLegalName !== undefined
          ? { companyLegalName: d.companyLegalName ? String(d.companyLegalName) : null }
          : {}),
        ...(d.companyTradeName !== undefined
          ? { companyTradeName: d.companyTradeName ? String(d.companyTradeName) : null }
          : {}),
        ...(d.siteName !== undefined ? { siteName: d.siteName ? String(d.siteName) : null } : {}),
        ...(d.logoUrl !== undefined ? { logoUrl: d.logoUrl ? String(d.logoUrl) : null } : {}),
        ...(d.primaryColor !== undefined
          ? { primaryColor: d.primaryColor ? String(d.primaryColor) : null }
          : {}),
        ...(d.secondaryColor !== undefined
          ? { secondaryColor: d.secondaryColor ? String(d.secondaryColor) : null }
          : {}),
        ...(d.customDomain !== undefined
          ? { customDomain: d.customDomain ? String(d.customDomain).trim().toLowerCase() : null }
          : {}),
        ...(d.bankHolderName !== undefined
          ? { bankHolderName: d.bankHolderName ? String(d.bankHolderName) : null }
          : {}),
        ...(d.bankCode !== undefined ? { bankCode: d.bankCode ? String(d.bankCode) : null } : {}),
        ...(d.bankName !== undefined ? { bankName: d.bankName ? String(d.bankName) : null } : {}),
        ...(d.bankAgency !== undefined
          ? { bankAgency: d.bankAgency ? String(d.bankAgency) : null }
          : {}),
        ...(d.bankAccount !== undefined
          ? { bankAccount: d.bankAccount ? String(d.bankAccount) : null }
          : {}),
        ...(d.pixKey !== undefined ? { pixKey: d.pixKey ? String(d.pixKey) : null } : {}),
        ...(addr
          ? {
              zipCode: addr.zipCode ? onlyDigits(addr.zipCode) : null,
              street: addr.street || null,
              number: addr.number || null,
              complement: addr.complement || null,
              neighborhood: addr.neighborhood || null,
              city: addr.city || null,
              state: addr.state || null,
            }
          : {}),
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'PARTNER_UPDATED',
      entityType: 'Partner',
      entityId: partner.id,
      previousData: previous,
      newData: partner,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, partner });
  } catch (err) {
    next(err);
  }
});

router.delete('/partners/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const partner = await prisma.partner.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { clients: true, queries: true, ledgerEntries: true, payoutRequests: true } } },
    });

    if (!partner) {
      res.status(404).json({ success: false, message: 'Parceiro não encontrado.' });
      return;
    }

    const hasHistory =
      partner._count.clients > 0 ||
      partner._count.queries > 0 ||
      partner._count.ledgerEntries > 0 ||
      partner._count.payoutRequests > 0;

    if (hasHistory) {
      const archived = await prisma.partner.update({
        where: { id: partner.id },
        data: { operationalStatus: 'ARCHIVED' },
      });
      await recordAudit({
        userId: req.auth!.userId,
        action: 'PARTNER_ARCHIVED',
        entityType: 'Partner',
        entityId: partner.id,
        previousData: partner,
        newData: archived,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });
      res.json({
        success: true,
        archived: true,
        message: 'Parceiro possui histórico vinculado e foi arquivado para preservar os registros.',
      });
      return;
    }

    await prisma.partner.delete({ where: { id: partner.id } });
    await recordAudit({
      userId: req.auth!.userId,
      action: 'PARTNER_DELETED',
      entityType: 'Partner',
      entityId: partner.id,
      previousData: partner,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, message: 'Parceiro excluído com sucesso.' });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// PARTICIPAÇÃO FINANCEIRA DO WHITE LABEL / PARCEIRO POR PRODUTO
// ============================================================================

const partnerRuleSchema = z.object({
  productId: z.string().uuid(),
  isEnabled: z.boolean(),
  salePrice: z.coerce.number().positive('Informe um preço de venda maior que zero.'),
  partnerShareType: z.nativeEnum(ShareType),
  partnerShareValue: z.coerce.number().nonnegative('A participação não pode ser negativa.'),
});

router.put('/partners/:id/product-rules', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = partnerRuleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const rule = await prisma.partnerProductRule.upsert({
      where: {
        partnerId_productId: {
          partnerId: req.params.id,
          productId: parsed.data.productId,
        },
      },
      update: {
        isEnabled: parsed.data.isEnabled,
        salePrice: new Prisma.Decimal(parsed.data.salePrice),
        partnerShareType: parsed.data.partnerShareType,
        partnerShareValue: new Prisma.Decimal(parsed.data.partnerShareValue),
      },
      create: {
        partnerId: req.params.id,
        productId: parsed.data.productId,
        isEnabled: parsed.data.isEnabled,
        salePrice: new Prisma.Decimal(parsed.data.salePrice),
        partnerShareType: parsed.data.partnerShareType,
        partnerShareValue: new Prisma.Decimal(parsed.data.partnerShareValue),
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'PARTNER_PRODUCT_RULE_UPDATED',
      entityType: 'PartnerProductRule',
      entityId: rule.id,
      newData: rule,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, rule });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// CANAIS E REDES SOCIAIS DO INFLUENCIADOR (CRUD)
// ============================================================================

const socialChannelSchema = z.object({
  networkType: z.string().trim().min(2, 'Informe a rede social.'),
  channelName: z.string().trim().min(2, 'Informe o nome do canal ou perfil.'),
  profileUrl: z.string().url('Informe a URL completa do perfil ou canal.'),
  username: z.string().trim().optional().nullable(),
  followersCount: z.coerce.number().int().nonnegative().optional().nullable(),
  avgViews: z.coerce.number().int().nonnegative().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

router.post('/partners/:id/social-channels', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = socialChannelSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const channel = await prisma.partnerSocialChannel.create({
      data: {
        partnerId: req.params.id,
        networkType: parsed.data.networkType.toUpperCase(),
        channelName: parsed.data.channelName,
        profileUrl: parsed.data.profileUrl,
        username: parsed.data.username || null,
        followersCount: parsed.data.followersCount ?? null,
        avgViews: parsed.data.avgViews ?? null,
        notes: parsed.data.notes || null,
      },
    });

    res.status(201).json({ success: true, channel });
  } catch (err) {
    next(err);
  }
});

router.delete('/partners/:partnerId/social-channels/:channelId', async (req, res, next) => {
  try {
    const existing = await prisma.partnerSocialChannel.findFirst({
      where: { id: req.params.channelId, partnerId: req.params.partnerId },
    });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Canal não encontrado.' });
      return;
    }
    await prisma.partnerSocialChannel.delete({ where: { id: existing.id } });
    res.json({ success: true, message: 'Canal removido com sucesso.' });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// CUPONS E LINKS DE INDICAÇÃO (CRUD)
// ============================================================================

const couponSchema = z.object({
  code: z.string().trim().min(3, 'Informe um código com pelo menos 3 caracteres.').toUpperCase(),
  partnerId: z.string().uuid().optional().nullable(),
  discountType: z.nativeEnum(ShareType),
  discountValue: z.coerce.number().nonnegative(),
  commissionType: z.nativeEnum(ShareType).optional().nullable(),
  commissionValue: z.coerce.number().nonnegative().optional().nullable(),
  productIds: z.array(z.string().uuid()).optional(),
  validFrom: z.string().optional().nullable(),
  validUntil: z.string().optional().nullable(),
  maxUses: z.coerce.number().int().positive().optional().nullable(),
  isActive: z.boolean().optional(),
});

router.get('/coupons', async (_req, res, next) => {
  try {
    const coupons = await prisma.coupon.findMany({
      include: {
        partner: { select: { id: true, responsibleName: true, artisticName: true, siteName: true } },
        referralLinks: { select: { id: true, slug: true, isActive: true, _count: { select: { visits: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, coupons });
  } catch (err) {
    next(err);
  }
});

router.post('/coupons', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = couponSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const d = parsed.data;
    const coupon = await prisma.coupon.create({
      data: {
        code: d.code,
        partnerId: d.partnerId || null,
        discountType: d.discountType,
        discountValue: new Prisma.Decimal(d.discountValue),
        commissionType: d.commissionType ?? null,
        commissionValue:
          d.commissionValue !== undefined && d.commissionValue !== null
            ? new Prisma.Decimal(d.commissionValue)
            : null,
        productIds: d.productIds ?? [],
        validFrom: d.validFrom ? new Date(d.validFrom) : null,
        validUntil: d.validUntil ? new Date(d.validUntil) : null,
        maxUses: d.maxUses ?? null,
        isActive: d.isActive ?? true,
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'COUPON_CREATED',
      entityType: 'Coupon',
      entityId: coupon.id,
      newData: coupon,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({ success: true, coupon });
  } catch (err) {
    next(err);
  }
});

router.patch('/coupons/:id/toggle', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.coupon.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Cupom não encontrado.' });
      return;
    }
    const updated = await prisma.coupon.update({
      where: { id: existing.id },
      data: { isActive: !existing.isActive },
    });
    await recordAudit({
      userId: req.auth!.userId,
      action: updated.isActive ? 'COUPON_ACTIVATED' : 'COUPON_SUSPENDED',
      entityType: 'Coupon',
      entityId: updated.id,
      previousData: { isActive: existing.isActive },
      newData: { isActive: updated.isActive },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, coupon: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/coupons/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.coupon.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Cupom não encontrado.' });
      return;
    }
    await prisma.coupon.delete({ where: { id: existing.id } });
    await recordAudit({
      userId: req.auth!.userId,
      action: 'COUPON_DELETED',
      entityType: 'Coupon',
      entityId: existing.id,
      previousData: existing,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, message: 'Cupom excluído com sucesso.' });
  } catch (err) {
    next(err);
  }
});

const referralLinkSchema = z.object({
  partnerId: z.string().uuid('Selecione o parceiro.'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, 'O código do link deve conter apenas letras minúsculas, números e hífen.'),
  couponId: z.string().uuid().optional().nullable(),
});

router.post('/referral-links', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = referralLinkSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const link = await prisma.referralLink.create({
      data: {
        partnerId: parsed.data.partnerId,
        slug: parsed.data.slug,
        couponId: parsed.data.couponId || null,
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'REFERRAL_LINK_CREATED',
      entityType: 'ReferralLink',
      entityId: link.id,
      newData: link,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({ success: true, link });
  } catch (err) {
    next(err);
  }
});

router.delete('/referral-links/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const existing = await prisma.referralLink.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Link de indicação não encontrado.' });
      return;
    }
    await prisma.referralLink.delete({ where: { id: existing.id } });
    res.json({ success: true, message: 'Link excluído com sucesso.' });
  } catch (err) {
    next(err);
  }
});

export default router;
