import { z } from "zod";

export const emailAddress = z.string().trim().max(254).pipe(z.email());
export const signInCode = z
  .string()
  .trim()
  .regex(/^\d{6}$/);
export const organizationName = z.string().trim().min(1).max(120);
