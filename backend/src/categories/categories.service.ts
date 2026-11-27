import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';
import { QueryCategoryDto } from './dto/query-category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  // สร้างหมวดหมู่ใหม่ (Admin only)
  async create(dto: CreateCategoryDto) {
    const existing = await this.prisma.category.findFirst({
      where: {
        OR: [{ name: dto.name }, { slug: dto.slug }],
      },
      select: { name: true, slug: true },
    });

    if (existing) {
      if (existing.name === dto.name) {
        throw new ConflictException('ชื่อหมวดหมู่นี้มีอยู่ในระบบแล้ว');
      }
      if (existing.slug === dto.slug) {
        throw new ConflictException('slug นี้มีอยู่ในระบบแล้ว');
      }
    }

    try {
      const category = await this.prisma.category.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          description: dto.description,
        },
      });

      return {
        message: 'Category created successfully',
        data: category,
      };
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code: string }).code === 'P2002'
      ) {
        throw new ConflictException('ชื่อหมวดหมู่หรือ slug นี้มีอยู่ในระบบแล้ว');
      }
      throw error;
    }
  }

  // ดึงรายการหมวดหมู่ทั้งหมดที่ active พร้อม Pagination, Search, Sort (Public)
  async findAll(query: QueryCategoryDto) {
    const { page, limit, search, sortBy, order } = query;
    const skip = (page - 1) * limit;

    const where = {
      status: 'active' as const,
      ...(search
        ? {
            name: {
              contains: search,
              mode: 'insensitive' as const,
            },
          }
        : {}),
    };

    const [total, data] = await this.prisma.$transaction([
      this.prisma.category.count({ where }),
      this.prisma.category.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          [sortBy]: order,
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      message: 'Categories retrieved successfully',
      data,
      meta: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  // ดึงข้อมูลหมวดหมู่ตาม ID (Public)
  async findOne(id: string) {
    const category = await this.prisma.category.findFirst({
      where: {
        id,
        status: 'active',
      },
    });

    if (!category) {
      throw new NotFoundException('ไม่พบหมวดหมู่ที่ต้องการ');
    }

    return {
      message: 'Category retrieved successfully',
      data: category,
    };
  }

  // อัปเดตข้อมูลหมวดหมู่ (Admin only)
  async update(id: string, dto: UpdateCategoryDto) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!category) {
      throw new NotFoundException('ไม่พบหมวดหมู่ที่ต้องการแก้ไข');
    }

    if (dto.name || dto.slug) {
      const existing = await this.prisma.category.findFirst({
        where: {
          id: { not: id },
          OR: [
            ...(dto.name ? [{ name: dto.name }] : []),
            ...(dto.slug ? [{ slug: dto.slug }] : []),
          ],
        },
        select: { name: true, slug: true },
      });

      if (existing) {
        if (existing.name === dto.name) {
          throw new ConflictException('ชื่อหมวดหมู่นี้มีอยู่ในระบบแล้ว');
        }
        if (existing.slug === dto.slug) {
          throw new ConflictException('slug นี้มีอยู่ในระบบแล้ว');
        }
      }
    }

    try {
      const updated = await this.prisma.category.update({
        where: { id },
        data: dto,
      });

      return {
        message: 'Category updated successfully',
        data: updated,
      };
    } catch (error: unknown) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code: string }).code === 'P2002'
      ) {
        throw new ConflictException('ชื่อหมวดหมู่หรือ slug นี้มีอยู่ในระบบแล้ว');
      }
      throw error;
    }
  }

  // ลบหมวดหมู่แบบ Soft Delete โดยเปลี่ยนสถานะเป็น inactive (Admin only)
  async remove(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!category) {
      throw new NotFoundException('ไม่พบหมวดหมู่ที่ต้องการลบ');
    }

    if (category.status === 'inactive') {
      throw new BadRequestException('หมวดหมู่นี้ถูกยกเลิกการใช้งานอยู่แล้ว');
    }

    await this.prisma.category.update({
      where: { id },
      data: { status: 'inactive' },
    });

    return {
      message: 'Category deleted successfully',
    };
  }
}
