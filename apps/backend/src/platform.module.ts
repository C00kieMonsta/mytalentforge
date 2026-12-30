import { Controller, Get, Global, Module, ServiceUnavailableException } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ApiTags } from "@nestjs/swagger";
import { sql } from "drizzle-orm";
import { AuthGuard, Public } from "./auth/auth.js";
import { Config } from "./config.js";
import { Database } from "./database.js";

@ApiTags("Health")
@Controller("health")
class HealthController {
  constructor(private readonly database: Database) {}

  @Get()
  @Public()
  async check() {
    try {
      await this.database.db.execute(sql`select 1 from profiles limit 1`);
      return { status: "ok" };
    } catch {
      throw new ServiceUnavailableException("The TalentForge database is unavailable.");
    }
  }
}

@Global()
@Module({
  controllers: [HealthController],
  providers: [Config, Database, { provide: APP_GUARD, useClass: AuthGuard }],
  exports: [Config, Database],
})
export class PlatformModule {}
