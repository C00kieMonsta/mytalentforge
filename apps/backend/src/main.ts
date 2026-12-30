import "reflect-metadata";
import { existsSync } from "node:fs";
import { Catch, HttpException, Logger, type ArgumentsHost, type ExceptionFilter } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import type { Request, Response, NextFunction } from "express";
import helmet from "helmet";
import { AppModule } from "./app.module.js";
import { Config } from "./config.js";

@Catch()
class ApiErrors implements ExceptionFilter {
  private readonly logger = new Logger(ApiErrors.name);

  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (error instanceof HttpException) {
      const body = error.getResponse();
      response.status(error.getStatus()).json(typeof body === "string" ? { message: body } : body);
      return;
    }
    this.logger.error(`Unexpected API error (${error instanceof Error ? error.name : "unknown"}).`);
    response.status(500).json({ message: "TalentForge could not complete the request. Try again." });
  }
}

async function start() {
  const localFile = new URL("../../../.env", import.meta.url);
  if (process.env.NODE_ENV !== "production" && existsSync(localFile)) process.loadEnvFile(localFile.pathname);
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  const config = app.get(Config);
  if (config.trustProxyHops) app.set("trust proxy", config.trustProxyHops);
  app.use(helmet({ contentSecurityPolicy: config.production }));
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.set("Cache-Control", "no-store");
    next();
  });
  const origins = [config.appOrigin];
  if (config.useAuthEmulator) origins.push("http://127.0.0.1:3000", "http://localhost:3000");
  app.enableCors({ origin: origins, methods: ["GET", "POST", "PUT", "PATCH"], allowedHeaders: ["Content-Type", "Authorization"] });
  app.useGlobalFilters(new ApiErrors());
  app.enableShutdownHooks();
  if (!config.production) {
    const metadata = new DocumentBuilder().setTitle("TalentForge API").setVersion("0.1").addBearerAuth().build();
    SwaggerModule.setup("api-docs", app, () => SwaggerModule.createDocument(app, metadata));
  }
  await app.listen(config.port, config.host);
}

await start();
