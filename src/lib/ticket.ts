import crypto from "crypto";
import QRCode from "qrcode";

export function generateTicketNumber(rptraCode: string, queueNumber: number): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const q = String(queueNumber).padStart(4, "0");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `TKT-${rptraCode.slice(0, 3).toUpperCase()}-${y}${m}${d}-${q}-${rand}`;
}

export function generateVerificationCode(): string {
  return crypto.randomBytes(12).toString("hex").toUpperCase();
}

export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: 260,
    margin: 2,
    color: {
      dark: "#064e3b",
      light: "#ffffff",
    },
  });
}
