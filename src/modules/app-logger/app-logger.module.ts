import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { LoggerModule } from 'nestjs-pino';

@Module({
  imports: [
    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProduction = config.get('app.env') === 'production';
        const configuredLevel = config.get<
          'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'
        >('log.level');
        const level = configuredLevel ?? (isProduction ? 'info' : 'debug');
        return {
          pinoHttp: {
            assignResponse: true,
            level,
            genReqId: (req) => req.headers['x-request-id'] || randomUUID(),

            serializers: {
              req(req) {
                return {
                  id: req.id,
                  method: req.method,
                  url: req.url,
                  params: req.params,
                  query: req.query,
                  body: req.raw.body,
                  remoteAddress: req.remoteAddress,
                  remotePort: req.remotePort,
                  userAgent: req.headers['user-agent'],
                  userId: req.user?.sub,
                };
              },

              res(res) {
                return {
                  statusCode: res.statusCode,
                };
              },

              err(err) {
                return {
                  type: err.name,
                  message: err.message,
                  stack: err.stack,
                };
              },
            },
            quietReqLogger: true,
            customProps: (req) => ({
              requestId: req.id,
            }),

            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'req.body.password',
              ],
              censor: '[REDACTED]',
            },

            ...(isProduction
              ? {}
              : {
                  transport: {
                    targets: [
                      {
                        target: 'pino-pretty',
                        level: 'debug',
                        options: {
                          colorize: true,
                          ignore: 'pid,hostname',
                        },
                      },
                      {
                        target: 'pino/file',
                        level: 'debug',
                        options: {
                          destination: './logs/app.log',
                          mkdir: true,
                        },
                      },
                      {
                        target: 'pino/file',
                        level: 'error',
                        options: {
                          destination: './logs/app-error.log',
                          mkdir: true,
                        },
                      },
                    ],
                  },
                }),
          },
        };
      },
    }),
  ],
})
export class AppLoggerModule {}
