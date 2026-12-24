import 'reflect-metadata';
import { createReadStream, existsSync } from 'node:fs';
import { LATEST_APK_PATH } from '@app/shared';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { AppConfig } from './config/app-config.js';
import { ApiExceptionFilter } from './api-exception.filter.js';
import { APK_FILE, latestApkFile } from './health/latest-apk.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ trustProxy: true }),
  );
  const config = app.get(AppConfig);
  // Dernier APK publié, à une adresse publique fixe, sans connexion (ADR-0031) ;
  // lu à chaque demande : un APK déposé se télécharge sans redémarrer.
  app.getHttpAdapter().getInstance().get(LATEST_APK_PATH, async (_request, reply) => {
    const apk = await latestApkFile(config.apkDir);
    if (!apk) return reply.status(404).type('text/plain; charset=utf-8').send('Aucun APK publié.');
    return reply
      .type('application/vnd.android.package-archive')
      .header('content-length', apk.size)
      .header('content-disposition', `attachment; filename="${APK_FILE}"`)
      .header('cache-control', 'no-cache')
      .send(createReadStream(apk.path));
  });

  app.setGlobalPrefix('api');
  app.enableShutdownHooks();

  const webEnabled = !!config.webDistDir && existsSync(config.webDistDir);
  if (webEnabled && config.webDistDir) {
    app.useStaticAssets({ root: config.webDistDir, prefix: '/' });
  }
  app.useGlobalFilters(new ApiExceptionFilter(webEnabled));

  await app.listen(config.port, '0.0.0.0');
}

void bootstrap();
