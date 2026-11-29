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

  async updateAppointment(id: string, dto: UpdateAppointmentDto) {
    const apt = await this.prisma.appointment.findUnique({ where: { id } });
    if (!apt) throw new NotFoundException('Appointment not found');
    const updated = await this.prisma.appointment.update({
      where: { id },
      data: { status: dto.status, notes: dto.notes },
    });
    if (updated.status !== apt.status) await this.notifyAppointment(id, 'status-changed');
    return updated;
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
          '/dashboard/clinician/notifications',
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
