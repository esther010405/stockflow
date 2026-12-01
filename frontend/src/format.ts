import type { PaymentMethod } from "./types";

export const fcfa = (value: number) => `${new Intl.NumberFormat("fr-FR").format(value)} FCFA`;

export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

export const shortDay = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short" }).format(new Date(iso));

export const paymentLabel: Record<PaymentMethod, string> = {
  cash: "Espèces",
  mobile_money: "Mobile Money",
  card: "Carte",
};
