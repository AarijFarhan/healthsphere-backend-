import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, OnGatewayDisconnect, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Namespace, Socket } from 'socket.io';
import { CORS_ORIGINS } from '../common/cors';

@WebSocketGateway({ namespace: '/notifications', cors: { origin: CORS_ORIGINS, credentials: true } })
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server: Namespace;

  constructor(private jwtService: JwtService) {}

  handleConnection(client: Socket) {
    try {
      // The token is only checked when the socket connects
      const payload = this.jwtService.verify(client.handshake.auth?.token);
      if (!payload.sub || payload.type === 'refresh') throw new Error('Not an access token');
      client.data.userId = payload.sub;
      client.join(`user:${payload.sub}`);
      this.logger.log(`Socket ${client.id} connected for user ${payload.sub}`);
    } catch (err) {
      this.logger.warn(`Socket ${client.id} rejected: ${(err as Error).message}`);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    if (client.data.userId) {
      this.logger.log(`Socket ${client.id} disconnected for user ${client.data.userId}`);
    }
  }

  emitToUser(userId: string, event: string, payload: unknown) {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }
}
