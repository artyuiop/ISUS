import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class QueryCategoryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page ต้องเป็นจำนวนเต็ม' })
  @Min(1, { message: 'page ต้องมีค่าอย่างน้อย 1' })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit ต้องเป็นจำนวนเต็ม' })
  @Min(1, { message: 'limit ต้องมีค่าอย่างน้อย 1' })
  @Max(100, { message: 'limit ต้องไม่เกิน 100' })
  limit: number = 10;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString({ message: 'search ต้องเป็นข้อความ' })
  search?: string;

  @IsOptional()
  @IsIn(['name', 'createdAt', 'updatedAt'], {
    message: 'sortBy ต้องเป็น name, createdAt หรือ updatedAt เท่านั้น',
  })
  sortBy: 'name' | 'createdAt' | 'updatedAt' = 'createdAt';

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsOptional()
  @IsIn(['asc', 'desc'], {
    message: 'order ต้องเป็น asc หรือ desc เท่านั้น',
  })
  order: 'asc' | 'desc' = 'desc';
}
