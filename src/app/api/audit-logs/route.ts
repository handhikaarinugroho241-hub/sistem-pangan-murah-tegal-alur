import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionFromRequest } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (!session || (session.role !== "DEVELOPER" && session.role !== "ADMIN_UTAMA")) {
    return NextResponse.json(
      { error: "Akses ditolak. Audit log hanya dapat diakses oleh Developer dan Admin Utama." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const rptraId = searchParams.get("rptraId");
  const action = searchParams.get("action");
  const search = searchParams.get("search");
  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const limit = 25;

  const where: Record<string, unknown> = {};
  if (rptraId && rptraId !== "ALL") where.rptraId = rptraId;
  if (action && action !== "ALL") where.action = action;
  if (search && search.trim()) {
    where.OR = [
      { actorName: { contains: search.trim(), mode: "insensitive" } },
      { action: { contains: search.trim(), mode: "insensitive" } },
      { entityType: { contains: search.trim(), mode: "insensitive" } },
    ];
  }

  const [total, logs] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return NextResponse.json({
    logs,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
}
