import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/database';

export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
  partnerId?: string | null;
  clientId?: string | null;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthTokenPayload;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      message: 'Sua sessão não foi identificada. Entre novamente para continuar.',
    });
    return;
  }

  const token = header.slice(7);
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as AuthTokenPayload;
    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { id: true, role: true, partnerId: true, clientId: true, isActive: true },
    });

    if (!user || !user.isActive) {
      res.status(401).json({
        success: false,
        message: 'Sua conta está inativa ou a sessão expirou. Entre novamente.',
      });
      return;
    }

    req.auth = {
      userId: user.id,
      role: user.role,
      partnerId: user.partnerId,
      clientId: user.clientId,
    };

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: 'Sua sessão expirou. Entre novamente para continuar.',
    });
  }
}

export function requireRoles(...roles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({
        success: false,
        message: 'Autenticação necessária.',
      });
      return;
    }

    if (!roles.includes(req.auth.role)) {
      res.status(403).json({
        success: false,
        message: 'Você não tem permissão para acessar esta área.',
      });
      return;
    }

    next();
  };
}

export function requirePartnerScope(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.auth?.partnerId) {
    res.status(403).json({
      success: false,
      message: 'Seu usuário não está vinculado a nenhuma operação parceira ativa.',
    });
    return;
  }
  next();
}
