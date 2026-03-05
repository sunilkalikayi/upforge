import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Convert rupees to paise (integer) */
export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/** Convert paise to formatted rupee string (e.g., ₹1,000.00) */
export function toRupees(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
  }).format(paise / 100);
}
