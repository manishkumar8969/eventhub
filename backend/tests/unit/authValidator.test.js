const { registerSchema, loginSchema } = require('../../src/validators/authValidator');

describe('authValidator', () => {
  describe('registerSchema', () => {
    it('normalizes email and trims name for valid payloads', () => {
      const parsed = registerSchema.parse({
        name: '  Aarav Sharma  ',
        email: '  Aarav.Sharma@Example.COM ',
        password: 'StrongPassword123',
      });

      expect(parsed).toEqual({
        name: 'Aarav Sharma',
        email: 'aarav.sharma@example.com',
        password: 'StrongPassword123',
      });
    });

    it('strips injected role field instead of accepting it', () => {
      const parsed = registerSchema.parse({
        name: 'Aarav',
        email: 'aarav@example.com',
        password: 'StrongPassword123',
        role: 'admin',
      });

      expect(parsed.role).toBeUndefined();
    });

    it('rejects short passwords and invalid emails', () => {
      const result = registerSchema.safeParse({
        name: 'A',
        email: 'not-an-email',
        password: 'short',
      });

      expect(result.success).toBe(false);
      expect(result.error.issues.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('loginSchema', () => {
    it('normalizes email and requires non-empty password', () => {
      const parsed = loginSchema.parse({
        email: '  ADMIN@Example.com ',
        password: 'password123',
      });

      expect(parsed).toEqual({
        email: 'admin@example.com',
        password: 'password123',
      });
    });

    it('rejects missing password', () => {
      const result = loginSchema.safeParse({
        email: 'user@example.com',
        password: '',
      });

      expect(result.success).toBe(false);
    });
  });
});
