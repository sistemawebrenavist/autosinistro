import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../config/database';
import { env } from '../config/env';
import { AuthenticatedRequest, requireAuth } from '../middlewares/authMiddleware';
import { recordAudit } from '../services/auditService';

const router = Router();

const loginSchema = z.object({
  email: z.string().email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe sua senha.'),
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: parsed.error.issues[0]?.message || 'Dados de acesso inválidos.',
    });
    return;
  }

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

export default router;
