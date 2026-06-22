export const SERVER_CONFIG = {
  PORT: process.env.PORT || '3000',
  NODE_ENV: process.env.NODE_ENV || 'development',
} as const;

export const JWT_CONFIG = {
  SECRET: process.env.JWT_SECRET,
  FALLBACK_SECRET: 'fallback-secret-change-in-production',
  EXPIRES_IN: '7d',
} as const;

export const AUTH_ERRORS = {
  UNAUTHORIZED: 'Unauthorized - please log in',
  INVALID_CREDENTIALS: 'Invalid email or password',
  EMAIL_ALREADY_EXISTS: 'An account with this email already exists',
  TOKEN_EXPIRED: 'Your session has expired, please log in again',
  FORBIDDEN: 'You do not have permission to perform this action',
} as const;
