import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsObject, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ChatDto {
  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Matches(/\S/, { message: 'message should not be empty' })
  @MaxLength(2000)
  message: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  sessionId?: string;
}

export class AnalyzeLabsDto {
  @ApiProperty({ type: [Object] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(50)
  @IsObject({ each: true })
  labResults: Record<string, unknown>[];
}

export class HealthAdviceDto {
  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  topic?: string;
}
