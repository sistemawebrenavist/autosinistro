import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { Prisma, UserRole } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database';
import { AuthenticatedRequest, requireAuth, requireRoles } from '../middlewares/authMiddleware';
import { recordAudit } from '../services/auditService';

const router = Router();

router.use(requireAuth, requireRoles('SUPER_ADMIN'));

// ============================================================================
// AUDITORIA (SOMENTE LEITURA — IMUTÁVEL)
// ============================================================================

router.get('/audit-logs', async (req, res, next) => {
  try {
    const entityType = req.query.entityType ? String(req.query.entityType) : undefined;
    const action = req.query.action ? String(req.query.action) : undefined;
    const take = Math.min(Number(req.query.limit || 100), 500);

    const logs = await prisma.auditLog.findMany({
      where: {
        ...(entityType ? { entityType } : {}),
        ...(action ? { action: { contains: action, mode: 'insensitive' } } : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true, role: true } },
      },
      orderBy: { createdAt: 'desc' },
      take,
    });

    res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// CONFIGURAÇÕES GERAIS DA PLATAFORMA
// ============================================================================

router.get('/settings', async (_req, res, next) => {
  try {
    const rows = await prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
    const settings: Record<string, unknown> = {};
    for (const row of rows) {
      settings[row.key] = row.valueJson;
    }
    res.json({ success: true, settings });
  } catch (err) {
    next(err);
  }
});

const settingSchema = z.object({
  key: z.string().trim().min(2, 'Informe a chave da configuração.'),
  value: z.unknown(),
});

router.put('/settings', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = settingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const previous = await prisma.platformSetting.findUnique({ where: { key: parsed.data.key } });
    const updated = await prisma.platformSetting.upsert({
      where: { key: parsed.data.key },
      update: {
        valueJson: parsed.data.value as Prisma.InputJsonValue,
        updatedByUserId: req.auth!.userId,
      },
      create: {
        key: parsed.data.key,
        valueJson: parsed.data.value as Prisma.InputJsonValue,
        updatedByUserId: req.auth!.userId,
      },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'SETTING_UPDATED',
      entityType: 'PlatformSetting',
      entityId: parsed.data.key,
      previousData: previous?.valueJson ?? null,
      newData: updated.valueJson,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.json({ success: true, setting: updated });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// USUÁRIOS E PERFIS DE ACESSO (CRUD)
// ============================================================================

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome completo.'),
  email: z.string().email('Informe um e-mail válido.'),
  password: z.string().min(8, 'A senha deve ter pelo menos 8 caracteres.'),
  role: z.nativeEnum(UserRole),
  partnerId: z.string().uuid().optional().nullable(),
  clientId: z.string().uuid().optional().nullable(),
});

router.get('/users', async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        partner: { select: { id: true, siteName: true, responsibleName: true } },
        client: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, users });
  } catch (err) {
    next(err);
  }
});

router.post('/users', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: parsed.error.issues[0]?.message });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      res.status(409).json({ success: false, message: 'Já existe um usuário cadastrado com este e-mail.' });
      return;
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 12);
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: parsed.data.role,
        partnerId: parsed.data.partnerId || null,
        clientId: parsed.data.clientId || null,
      },
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
    });

    await recordAudit({
      userId: req.auth!.userId,
      action: 'USER_CREATED',
      entityType: 'User',
      entityId: user.id,
      newData: user,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    res.status(201).json({ success: true, user });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/toggle', async (req: AuthenticatedRequest, res, next) => {
  try {
    if (req.params.id === req.auth!.userId) {
      res.status(400).json({ success: false, message: 'Você não pode desativar o seu próprio usuário.' });
      return;
    }
    const existing = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Usuário não encontrado.' });
      return;
    }
    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: { isActive: !existing.isActive },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
    await recordAudit({
      userId: req.auth!.userId,
      action: updated.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      entityType: 'User',
      entityId: updated.id,
      previousData: { isActive: existing.isActive },
      newData: { isActive: updated.isActive },
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, user: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
