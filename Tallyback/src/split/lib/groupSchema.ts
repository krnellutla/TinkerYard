import { z } from "zod";
import { CURRENCIES, isSpendCurrency } from "./money";
import { GROUP_KINDS } from "./types";

const enumOf = <T extends string>(ids: readonly T[]) => z.enum(ids as unknown as [T, ...T[]]);

export const memberIn = z.object({
  name: z.string().trim().min(1, "Every member needs a name.").max(60),
  email: z.union([z.literal(""), z.string().trim().toLowerCase().email("That email doesn't look right.").max(200)]).optional(),
});

export const tripIn = z
  .object({
    destination: z.string().trim().min(1, "Where are you going?").max(80),
    start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the first day."),
    end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the last day."),
    currency: z.string().refine(isSpendCurrency, "That currency isn't supported."),
  })
  .refine((t) => t.end >= t.start, "The trip can't end before it starts.");

export const groupIn = z.object({
  name: z.string().trim().min(1, "Give the group a name.").max(80),
  kind: enumOf(GROUP_KINDS.map((k) => k.id)),
  currency: enumOf(CURRENCIES),
  myName: z.string().trim().max(60).optional(),
  members: z.array(memberIn).max(50).default([]),
  trip: tripIn.nullable().optional(),
});

export const groupPatch = groupIn
  .omit({ members: true, myName: true })
  .partial()
  .extend({ simplify: z.boolean().optional() });
