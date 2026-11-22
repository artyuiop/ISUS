import { registerAs } from '@nestjs/config';

export default registerAs('auth', () => ({
  refreshTokenExpiresInDays: Number(
    process.env.REFRESH_TOKEN_EXPIRES || 30,
  ),
}));
