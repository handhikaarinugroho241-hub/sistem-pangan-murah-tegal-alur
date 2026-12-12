import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest, clearSessionCookie } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (session) {
    await recordAuditLog({
      userId: session.userId,
      actorName: session.fullName,
      actorRole: session.role,
      rptraId: session.rptraId,
      rptraName: session.rptraName,
      action: "LOGOUT",
      entityType: "User",
      entityId: session.userId,
      ipAddress: req.headers.get("x-forwarded-for") || "unknown",
    });
  }
  clearSessionCookie();
  return NextResponse.json({ message: "Logout berhasil." });
}
