import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      username: true,
      email: true,
      fullName: true,
      role: true,
      isActive: true,
      rptraId: true,
      rptra: {
        select: { id: true, code: true, name: true, address: true, isServiceActive: true },
      },
      wargaProfile: true,
    },
  });

  return NextResponse.json({ user });
}
