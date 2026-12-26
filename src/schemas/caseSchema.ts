import { z } from 'zod';

/**
 * Zod validation schema for case creation form
 * Shared between mobile and backend for consistency
 */
export const caseCreationSchema = z.object({
  ownerName: z
    .string()
    .min(1, 'Owner name is required')
    .min(3, 'Owner name must be at least 3 characters'),
  
  mobile: z
    .string()
    .regex(/^\+?[0-9]{10,}$/, 'Enter a valid mobile number (10+ digits)')
    .optional()
    .or(z.literal('')),
  
  village: z
    .string()
    .min(1, 'Village is required'),
  
  taluka: z
    .string()
    .min(1, 'Taluka is required'),
  
  gatNo: z
    .string()
    .min(1, 'Gat number is required'),
  
  maujeNumber: z
    .string()
    .optional()
    .or(z.literal('')),
  
  address: z
    .string()
    .optional()
    .or(z.literal('')),
  
  origin: z
    .enum(['complaint', 'routine_survey', 'pilot_data'])
    .default('routine_survey'),
  
  complaintReference: z
    .string()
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
    .min(1, 'Note is required')
    .max(500, 'Note must be less than 500 characters'),
});

export type NoticeReviewFormData = z.infer<typeof noticeReviewSchema>;

/**
 * Zod schema for compliance recording
 */
export const complianceSchema = z.object({
  complied: z.boolean(),
  tippani: z
    .string()
    .optional()
    .or(z.literal('')),
  siteVerified: z.boolean().optional(),
  citizenAction: z
    .enum(['appeal', 'regularisation_request', 'none'])
    .optional(),
  townPlanningStatus: z.string().optional(),
  townPlanningNote: z.string().optional(),
});

export type ComplianceFormData = z.infer<typeof complianceSchema>;
