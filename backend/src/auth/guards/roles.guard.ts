
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../interfaces/auth-user.interface.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // อ่าน roles จาก Method หรือ Controller
    const requiredRoles = this.reflector.getAllAndOverride<AuthenticatedUser['role'][]>
    (ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // ไม่มีการกำหนด @Roles() หมายถึงไม่จำกัด Role
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    // ดึง User ที่ผ่านการตรวจสอบจาก JwtStrategy
    const request = context.switchToHttp().getRequest<{
      user?: AuthenticatedUser;
    }>();

    const user = request.user;


    // ไม่พบ User หรือ Role ไม่ตรงกับที่กำหนด
    if (!user || !requiredRoles.includes(user.role)) {
      throw new ForbiddenException('คุณไม่มีสิทธิ์เข้าถึง');
    }
    

    return true;
  }
}
