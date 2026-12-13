import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../config/database';
import { env } from '../config/env';
import { AuthenticatedRequest, requireAuth } from '../middlewares/authMiddleware';
import { recordAudit } from '../services/auditService';
import { verifyTurnstileToken } from '../services/turnstileService';
import { isValidCnpj, isValidCpf, onlyDigits } from '../validators/addressValidator';

const router = Router();

const loginSchema = z.object({
  email: z.string().email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe sua senha.'),
  turnstileToken: z.string().optional().nullable(),
});

router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Dados de acesso inválidos.',
      });
      return;
    }

    await verifyTurnstileToken({
      token: parsed.data.turnstileToken,
      expectedAction: 'login',
      remoteIp: req.ip,
    });

  const email = parsed.data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !user.isActive) {
    res.status(401).json({
      success: false,
      message: 'E-mail ou senha inválidos. Confira seus dados e tente novamente.',
    });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  await prisma.accessLog.create({
    data: {
      userId: user.id,
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
      success: valid,
    },
  });

  if (!valid) {
    res.status(401).json({
      success: false,
      message: 'E-mail ou senha inválidos. Confira seus dados e tente novamente.',
    });
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = jwt.sign(
    {
      userId: user.id,
      role: user.role,
      partnerId: user.partnerId,
      clientId: user.clientId,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        partnerId: user.partnerId,
        clientId: user.clientId,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.auth!.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      partnerId: true,
      clientId: true,
      lastLoginAt: true,
    },
  });

  if (!user) {
    res.status(404).json({ success: false, message: 'Usuário não encontrado.' });
    return;
  }

  res.json({ success: true, user });
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Informe sua senha atual.'),
  newPassword: z.string().min(8, 'A nova senha deve ter pelo menos 8 caracteres.'),
});

router.post('/change-password', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Revise os dados da senha.',
    });
    return;
  }

  const user = await prisma.user.findUnique({ where: { id: req.auth!.userId } });
  if (!user) {
    res.status(404).json({ success: false, message: 'Usuário não encontrado.' });
    return;
  }

  const matches = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!matches) {
    res.status(400).json({ success: false, message: 'A senha atual informada não confere.' });
    return;
  }

  const newHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: newHash },
  });

  await recordAudit({
    userId: user.id,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: user.id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  res.json({ success: true, message: 'Senha alterada com sucesso.' });
});

const registerSchema = z
  .object({
    personType: z.enum(['PF', 'PJ']),
    document: z.string().transform(onlyDigits),
    name: z.string().trim().min(2, 'Informe seu nome completo ou razão social.'),
    email: z.string().email('Informe um e-mail válido.'),
    phone: z.string().transform(onlyDigits).optional().nullable(),
    password: z.string().min(8, 'A senha deve ter pelo menos 8 caracteres.'),
    referralCode: z.string().trim().optional().nullable(),
    domain: z.string().trim().toLowerCase().optional().nullable(),
    turnstileToken: z.string().optional().nullable(),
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
  });

router.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Revise os dados informados.',
      });
      return;
    }

    const d = parsed.data;
    await verifyTurnstileToken({
      token: d.turnstileToken,
      expectedAction: 'register',
      remoteIp: req.ip,
    });

    const email = d.email.trim().toLowerCase();

    const [existingUser, existingClient] = await Promise.all([
      prisma.user.findUnique({ where: { email } }),
      prisma.client.findFirst({
        where: { OR: [{ email }, { document: d.document }] },
      }),
    ]);

    if (existingUser || existingClient?.email === email) {
      res.status(409).json({
        success: false,
        message: 'Já existe uma conta cadastrada com este e-mail. Tente fazer login.',
      });
      return;
    }

    if (existingClient) {
      res.status(409).json({
        success: false,
        message: `Já existe um cadastro com este ${d.personType === 'PF' ? 'CPF' : 'CNPJ'}.`,
      });
      return;
    }

    // Atribuição automática de parceiro (White Label pelo domínio ou Link/Cupom de indicação)
    let partnerId: string | null = null;
    const cleanRef = d.referralCode?.trim() || null;

    if (cleanRef) {
      const [link, coupon] = await Promise.all([
        prisma.referralLink.findFirst({
          where: { slug: cleanRef.toLowerCase(), isActive: true },
          select: { partnerId: true },
        }),
        prisma.coupon.findFirst({
          where: { code: cleanRef.toUpperCase(), isActive: true },
          select: { partnerId: true },
        }),
      ]);
      partnerId = link?.partnerId || coupon?.partnerId || null;
    }

    if (!partnerId && d.domain) {
      const wl = await prisma.partner.findFirst({
        where: {
          customDomain: d.domain,
          type: 'WHITE_LABEL',
          operationalStatus: 'ACTIVE',
        },
        select: { id: true },
      });
      partnerId = wl?.id || null;
    }

    const passwordHash = await bcrypt.hash(d.password, 12);

    const { client, user } = await prisma.$transaction(async (tx) => {
      const createdClient = await tx.client.create({
        data: {
          personType: d.personType,
          document: d.document,
          name: d.name,
          email,
          phone: d.phone || null,
          billingMode: 'PRE_PAID',
          status: 'ACTIVE',
          partnerId,
          referralCodeUsed: cleanRef,
        },
      });

      const createdUser = await tx.user.create({
        data: {
          name: d.name,
          email,
          passwordHash,
          role: 'CLIENT_ADMIN',
          clientId: createdClient.id,
          isActive: true,
          lastLoginAt: new Date(),
        },
      });

      return { client: createdClient, user: createdUser };
    });

    await recordAudit({
      userId: user.id,
      action: 'CLIENT_SELF_REGISTERED',
      entityType: 'Client',
      entityId: client.id,
      newData: { personType: client.personType, email: client.email, partnerId },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    const token = jwt.sign(
      {
        userId: user.id,
        role: user.role,
        partnerId: user.partnerId,
        clientId: user.clientId,
      },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
    );

    res.status(201).json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        partnerId: user.partnerId,
        clientId: user.clientId,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
