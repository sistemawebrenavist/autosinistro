import { Router } from 'express';
import { prisma } from '../config/database';
import { lookupCnpj } from '../services/brasilApiService';

const router = Router();

/**
 * Identifica a marca parceira (White Label) pelo domínio acessado.
 * Retorna apenas informações públicas de aparência — nunca dados comerciais ou financeiros.
 */
router.get('/brand', async (req, res, next) => {
  try {
    const domain = String(req.query.domain || '').trim().toLowerCase();
    if (!domain) {
      res.json({ brand: null });
      return;
    }

    const partner = await prisma.partner.findFirst({
      where: {
        customDomain: domain,
        type: 'WHITE_LABEL',
        operationalStatus: 'ACTIVE',
      },
      select: {
        siteName: true,
        logoUrl: true,
        primaryColor: true,
        secondaryColor: true,
        supportEmail: true,
        supportPhone: true,
      },
    });

    if (!partner) {
      res.json({ brand: null });
      return;
    }

    res.json({
      brand: {
        siteName: partner.siteName,
        logoUrl: partner.logoUrl,
        primaryColor: partner.primaryColor,
        secondaryColor: partner.secondaryColor,
        supportEmail: partner.supportEmail,
        supportPhone: partner.supportPhone,
        isWhiteLabel: true,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Registra visita originada por link exclusivo de indicação.
 */
router.post('/referral-visit', async (req, res, next) => {
  try {
    const slug = String(req.body?.slug || '').trim().toLowerCase();
    if (!slug) {
      res.status(400).json({ success: false, message: 'Código de indicação não informado.' });
      return;
    }

    const link = await prisma.referralLink.findFirst({
      where: { slug, isActive: true },
      include: {
        coupon: {
          select: { code: true, isActive: true },
        },
      },
    });

    if (!link) {
      res.status(404).json({ success: false, message: 'Link de indicação não encontrado ou inativo.' });
      return;
    }

    await prisma.referralVisit.create({
      data: {
        referralLinkId: link.id,
        ipAddress: req.ip || null,
        userAgent: req.headers['user-agent'] || null,
      },
    });

    res.json({
      success: true,
      couponCode: link.coupon?.isActive ? link.coupon.code : null,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Retorna catálogo público de produtos ativos com preço de venda (nunca expõe custo interno).
 * Se acessado via domínio próprio de White Label ativo, aplica o preço configurado para aquele parceiro.
 */
router.get('/catalog', async (req, res, next) => {
  try {
    const domain = String(req.query.domain || '').trim().toLowerCase();

    const partner = domain
      ? await prisma.partner.findFirst({
          where: {
            customDomain: domain,
            type: 'WHITE_LABEL',
            operationalStatus: 'ACTIVE',
          },
          select: {
            id: true,
            productRules: {
              where: { isEnabled: true },
              select: { productId: true, salePrice: true },
            },
          },
        })
      : null;

    const partnerPriceMap = new Map(
      (partner?.productRules || []).map((r) => [r.productId, Number(r.salePrice)])
    );

    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
        category: true,
        standardPrice: true,
      },
      orderBy: { standardPrice: 'asc' },
    });

    const filtered = partner
      ? products.filter((p) => partnerPriceMap.has(p.id))
      : products;

    const companySetting = await prisma.platformSetting.findUnique({
      where: { key: 'company' },
      select: { valueJson: true },
    });

    res.json({
      success: true,
      company: companySetting?.valueJson ?? null,
      products: filtered.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description,
        category: p.category,
        price: partnerPriceMap.get(p.id) ?? Number(p.standardPrice),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Retorna dúvidas frequentes ativas para exibição na Landing Page.
 */
router.get('/faq', async (_req, res, next) => {
  try {
    const items = await prisma.faqItem.findMany({
      where: { isActive: true },
      select: { id: true, question: true, answer: true, category: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
    res.json({ success: true, items });
  } catch (err) {
    next(err);
  }
});

/**
 * Valida cupom de desconto para prévia na Landing Page (sem expor comissão do parceiro).
 */
router.post('/validate-coupon', async (req, res, next) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code) {
      res.status(400).json({ success: false, message: 'Informe um código de cupom.' });
      return;
    }

    const coupon = await prisma.coupon.findUnique({
      where: { code },
      select: {
        code: true,
        discountType: true,
        discountValue: true,
        validFrom: true,
        validUntil: true,
        maxUses: true,
        currentUses: true,
        isActive: true,
      },
    });

    const now = new Date();
    if (
      !coupon ||
      !coupon.isActive ||
      (coupon.validFrom && coupon.validFrom > now) ||
      (coupon.validUntil && coupon.validUntil < now) ||
      (coupon.maxUses !== null && coupon.currentUses >= coupon.maxUses)
    ) {
      res.status(404).json({
        success: false,
        message: 'Cupom inválido, expirado ou esgotado.',
      });
      return;
    }

    res.json({
      success: true,
      coupon: {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: Number(coupon.discountValue),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * Consulta pública de CNPJ via BrasilAPI para autopreenchimento no cadastro PJ.
 */
router.get('/cnpj/:cnpj', async (req, res, next) => {
  try {
    const result = await lookupCnpj(req.params.cnpj);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
