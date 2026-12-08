import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatBRLCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${value < 0 ? "-" : ""}R$ ${(abs / 1_000_000).toFixed(1).replace(".", ",")}M`;
  }
  if (abs >= 10_000) {
    return `${value < 0 ? "-" : ""}R$ ${(abs / 1_000).toFixed(1).replace(".", ",")}k`;
  }
  return formatBRL(value);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + days);
  const ny = date.getFullYear();
  const nm = String(date.getMonth() + 1).padStart(2, "0");
  const nd = String(date.getDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

export function formatDateShortBR(isoDate: string | null | undefined): string {
  if (!isoDate) return "Sem prazo";
  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);
  const yesterday = addDaysISO(today, -1);

  if (isoDate === today) return "Hoje";
  if (isoDate === tomorrow) return "Amanhã";
  if (isoDate === yesterday) return "Ontem";

  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
  })
    .format(date)
    .replace(".", "");
}

export function isOverdue(isoDate: string, status: string): boolean {
  if (status === "pago") return false;
  return isoDate < getTodayISO();
}

export function isDueToday(isoDate: string, status: string): boolean {
  if (status === "pago") return false;
  return isoDate === getTodayISO();
}

export function isDueWithinDays(
  isoDate: string,
  days: number,
  status: string
): boolean {
  if (status === "pago") return false;
  const today = getTodayISO();
  const limit = addDaysISO(today, days);
  return isoDate >= today && isoDate <= limit;
}

export function diffDaysFromToday(isoDate: string): number {
  const today = getTodayISO();
  const [ty, tm, td] = today.split("-").map(Number);
  const [y, m, d] = isoDate.split("-").map(Number);
  const a = new Date(ty, tm - 1, td).getTime();
  const b = new Date(y, m - 1, d).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}
