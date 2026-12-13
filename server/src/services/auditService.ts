import { Prisma } from '@prisma/client';
import { prisma } from '../config/database';

export interface AuditInput {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  previousData?: unknown;
  newData?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function recordAudit(input: AuditInput): Promise<void> {
  await prisma.auditLog.create({
    data: {
      userId: input.userId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      previousData:
        input.previousData !== undefined
          ? (input.previousData as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      newData:
        input.newData !== undefined
          ? (input.newData as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    },
  });
}
