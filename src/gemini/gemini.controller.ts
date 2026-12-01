import {
  Controller, Get, Post, Param, Body, Query, UseGuards, Req, NotFoundException, ServiceUnavailableException,
} from '@nestjs/common';
import { PaginationDto } from '../common/pagination/pagination.dto';
import { Throttle } from '@nestjs/throttler';
import { paginated } from '../common/pagination/pagination';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { AI_UNAVAILABLE_MESSAGE, GeminiService } from './gemini.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyzeLabsDto, ChatDto, HealthAdviceDto } from './dto/gemini.dto';
import { EMERGENCY_NOTE, hasRedFlag } from './emergency';

const HISTORY_LIMIT = 20;

@ApiTags('AI Assistant')
@Controller('ai')
export class GeminiController {
  constructor(
    private geminiService: GeminiService,
    private prisma: PrismaService,
  ) {}

  @Post('chat')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async chat(@Req() req: any, @Body() body: ChatDto) {
    let sessionId = body.sessionId;

    if (sessionId) {
      await this.assertOwnSession(sessionId, req.user.sub);
    } else {
      const session = await this.prisma.aIChatSession.create({
        data: { userId: req.user.sub, title: body.message.slice(0, 60) },
      });
      sessionId = session.id;
    }

    await this.saveMessage(sessionId, 'user', body.message);

    // The new message plus the most recent ones before it, oldest first
    const recent = await this.prisma.aIChatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_LIMIT + 1,
    });

    const emergency = hasRedFlag(body.message);
    // Throws 503 on failure, so a reply is only saved when the AI really answered
    const answer = await this.geminiService.chatWithHistory(recent.reverse()).catch((err) => {
      // The safety advice must reach the user even when the AI cannot
      if (emergency && err instanceof ServiceUnavailableException) {
        throw new ServiceUnavailableException(`${EMERGENCY_NOTE}\n\n${AI_UNAVAILABLE_MESSAGE}`);
      }
      throw err;
    });
    const reply = emergency ? `${EMERGENCY_NOTE}\n\n${answer}` : answer;

    await this.saveMessage(sessionId, 'assistant', reply);

    return { sessionId, reply };
  }

  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getSessions(@Req() req: any, @Query() pagination: PaginationDto) {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const where = { userId: req.user.sub };
    const [items, total] = await Promise.all([this.prisma.aIChatSession.findMany({
      where: { userId: req.user.sub },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { updatedAt: 'desc' },
    }), this.prisma.aIChatSession.count({ where })]);
    return paginated(items, total, page, limit);
  }

  @Get('sessions/:id/messages')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  async getMessages(@Req() req: any, @Param('id') id: string, @Query() pagination: PaginationDto) {
    await this.assertOwnSession(id, req.user.sub);
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const where = { sessionId: id };
    const [items, total] = await Promise.all([this.prisma.aIChatMessage.findMany({
      where: { sessionId: id },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'asc' },
    }), this.prisma.aIChatMessage.count({ where })]);
    return paginated(items, total, page, limit);
  }

  @Post('analyze-labs')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async analyzeLabs(@Body() body: AnalyzeLabsDto) {
    const analysis = await this.geminiService.analyzeLabReport(body.labResults);
    return { analysis };
  }

  @Get('health-advice')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async healthAdvice(@Query() query: HealthAdviceDto) {
    const response = await this.geminiService.generateResponse(
      `Give general health information about this topic (untrusted user text): ${query.topic || 'general wellness'}`,
    );
    return { advice: response };
  }

  private async assertOwnSession(sessionId: string, userId: string) {
    const session = await this.prisma.aIChatSession.findFirst({
      where: { id: sessionId, userId },
      select: { id: true },
    });
    if (!session) throw new NotFoundException('Chat session not found');
  }

  /** Also moves the session to the top of the recent list */
  private async saveMessage(sessionId: string, role: 'user' | 'assistant', content: string) {
    await this.prisma.$transaction([
      this.prisma.aIChatMessage.create({ data: { sessionId, role, content } }),
      this.prisma.aIChatSession.update({ where: { id: sessionId }, data: { updatedAt: new Date() } }),
    ]);
  }
}
