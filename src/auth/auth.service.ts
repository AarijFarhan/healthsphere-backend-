import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto, LoginDto, ResetPasswordDto } from './dto/auth.dto';
import { MailService } from './mail.service';
import { getRefreshSecret, hashToken } from './auth.tokens';

const RESET_TOKEN_LIFETIME_MS = 60 * 60 * 1000;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly refreshSecret: string;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
    private mail: MailService,
  ) {
    // Resolved here so a missing production secret stops the app at startup
    this.refreshSecret = getRefreshSecret(config, this.logger);
  }

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new UnauthorizedException('Email already registered');

    const role = dto.role || 'patient';
    const fullName = dto.fullName?.trim() || dto.email.split('@')[0];
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: { email: dto.email, passwordHash, role },
      });
      if (role === 'clinician') {
        await tx.clinician.create({
          data: {
            userId: created.id,
            fullName,
            specialty: dto.specialty?.trim() || 'General Practice',
            facilityName: dto.facilityName?.trim() || 'Not specified',
          },
        });
      } else {
        await tx.patient.create({
          data: {
            userId: created.id,
            fullName,
            dob: dto.dob ? new Date(dto.dob) : new Date('2000-01-01T00:00:00.000Z'),
            gender: dto.gender?.trim() || 'not specified',
          },
        });
      }
      return created;
    });

    const tokens = await this.issueTokens(user);
    return { user: { id: user.id, email: user.email, role: user.role }, ...tokens };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) throw new UnauthorizedException('Invalid credentials');

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid credentials');

    const tokens = await this.issueTokens(user);
    return { user: { id: user.id, email: user.email, role: user.role }, ...tokens };
  }

  async getMe(userId: string) {
    if (process.env.DEMO_MODE === 'true' && userId === 'demo-user-id') {
      const patient = await this.prisma.patient.findFirst({
        where: { user: { email: 'patient@demo.com' } },
      });
      const clinician = await this.prisma.clinician.findFirst({
        where: { user: { email: 'clinician@demo.com' } },
      });
      return {
        id: 'demo-user-id',
        email: 'demo@healthsphere.local',
        role: 'demo',
        patient,
        clinician,
      };
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { patient: true, clinician: true },
    });
    if (!user) throw new UnauthorizedException('User not found');
    const { passwordHash, refreshTokenHash, passwordResetTokenHash, passwordResetExpiresAt, ...rest } = user;
    return rest;
  }

  async refresh(refreshToken: string) {
    const invalid = () => new UnauthorizedException('Invalid refresh token');
    const payload = this.verifyRefreshToken(refreshToken);
    if (!payload) throw invalid();

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive) throw invalid();

    const tokens = this.signTokens(user);
    // Compare and replace in one query, so a token can only be used once
    const rotated = await this.prisma.user.updateMany({
      where: { id: user.id, refreshTokenHash: hashToken(refreshToken) },
      data: { refreshTokenHash: hashToken(tokens.refreshToken) },
    });
    if (!rotated.count) {
      // An old token was reused: revoke the session
      await this.prisma.user.update({ where: { id: user.id }, data: { refreshTokenHash: null } });
      throw invalid();
    }
    return tokens;
  }

  async logout(refreshToken: string) {
    const payload = this.verifyRefreshToken(refreshToken);
    if (payload) {
      await this.prisma.user.updateMany({
        where: { id: payload.sub, refreshTokenHash: hashToken(refreshToken) },
        data: { refreshTokenHash: null },
      });
    }
    return { message: 'Logged out' };
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user) {
      const token = randomBytes(32).toString('hex');
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetTokenHash: hashToken(token),
          passwordResetExpiresAt: new Date(Date.now() + RESET_TOKEN_LIFETIME_MS),
        },
      });
      // Not awaited, so response time does not depend on the mail server
      this.mail.sendPasswordReset(user.email, token).catch((err: Error) => {
        this.logger.error(`Password reset email failed: ${err.message}`);
      });
    }
    return { message: 'If an account exists for that email, a password reset link has been sent.' };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    const result = await this.prisma.user.updateMany({
      where: {
        passwordResetTokenHash: hashToken(dto.token),
        passwordResetExpiresAt: { gt: new Date() },
      },
      data: {
        passwordHash,
        passwordResetTokenHash: null,
        passwordResetExpiresAt: null,
        refreshTokenHash: null,
      },
    });
    if (!result.count) throw new BadRequestException('Invalid or expired reset token');
    return { message: 'Password has been reset. You can now sign in.' };
  }

  private async issueTokens(user: { id: string; email: string; role: string }) {
    const tokens = this.signTokens(user);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshTokenHash: hashToken(tokens.refreshToken) },
    });
    return tokens;
  }

  private signTokens(user: { id: string; email: string; role: string }) {
    return {
      accessToken: this.jwtService.sign({ sub: user.id, email: user.email, role: user.role }),
      refreshToken: this.jwtService.sign(
        { sub: user.id, type: 'refresh', jti: randomUUID() },
        { secret: this.refreshSecret, expiresIn: this.config.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d' },
      ),
    };
  }

  private verifyRefreshToken(token: string): { sub: string } | null {
    try {
      const payload = this.jwtService.verify(token, { secret: this.refreshSecret });
      return payload.type === 'refresh' && payload.sub ? payload : null;
    } catch {
      return null;
    }
  }
}
