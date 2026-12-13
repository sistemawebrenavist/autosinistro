import { Router } from 'express';
import { prisma } from '../config/database';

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

export default router;
