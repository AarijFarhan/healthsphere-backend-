import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class PredictRiskDto {
  @ApiProperty({ type: [String], maxItems: 20 })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  symptoms: string[];

  @ApiProperty()
  @IsUUID()
  patientId: string;
}

export class AnalyzeTextDto {
  @ApiProperty({ maxLength: 5000 })
  @IsString()
  @Matches(/\S/, { message: 'text should not be empty' })
  @MaxLength(5000)
  text: string;
}
