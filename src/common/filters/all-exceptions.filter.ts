import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';
import { stripQuery } from '../logger/logger.config';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      message = this.readHttpMessage(exception);
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    const requestId = (request as Request & { id?: string }).id;
    const entry = {
      requestId,
      msg: `${request.method} ${stripQuery(request.url)} — ${status}: ${message}`,
    };
    if (status >= 500) {
      this.logger.error({ ...entry, stack: exception instanceof Error ? exception.stack : undefined });
    } else {
      this.logger.warn(entry);
    }

    response.status(status).json({
      statusCode: status,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }

  /** Prefers the response body, so validation errors list what is wrong. */
  private readHttpMessage(exception: HttpException): string {
    const body = exception.getResponse();
    if (typeof body === 'string') return body;
    const message = (body as { message?: unknown }).message;
    if (Array.isArray(message)) return message.join(', ');
    return typeof message === 'string' ? message : exception.message;
  }
}
