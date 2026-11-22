import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  SafeUser,
  UserWithPassword,
  CreateUserData,
} from './interfaces/user.interface.js';
import { handleUniqueConstraintError } from '../common/prisma-error.js';

export type { SafeUser, UserWithPassword, CreateUserData };

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  // ค้นหา User ด้วย Email
  async findByEmail(email: string): Promise<SafeUser | null> {
    const normalizedEmail = this.normalizeEmail(email);

    return this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        sub: true,
        fname: true,
        lname: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });
  }

  // ค้นหา User ด้วย Email พร้อม password hash
  async findByEmailWithPassword(email: string): Promise<UserWithPassword | null> {
    const normalizedEmail = this.normalizeEmail(email);

    return this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        sub: true,
        fname: true,
        lname: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
        password: true,
      },
    });
  }

  // ค้นหา User ด้วย sub
  async findBySub(sub: string): Promise<SafeUser | null> {
    return this.prisma.user.findUnique({
      where: { sub },
      select: {
        sub: true,
        fname: true,
        lname: true,
        email: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });
  }

  // ตรวจสอบว่า Email มีอยู่ในระบบแล้วหรือไม่
  async existsByEmail(email: string): Promise<boolean> {
    const normalizedEmail = this.normalizeEmail(email);

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { sub: true },
    });

    return user !== null;
  }

  // สร้าง User ใหม่
  async create(data: CreateUserData): Promise<SafeUser> {
    const normalizedEmail = this.normalizeEmail(data.email);

    try {
      return await this.prisma.user.create({
        data: {
          fname: data.fname,
          lname: data.lname,
          email: normalizedEmail,
          password: data.hashedPassword,
        },
        select: {
          sub: true,
          fname: true,
          lname: true,
          email: true,
          role: true,
          status: true,
          createdAt: true,
        },
      });
    } catch (error: unknown) {
      handleUniqueConstraintError(error, 'มีผู้ใช้อีเมล์นี้แล้ว');
    }
  } 

  // ค้นหา User ด้วย sub หรือ throw NotFoundException
  async findBySubOrThrow(sub: string): Promise<SafeUser> {
    const user = await this.findBySub(sub);

    if (!user) {
      throw new NotFoundException('ไม่พบผู้ใช้งาน');
    }

    return user;
  }

  // Normalize email: trim whitespace + lowercase
  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }
}
