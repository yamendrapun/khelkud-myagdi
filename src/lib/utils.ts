import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Nepali digits (०-९) become 0-9, so numbers typed either way work. */
export const asciiDigits = (s: string) => s.replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d)));
export const normalizePhone = (raw: string) => asciiDigits(raw).replace(/\D/g, "").replace(/^977/, "");
