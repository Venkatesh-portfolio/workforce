const DEV_ONLY_SECRET = 'workforce-dev-only-secret-never-use-in-production-0000';

export const isProduction = () => process.env.NODE_ENV === 'production';

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (isProduction()) {
    throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
  }
  return secret || DEV_ONLY_SECRET;
}

export function getCorsOrigins(): string[] {
  return (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

/** Fails fast on insecure production configuration. Returns warnings for optional providers. */
export function assertProductionConfig(): string[] {
  const warnings: string[] = [];
  if (!isProduction()) return warnings;

  const errors: string[] = [];
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) errors.push('JWT_SECRET (>=32 chars)');
  if (!process.env.OTP_PEPPER || process.env.OTP_PEPPER.length < 16) errors.push('OTP_PEPPER (>=16 chars)');
  if (getCorsOrigins().length === 0) errors.push('CORS_ORIGINS');
  if (!process.env.DATABASE_URL && !process.env.DB_PASSWORD) errors.push('DATABASE_URL or DB_PASSWORD');
  if (getCorsOrigins().some((o) => o.includes('localhost'))) errors.push('CORS_ORIGINS must not contain localhost');
  if (errors.length) {
    throw new Error(`Missing/insecure production configuration: ${errors.join(', ')}`);
  }

  if ((process.env.SMS_OTP_PROVIDER || 'mock_testing') === 'mock_testing') {
    warnings.push('SMS_OTP_PROVIDER is mock_testing — OTP login is disabled in production until a real SMS provider is configured.');
  }
  if ((process.env.PAYMENT_GATEWAY || 'demo') === 'demo') {
    warnings.push('PAYMENT_GATEWAY is demo — paid memberships cannot be activated in production.');
  }
  if ((process.env.TELEPHONE_PROVIDER || 'simulation') === 'exotel' && !process.env.EXOTEL_WEBHOOK_SECRET) {
    warnings.push('EXOTEL_WEBHOOK_SECRET missing — telephony webhooks will be rejected in production.');
  }
  return warnings;
}
