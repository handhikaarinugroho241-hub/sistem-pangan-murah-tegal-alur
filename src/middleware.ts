import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "./lib/auth";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const protectedPrefixes = ["/developer", "/admin-utama", "/admin-rptra", "/warga"];
  const isProtected = protectedPrefixes.some((p) => pathname.startsWith(p));

  if (!isProtected) {
    return NextResponse.next();
  }

  const token = req.cookies.get("pangan_tegal_alur_session")?.value;
  if (!token) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  const session = await verifySessionToken(token);
  if (!session) {
    const res = NextResponse.redirect(new URL("/login", req.url));
    res.cookies.delete("pangan_tegal_alur_session");
    return res;
  }

  // RBAC Route Isolation
  if (pathname.startsWith("/developer") && session.role !== "DEVELOPER") {
    return NextResponse.redirect(new URL(getHomeByRole(session.role), req.url));
  }
  if (pathname.startsWith("/admin-utama") && session.role !== "ADMIN_UTAMA" && session.role !== "DEVELOPER") {
    return NextResponse.redirect(new URL(getHomeByRole(session.role), req.url));
  }
  if (pathname.startsWith("/admin-rptra") && session.role !== "ADMIN_RPTRA") {
    return NextResponse.redirect(new URL(getHomeByRole(session.role), req.url));
  }
  if (pathname.startsWith("/warga") && session.role !== "WARGA") {
    return NextResponse.redirect(new URL(getHomeByRole(session.role), req.url));
  }

  return NextResponse.next();
}

function getHomeByRole(role: string): string {
  switch (role) {
    case "DEVELOPER":
      return "/developer";
    case "ADMIN_UTAMA":
      return "/admin-utama";
    case "ADMIN_RPTRA":
      return "/admin-rptra";
    default:
      return "/warga";
  }
}

export const config = {
  matcher: ["/developer/:path*", "/admin-utama/:path*", "/admin-rptra/:path*", "/warga/:path*"],
};
