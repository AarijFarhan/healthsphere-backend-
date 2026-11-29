import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { loggerConfig } from './common/logger/logger.config';
import { HealthModule } from './health/health.module';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { CloudinaryModule } from './cloudinary/cloudinary.module';
import { GeminiModule } from './gemini/gemini.module';
import { HuggingFaceModule } from './huggingface/huggingface.module';
import { AuthModule } from './auth/auth.module';
import { PatientsModule } from './patients/patients.module';
import { CliniciansModule } from './clinicians/clinicians.module';
import { RecordsModule } from './records/records.module';
import { LabsModule } from './labs/labs.module';
import { InsightsModule } from './insights/insights.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { DocumentsModule } from './documents/documents.module';
import { ReportsModule } from './reports/reports.module';
import { NotificationsModule } from './notifications/notifications.module';
import { MedicationsModule } from './medications/medications.module';
import { SymptomsModule } from './symptoms/symptoms.module';
import { AdminModule } from './admin/admin.module';
import { FacilitiesModule } from './facilities/facilities.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LoggerModule.forRootAsync({ inject: [ConfigService], useFactory: loggerConfig }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
    PrismaModule,
    CloudinaryModule,
    GeminiModule,
    HuggingFaceModule,
    AuthModule,
    PatientsModule,
    CliniciansModule,
    RecordsModule,
    LabsModule,
    InsightsModule,
    AppointmentsModule,
    DocumentsModule,
    ReportsModule,
    NotificationsModule,
    MedicationsModule,
    SymptomsModule,
    AdminModule,
    FacilitiesModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
