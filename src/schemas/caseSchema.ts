import { z } from 'zod';

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(value: string): boolean {
  if (!isoDateRegex.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/**
 * Zod validation schema for case creation form.
 * Aligned with src/types.ts (CaseOrigin = 'department_inspection' | 'complaint').
 */
export const caseCreationSchema = z.object({
  ownerName: z
    .string()
    .trim()
    .min(1, 'Owner name is required')
    .min(3, 'Owner name must be at least 3 characters'),

  mobile: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, 'Enter a valid mobile number (10–15 digits)')
    .optional()
    .or(z.literal('')),

  village: z
    .string()
    .trim()
    .min(1, 'Village is required'),

  taluka: z
    .string()
    .trim()
    .min(1, 'Taluka is required'),

  district: z
    .string()
    .trim()
    .optional()
    .or(z.literal('')),

  gatNo: z
    .string()
    .trim()
    .min(1, 'Gat number is required'),

  maujeNumber: z
    .string()
    .trim()
    .optional()
    .or(z.literal('')),

  address: z
    .string()
    .trim()
    .optional()
    .or(z.literal('')),

  origin: z
    .enum(['department_inspection', 'complaint']),

  complaintReference: z
    .string()
    .trim()
    .max(100, 'Complaint reference must be 100 characters or fewer')
    .optional()
    .or(z.literal('')),

  complaintReceivedAt: z
    .string()
    .trim()
    .refine((value) => !value || isValidIsoDate(value), 'Enter date in YYYY-MM-DD format')
    .optional()
    .or(z.literal('')),
});

export type CaseCreationFormData = z.infer<typeof caseCreationSchema>;

/**
 * Zod schema for site inspection form
 * Validation for photo count and checklist items
 */
export const siteInspectionSchema = z.object({
  photosCount: z
    .number()
    .min(1, 'At least one photo is required'),

  checklistItems: z
    .array(
      z.object({
        question: z.string(),
        answer: z.string(),
      })
    )
    .min(1, 'At least one checklist item must be completed'),
});

export type SiteInspectionFormData = z.infer<typeof siteInspectionSchema>;

/**
 * Zod schema for notice review form
 */
export const noticeReviewSchema = z.object({
  complied: z.boolean(),
  tippani: z
    .string()
    .trim()
    .min(1, 'Note is required')
    .max(500, 'Note must be less than 500 characters'),
});

export type NoticeReviewFormData = z.infer<typeof noticeReviewSchema>;

/**
 * Zod schema for compliance recording.
 * Aligned with src/types.ts Compliance interface.
 */
export const complianceSchema = z.object({
  complied: z.boolean(),
  tippani: z
    .string()
    .optional()
    .or(z.literal('')),
  siteVerified: z.boolean().optional(),
  citizenAction: z
    .enum(['none', 'regularisation_request', 'removed_or_rectified', 'other'])
    .optional(),
  townPlanningStatus: z
    .enum(['not_referred', 'pending', 'approved', 'rejected'])
    .optional(),
  townPlanningNote: z.string().optional(),
});

export type ComplianceFormData = z.infer<typeof complianceSchema>;
