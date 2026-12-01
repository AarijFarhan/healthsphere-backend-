import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAppointmentDto, UpdateAppointmentDto } from './dto/appointment.dto';
import { PaginationDto } from '../common/pagination/pagination.dto';
import { paginated } from '../common/pagination/pagination';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async getAppointments(userId: string, role: string, query: PaginationDto) {
    const where: any = {};
    if (role === 'patient') {
      const patient = await this.prisma.patient.findUnique({ where: { userId } });
      if (!patient) throw new NotFoundException('Patient not found');
      where.patientId = patient.id;
    } else if (role === 'clinician') {
      const clinician = await this.prisma.clinician.findUnique({ where: { userId } });
      if (!clinician) throw new NotFoundException('Clinician not found');
      where.clinicianId = clinician.id;
    }
    const page = query.page || 1;
    const limit = query.limit || 20;
    const [items, total] = await Promise.all([
      this.prisma.appointment.findMany({ where, skip: (page - 1) * limit, take: limit, include: {
        patient: { select: { fullName: true } },
        clinician: { select: { fullName: true, specialty: true } },
      }, orderBy: { scheduledAt: 'desc' } }),
      this.prisma.appointment.count({ where }),
    ]);
    return paginated(items, total, page, limit);
  }

  async createAppointment(dto: CreateAppointmentDto, userId: string) {
    const patient = await this.prisma.patient.findUnique({ where: { userId } });
    if (!patient) throw new NotFoundException('Patient not found');

    const appointment = await this.prisma.appointment.create({
      data: {
        patientId: patient.id,
        clinicianId: dto.clinicianId,
        scheduledAt: new Date(dto.scheduledAt),
        reason: dto.reason,
        notes: dto.notes,
        status: 'requested',
      },
      include: {
        clinician: { select: { fullName: true, specialty: true } },
      },
    });
    await this.notifyAppointment(appointment.id, 'created');
    return appointment;
  }

  async updateAppointment(id: string, dto: UpdateAppointmentDto, userId: string, role: string) {
    const apt = await this.prisma.appointment.findUnique({ where: { id } });
    if (!apt) throw new NotFoundException('Appointment not found');

    if (role === 'clinician') {
      const clinician = await this.prisma.clinician.findUnique({ where: { userId } });
      if (!clinician || apt.clinicianId !== clinician.id) throw new NotFoundException('Appointment not found');
      if (dto.status && !['confirmed', 'cancelled', 'completed'].includes(dto.status)) {
        throw new NotFoundException('Invalid status');
      }
    } else if (role === 'patient') {
      const patient = await this.prisma.patient.findUnique({ where: { userId } });
      if (!patient || apt.patientId !== patient.id) throw new NotFoundException('Appointment not found');
      if (dto.status && dto.status !== 'cancelled') throw new NotFoundException('Invalid status');
    }

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status: dto.status, notes: dto.notes },
      include: {
        patient: { select: { fullName: true } },
        clinician: { select: { fullName: true, specialty: true } },
      },
    });
    if (updated.status !== apt.status) await this.notifyAppointment(id, 'status-changed');
    return updated;
  }

  async getPendingCount(userId: string, role: string) {
    if (role !== 'clinician') return { count: 0 };
    const clinician = await this.prisma.clinician.findUnique({ where: { userId } });
    if (!clinician) throw new NotFoundException('Clinician not found');
    const count = await this.prisma.appointment.count({
      where: { clinicianId: clinician.id, status: 'requested' },
    });
    return { count };
  }

  /** Never throws: a notification problem must not fail the appointment request. */
  private async notifyAppointment(id: string, event: 'created' | 'status-changed') {
    try {
      const appointment = await this.prisma.appointment.findUnique({
        where: { id },
        include: {
          patient: { select: { userId: true, fullName: true } },
          clinician: { select: { userId: true, fullName: true } },
        },
      });
      if (!appointment) return;
      const { patient, clinician, status, scheduledAt } = appointment;
      const when = scheduledAt.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

      this.notifications.emitAppointmentStatus([patient.userId, clinician.userId], appointment);

      if (event === 'created') {
        await this.notifications.createNotification(
          clinician.userId,
          'New appointment request',
          `${patient.fullName} requested an appointment on ${when}.`,
          'info',
          '/dashboard/clinician/appointments',
        );
      } else {
        const type = status === 'confirmed' || status === 'completed' ? 'success' : status === 'cancelled' ? 'alert' : 'info';
        await this.notifications.createNotification(
          patient.userId,
          'Appointment status updated',
          `Your appointment with ${clinician.fullName} on ${when} is now ${status}.`,
          type,
          '/dashboard/patient/appointments',
        );
      }
    } catch (err) {
      this.logger.error(`Notification failed for appointment ${id}`, (err as Error).stack);
    }
  }
}
