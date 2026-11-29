import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private config: ConfigService) {}

  async sendPasswordReset(to: string, token: string) {
    const frontendUrl = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173').replace(/\/+$/, '');
    const link = `${frontendUrl}/reset-password?token=${token}`;
    const host = this.config.get<string>('SMTP_HOST');

    if (!host) {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        this.logger.error('SMTP is not configured; the password reset email was not sent');
      } else {
        // Development only: this is how the link is delivered without a mail server
        this.logger.log(`SMTP is not configured. Password reset link: ${link}`);
      }
      return;
    }

    const port = Number(this.config.get<string>('SMTP_PORT') || 587);
    const user = this.config.get<string>('SMTP_USER');
    const transport = createTransport({
      host,
      port,
      secure: port === 465,
      auth: user ? { user, pass: this.config.get<string>('SMTP_PASS') } : undefined,
    });

    await transport.sendMail({
      from: this.config.get<string>('MAIL_FROM') || user,
      to,
      subject: 'Reset your HealthSphere password',
      text: `Use this link to reset your password. It expires in 1 hour.\n\n${link}\n\nIf you did not request this, you can ignore this email.`,
    });
  }
}
