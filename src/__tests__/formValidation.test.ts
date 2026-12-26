import { caseCreationSchema, siteInspectionSchema, complianceSchema } from '../schemas/caseSchema';

/**
 * Test cases for form validation schemas
 */

describe('Form Validation Schemas', () => {
  describe('caseCreationSchema', () => {
    it('should validate a complete case creation form', () => {
      const validData = {
        ownerName: 'John Doe',
        mobile: '+919876543210',
        village: 'Pune',
        taluka: 'Pune',
        gatNo: '123/A',
        maujeNumber: '45',
        address: 'Near temple',
        origin: 'complaint' as const,
      };

      const result = caseCreationSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.ownerName).toBe('John Doe');
      }
    });

    it('should reject case with missing owner name', () => {
      const invalidData = {
        ownerName: '',
        village: 'Pune',
        taluka: 'Pune',
        gatNo: '123/A',
        origin: 'department_inspection' as const,
      };

      const result = caseCreationSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.flatten().fieldErrors.ownerName).toBeDefined();
      }
    });

    it('should reject owner name that is too short', () => {
      const invalidData = {
        ownerName: 'AB', // Too short (min 3)
        village: 'Pune',
        taluka: 'Pune',
        gatNo: '123/A',
        origin: 'department_inspection' as const,
      };

      const result = caseCreationSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should reject invalid mobile number', () => {
      const invalidData = {
        ownerName: 'John Doe',
        mobile: '123', // Too short
        village: 'Pune',
        taluka: 'Pune',
        gatNo: '123/A',
        origin: 'department_inspection' as const,
      };

      const result = caseCreationSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.flatten().fieldErrors.mobile).toBeDefined();
      }
    });

    it('should accept valid international mobile format', () => {
      const validData = {
        ownerName: 'John Doe',
        mobile: '+919876543210',
        village: 'Pune',
        taluka: 'Pune',
        gatNo: '123/A',
        origin: 'department_inspection' as const,
      };

      const result = caseCreationSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should require gat number', () => {
      const invalidData = {
        ownerName: 'John Doe',
        village: 'Pune',
        taluka: 'Pune',
        gatNo: '', // Empty
        origin: 'department_inspection' as const,
      };

      const result = caseCreationSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.flatten().fieldErrors.gatNo).toBeDefined();
      }
    });

    it('should allow optional fields when origin is provided', () => {
      const minimalData = {
        ownerName: 'John Doe',
        village: 'Pune',
        taluka: 'Pune',
        gatNo: '123/A',
        origin: 'department_inspection' as const,
      };

      const result = caseCreationSchema.safeParse(minimalData);
      expect(result.success).toBe(true);
    });
  });

  describe('complianceSchema', () => {
    it('should validate compliance with required tippani', () => {
      const validData = {
        complied: true,
        tippani: 'Property owner complied with notice',
      };

      const result = complianceSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should allow empty tippani', () => {
      const validData = {
        complied: false,
        tippani: '',
      };

      const result = complianceSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should include optional citizen action', () => {
      const validData = {
        complied: false,
        tippani: 'Owner requested regularisation',
        citizenAction: 'regularisation_request' as const,
      };

      const result = complianceSchema.safeParse(validData);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.citizenAction).toBe('regularisation_request');
      }
    });

    it('should reject invalid citizen action', () => {
      const invalidData = {
        complied: false,
        tippani: 'Some note',
        citizenAction: 'invalid_action',
      };

      const result = complianceSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });

  describe('siteInspectionSchema', () => {
    it('should validate site inspection with photos and checklist', () => {
      const validData = {
        photosCount: 2,
        checklistItems: [
          { question: 'Property exists?', answer: 'Yes' },
          { question: 'Owner present?', answer: 'No' },
        ],
      };

      const result = siteInspectionSchema.safeParse(validData);
      expect(result.success).toBe(true);
    });

    it('should require at least one photo', () => {
      const invalidData = {
        photosCount: 0,
        checklistItems: [
          { question: 'Property exists?', answer: 'Yes' },
        ],
      };

      const result = siteInspectionSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });

    it('should require at least one checklist item', () => {
      const invalidData = {
        photosCount: 1,
        checklistItems: [],
      };

      const result = siteInspectionSchema.safeParse(invalidData);
      expect(result.success).toBe(false);
    });
  });
});
