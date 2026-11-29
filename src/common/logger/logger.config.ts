import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { IncomingMessage, ServerResponse } from 'http';
import { Params } from 'nestjs-pino';

const SECRET_FIELDS = [
  'password',
  'newPassword',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'refreshTokenHash',
  'passwordResetTokenHash',
];

const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  ...SECRET_FIELDS,
  ...SECRET_FIELDS.map((field) => `*.${field}`),
];

/** Query strings can hold search terms or tokens, so they are never logged. */
export const stripQuery = (url = '') => url.split('?')[0];

const requestLine = (req: any, res: ServerResponse) =>
  `${req.method} ${stripQuery(req.originalUrl || req.url)} ${res.statusCode}`;

export function loggerConfig(config: ConfigService): Params {
  const isProduction = config.get<string>('NODE_ENV') === 'production';

  return {
    pinoHttp: {
      level: config.get<string>('LOG_LEVEL') || 'info',
      transport: isProduction ? undefined : { target: 'pino-pretty', options: { singleLine: true } },
      genReqId: (req: IncomingMessage, res: ServerResponse) => {
        const incoming = req.headers['x-request-id'];
        // Accept only short, simple ids from the client
        const id = typeof incoming === 'string' && /^[\w.:-]{1,128}$/.test(incoming) ? incoming : randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
      serializers: {
        // Headers and bodies are deliberately left out
        req: (req: any) => ({ id: req.id, method: req.method, path: stripQuery(req.url) }),
        res: (res: any) => ({ statusCode: res.statusCode }),
      },
      redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        return res.statusCode >= 400 ? 'warn' : 'info';
      },
      customSuccessMessage: requestLine,
      customErrorMessage: requestLine,
      hooks: {
        // Keeps the error in calls like logger.error('message', err), which Pino would otherwise drop
        logMethod(args: any[], method: any) {
          const [first, ...rest] = args;
          const error = rest.find((arg) => arg instanceof Error);
          if (error && first && typeof first === 'object' && !first.err) {
            return method.apply(this, [{ ...first, err: error }, ...rest.filter((arg) => arg !== error)]);
          }
          return method.apply(this, args);
        },
      },
    },
  };
}
