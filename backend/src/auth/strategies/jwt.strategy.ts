import {
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import jwtConfig from '../config/jwt.config.js';

interface JwtPayload {
  sub: string;
  email: string;
  role: 'user' | 'admin';
  sid: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    @Inject(jwtConfig.KEY)
    config: ConfigType<typeof jwtConfig>,
    private readonly prisma: PrismaService,
  ) {
    if (!config.secret) {
      throw new Error('JWT_ACCESS_SECRET is not configured');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.secret,
    });
  }

  async validate(payload: JwtPayload) {
    if (!payload.sub || !payload.sid) {
      throw new UnauthorizedException('Invalid access token');
    }

    const user = await this.prisma.user.findUnique({
      where: { sub: payload.sub },
      select: {
        sub: true,
        email: true,
        role: true,
        status: true,
      },
    });

    if (!user || user.status !== 'active') {
      throw new UnauthorizedException('บัญชีไม่สามารถใช้งานได้');
    }

    // Validate session
    const session = await this.prisma.auth_sessions.findFirst({
      where: {
        id: payload.sid,
        user_sub: user.sub,
        status: 'active',
        expires_at: {
          gt: new Date(),
        },
      },
      select: {
        id: true,
      },
    });

    if (!session) {
      throw new UnauthorizedException('Session หมดอายุหรือถูกยกเลิก');
    }

    // Return authenticated user
    return {
      sub: user.sub,
      email: user.email,
      role: user.role,
      sid: session.id,
    };
  }
}