import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationPipe, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import helmet from 'helmet';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { Request } from 'express';
import { SecretsService } from './modules/config/secrets.service';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set('trust proxy', 1);
  const secretsService = app.get(SecretsService);
  const jwtService = app.get(JwtService, { strict: false });
  const config = secretsService.getAllConfig();

  const extractVerifiedUserSub = (authHeader?: string): string | null => {
    if (!authHeader?.startsWith('Bearer ')) {
      return null;
    }
    try {
      const payload = jwtService.verify<{ sub?: unknown }>(
        authHeader.slice(7).trim(),
        { secret: config.security.jwtSecret },
      );
      return typeof payload.sub === 'string' && payload.sub.length > 0
        ? payload.sub
        : null;
    } catch {
      return null;
    }
  };

  app.setGlobalPrefix('api');

  app.use(helmet());

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 1000,
      standardHeaders: true,
      legacyHeaders: false,
      keyGenerator: (req: Request) => {
        const ipKey = ipKeyGenerator(req.ip || 'unknown');
        const userSub = extractVerifiedUserSub(req.headers.authorization);
        return userSub ? `user:${userSub}|ip:${ipKey}` : `ip:${ipKey}`;
      },
    }),
  );

  const corsOrigins = config.server.corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    exposedHeaders: ['Content-Disposition'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Macrothele Security API')
    .setDescription(
      'API RESTful para escaneo de vulnerabilidades y hardening de red (Macrothele)',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  if (process.env.NODE_ENV !== 'production') {
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  app.enableShutdownHooks();

  const port = Number(config.server.port) || 3000;
  await app.listen(port, '0.0.0.0');
  logger.log(`Application running at http://localhost:${port}/api`);
}

bootstrap().catch((err) => {
  new Logger('Bootstrap').error('Error during application bootstrap:', err);
});
