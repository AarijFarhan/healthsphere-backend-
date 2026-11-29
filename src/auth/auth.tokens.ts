import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac } from 'crypto';

export function getAccessSecret(config: ConfigService): string {
  return config.get<string>('JWT_SECRET') || 'hs-jwt-super-secret-key-change-in-production';
}

export function getRefreshSecret(config: ConfigService, logger: Logger): string {
  const secret = config.get<string>('JWT_REFRESH_SECRET');
  if (secret) return secret;
  if (config.get<string>('NODE_ENV') === 'production') {
    throw new Error('JWT_REFRESH_SECRET is required in production');
  }
  logger.warn('JWT_REFRESH_SECRET is not set; deriving a development-only secret from JWT_SECRET');
  return createHmac('sha256', getAccessSecret(config)).update('refresh-token').digest('hex');
}

/** SHA-256 is enough here because the tokens are long random values, not passwords. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
