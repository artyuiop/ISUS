import { ConflictException } from "@nestjs/common";

export function isPrismaError(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: string }).code === code
  );
}

export function handleUniqueConstraintError(
  error: unknown,
  message: string,
): never {
  if (isPrismaError(error, 'P2002')) {
    throw new ConflictException(message);
  }
  throw error;
}