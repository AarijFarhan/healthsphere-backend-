import { ArrayMaxSize, ArrayMinSize, IsArray, IsString, Matches, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class MedicationListDto {
  @ApiProperty({ type: [String], minItems: 1, maxItems: 30 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @Matches(/\S/, { each: true, message: 'medication names should not be empty' })
  @MaxLength(100, { each: true })
  medications: string[];
}
