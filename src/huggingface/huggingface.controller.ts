import { Controller, Post, Get, Body, Param, UseGuards, Query, NotFoundException } from '@nestjs/common';
import { AnalyzeTextDto, PredictRiskDto } from './dto/ml.dto';
import { MedicationListDto } from '../medications/dto/medications.dto';
import { triageSymptoms } from '../symptoms/triage';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { HuggingFaceService } from './huggingface.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PaginationDto } from '../common/pagination/pagination.dto';
import { paginated } from '../common/pagination/pagination';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('AI Models')
@Controller('ml')
@Throttle({ default: { limit: 20, ttl: 60000 } })
export class HuggingFaceController {
  constructor(
    private hfService: HuggingFaceService,
    private prisma: PrismaService,
  ) {}

  @Post('predict-risk')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async predictRisk(@Body() body: PredictRiskDto) {
    const patient = await this.prisma.patient.findUnique({
      where: { id: body.patientId },
      select: { id: true },
    });
    if (!patient) throw new NotFoundException('Patient not found');

    const { level, advice, basis } = triageSymptoms(body.symptoms);

    await this.prisma.riskAssessment.create({
      data: {
        patientId: body.patientId,
        condition: 'Rule-based symptom triage (not a diagnosis)',
        // The column is required. This is a flag (1 = urgent, 0 = routine), not a probability
        riskScore: level === 'urgent' ? 1 : 0,
        riskLevel: level === 'urgent' ? 'high' : 'low',
        factors: body.symptoms,
        recommendation: advice,
        modelUsed: 'rule-based-triage',
      },
    });

    return { level, advice, basis };
  }

  @Post('analyze-text')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async analyzeText(@Body() body: AnalyzeTextDto) {
    return this.hfService.analyzeMedicalText(body.text);
  }

  @Post('medication-safety')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async checkMedicationSafety(@Body() body: MedicationListDto) {
    return this.hfService.assessMedicationSafety(body.medications);
  }

  @Get('risk-assessments/:patientId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getRiskAssessments(@Param('patientId') patientId: string, @Query() pagination: PaginationDto) {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const where = { patientId };
    const [items, total] = await Promise.all([this.prisma.riskAssessment.findMany({
      where: { patientId },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { assessedAt: 'desc' },
    }), this.prisma.riskAssessment.count({ where })]);
    return paginated(items, total, page, limit);
  }
}
