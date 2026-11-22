import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import authConfig from './config/refresh.config.js';
import type { JwtPayload } from './interfaces/jwt-payload.interface.js';
import type { SafeUser } from '../users/interfaces/user.interface.js';
import { getDeviceName } from '../common/device.util.js';

export type RegisterResult = {
  message: string;
  user: SafeUser;
};

export type LoginResult = {
  accessToken: string;
  refreshToken: string;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    @Inject(authConfig.KEY)
    private readonly authCfg: ConfigType<typeof authConfig>,
  ) { }

  // Register
  async register(dto: RegisterDto): Promise<RegisterResult> {
    const exists = await this.usersService.existsByEmail(dto.email);
    if (exists) {
      throw new ConflictException('มีผู้ใช้อีเมล์นี้แล้ว');
    }

    const hashedPassword = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    const user = await this.usersService.create({
      fname: dto.fname,
      lname: dto.lname,
      email: dto.email,
      hashedPassword,
    });

    return { message: 'สมัครสมาชิก สำเร็จ!!', user };
  }

  // Login
  async login(
    dto: LoginDto,
    userAgent?: string,
    ipAddress?: string,
  ): Promise<LoginResult> {
    const user = await this.usersService.findByEmailWithPassword(dto.email);

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await argon2.verify(
      user.password,
      dto.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status !== 'active') {
      throw new ForbiddenException('บัญชีถูกระงับการใช้งาน');
    }

    const refreshToken = randomBytes(64).toString('hex');
    const tokenHash = this.hashRefreshToken(refreshToken);

    const expiresAt = new Date();
    expiresAt.setDate(
      expiresAt.getDate() + this.authCfg.refreshTokenExpiresInDays,
    );

    const session = await this.prisma.auth_sessions.create({
      data: {
        user_sub: user.sub,
        expires_at: expiresAt,
        last_used_at: new Date(),

        device_name: getDeviceName(userAgent),
        user_agent: userAgent ?? null,
        ip_address: ipAddress ?? null,

        refresh_tokens: {
          create: {
            token_hash: tokenHash,
            expires_at: expiresAt,
          },
        },
      },
      select: {
        id: true,
      },
    });


    const payload: JwtPayload = {
      sub: user.sub,
      email: user.email,
      role: user.role,
      sid: session.id,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    // 8. Return tokens
    return {
      accessToken,
      refreshToken,
    };
  }

  // refresh-token
  async refresh(refreshToken: string): Promise<LoginResult> {
    if (!refreshToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const now = new Date();
    const tokenHash = this.hashRefreshToken(refreshToken);

    // ค้นหา Token พร้อมข้อมูล Session และ User
    const token = await this.prisma.refresh_tokens.findUnique({
      where: { token_hash: tokenHash },
      select: {
        id: true,
        used_at: true,
        revoked_at: true,
        expires_at: true,
        session: {
          select: {
            id: true,
            status: true,
            expires_at: true,
            user: {
              select: {
                sub: true,
                email: true,
                role: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!token) {
      throw new UnauthorizedException('Refresh token ไม่ถูกต้อง');
    }

    const { session } = token;
    const { user } = session;

    // ตรวจพบ Token เก่าที่ถูกนำกลับมาใช้ซ้ำ
    if (token.used_at) {
      await this.revokeSession(session.id);
      throw new UnauthorizedException('ตรวจพบการนำ Refresh Token กลับมาใช้ซ้ำ');
    }

    // ตรวจสอบสถานะ Token และ Session
    if (
      token.revoked_at ||
      token.expires_at <= now ||
      session.status !== 'active' ||
      session.expires_at <= now
    ) {
      throw new UnauthorizedException('Session หมดอายุหรือถูกยกเลิก');
    }

    // ตรวจสอบบัญชีผู้ใช้งาน
    if (user.status !== 'active') {
      await this.revokeSession(session.id);
      throw new ForbiddenException('บัญชีถูกระงับการใช้งาน');
    }

    // เตรียมข้อมูลสำหรับสร้าง Access Token
    const payload: JwtPayload = {
      sub: user.sub,
      email: user.email,
      role: user.role,
      sid: session.id,
    };

    // สร้าง Refresh Token ตัวใหม่
    const newRefreshToken = randomBytes(64).toString('hex');
    const newTokenHash = this.hashRefreshToken(newRefreshToken);

    // ทำ Token Rotation ภายใน Transaction เดียวกัน
    const result = await this.prisma.$transaction(async (tx) => {
      // ตรวจสอบ Session และ User อีกครั้งก่อนเปลี่ยน Token
      const currentSession = await tx.auth_sessions.findFirst({
        where: {
          id: session.id,
          status: 'active',
          expires_at: { gt: now }, // gt คือ มากกว่า
          user: {
            is: { status: 'active' },
          },
        },
        select: { id: true },
      });

      if (!currentSession) {
        return 'invalid-session';
      }

      // เปลี่ยน Token เก่าเป็น Used แบบ Atomic
      const { count } = await tx.refresh_tokens.updateMany({
        where: {
          id: token.id,
          used_at: null,
          revoked_at: null,
          expires_at: { gt: now },
        },
        data: {
          used_at: now,
        },
      });

      // ถ้าแก้ไขไม่ได้ แสดงว่า Token ถูกใช้หรือเปลี่ยนสถานะไปแล้ว
      if (count !== 1) {
        return 'reuse';
      }

      // บันทึก Refresh Token ตัวใหม่ โดยใช้วันหมดอายุเดิมของ Session
      await tx.refresh_tokens.create({
        data: {
          session_id: session.id,
          token_hash: newTokenHash,
          expires_at: session.expires_at,
        },
      });

      // อัปเดตเวลาที่ Session ถูกใช้งานครั้งล่าสุด
      await tx.auth_sessions.update({
        where: { id: session.id },
        data: {
          last_used_at: now,
        },
      });

      return 'rotated';
    });

    // จัดการผลลัพธ์หลัง Transaction
    if (result === 'reuse') {
      await this.revokeSession(session.id);
      throw new UnauthorizedException('ตรวจพบการนำ Refresh Token กลับมาใช้ซ้ำ');
    }

    if (result === 'invalid-session') {
      throw new UnauthorizedException('Session หมดอายุหรือถูกยกเลิก');
    }

    // สร้าง Access Token ใหม่หลัง Rotation สำเร็จ
    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  // logout
  async logout(refreshToken: string): Promise<void> {
    if (!refreshToken) return;

    // ค้นหา Session จาก Refresh Token
    const token = await this.prisma.refresh_tokens.findUnique({
      where: {
        token_hash: this.hashRefreshToken(refreshToken),
      },
      select: {
        session_id: true,
      },
    });

    // ไม่พบ Token ถือว่าออกจากระบบแล้ว
    if (!token) return;

    // ยกเลิก Session และ Refresh Token ทั้งหมด
    await this.revokeSession(token.session_id);
  }



  // PRIVATE FUNCTION

  // ยกเลิก Session และ Refresh Token ทั้งหมดใน Session นั้น
  private async revokeSession(sessionId: string): Promise<void> {
    const now = new Date();

    await this.prisma.$transaction([
      // เปลี่ยนสถานะ Session เป็น Revoked
      this.prisma.auth_sessions.updateMany({
        where: {
          id: sessionId,
          status: 'active',
        },
        data: {
          status: 'revoked',
          revoked_at: now,
        },
      }),

      // ยกเลิก Refresh Token ทุกตัวใน Session
      this.prisma.refresh_tokens.updateMany({
        where: {
          session_id: sessionId,
          revoked_at: null,
        },
        data: {
          revoked_at: now,
        },
      }),
    ]);
  }

  // Hash Refresh Token ก่อนนำไปค้นหาใน Database
  private hashRefreshToken(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }


}
