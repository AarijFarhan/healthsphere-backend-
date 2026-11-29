import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationDto } from '../common/pagination/pagination.dto';
import { paginated } from '../common/pagination/pagination';
import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    private prisma: PrismaService,
    private gateway: NotificationsGateway,
  ) {}

  async getNotifications(userId: string, pagination?: PaginationDto) {
    const page = pagination?.page || 1;
    const limit = pagination?.limit || 20;
    const where = { userId };
    const [items, total] = await Promise.all([this.prisma.notification.findMany({
      where: { userId },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
    }), this.prisma.notification.count({ where })]);
    return paginated(items, total, page, limit);
  }

  async createNotification(userId: string, title: string, body: string, type = 'info', link?: string) {
    const notification = await this.prisma.notification.create({
      data: { userId, title, body, type, link },
    });
    this.gateway.emitToUser(userId, 'notification:new', notification);
    return notification;
  }

  emitAppointmentStatus(userIds: string[], appointment: { id: string; status: string }) {
    for (const userId of userIds) {
      this.gateway.emitToUser(userId, 'appointment:status', { id: appointment.id, status: appointment.status });
    }
  }

  async markRead(id: string) {
    return this.prisma.notification.update({ where: { id }, data: { isRead: true } });
  }

  async markAllRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, isRead: false } });
  }
}
