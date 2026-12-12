import { prisma } from "./prisma";
import { Prisma } from "@prisma/client";

interface AuditInput {
  userId?: string | null;
  actorName: string;
  actorRole: string;
  rptraId?: string | null;
  rptraName?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeData?: unknown;
  afterData?: unknown;
  ipAddress?: string | null;
}

export async function recordAuditLog(input: AuditInput, tx?: Prisma.TransactionClient) {
  const client = tx ?? prisma;
  try {
    await client.auditLog.create({
      data: {
        userId: input.userId ?? null,
        actorName: input.actorName,
        actorRole: input.actorRole,
        rptraId: input.rptraId ?? null,
        rptraName: input.rptraName ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        beforeData: input.beforeData !== undefined ? (input.beforeData as Prisma.InputJsonValue) : Prisma.JsonNull,
        afterData: input.afterData !== undefined ? (input.afterData as Prisma.InputJsonValue) : Prisma.JsonNull,
        ipAddress: input.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error("Gagal mencatat audit log:", err);
  }
}
