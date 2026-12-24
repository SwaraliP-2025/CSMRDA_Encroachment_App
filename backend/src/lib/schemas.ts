import { UserRole } from "@prisma/client";
import { z } from "zod";

export const credentialsSchema = z.object({
  email: z.email().transform((email) => email.trim().toLowerCase()),
  password: z
    .string()
    .min(1)
    .max(72)
    .refine((password) => new TextEncoder().encode(password).byteLength <= 72),
});

const newPasswordSchema = z
  .string()
  .min(12)
  .max(72)
  .refine((password) => new TextEncoder().encode(password).byteLength <= 72);

export const newUserSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().transform((email) => email.trim().toLowerCase()),
  phone: z.string().trim().max(40).nullable().optional(),
  password: newPasswordSchema,
  role: z.enum(UserRole),
});

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    password: newPasswordSchema.optional(),
    role: z.enum(UserRole).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0);

export const createCaseSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().max(10_000).nullable().optional(),
    locationDescription: z.string().trim().max(1_000).nullable().optional(),
    surveyNumber: z.string().trim().max(100).nullable().optional(),
    plotNumber: z.string().trim().max(100).nullable().optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    villageId: z.string().min(1),
  })
  .strict();

export const updateCaseSchema = createCaseSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0);

export const mobileLoginSchema = credentialsSchema;

export const mobileRefreshSchema = z.object({
  refreshToken: z.string().min(32).max(256),
});
