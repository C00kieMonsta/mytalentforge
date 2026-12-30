import { Injectable, Logger, type OnApplicationShutdown } from "@nestjs/common";
import { openDatabase } from "@talentforge/db";
import { Config } from "./config.js";

@Injectable()
export class Database implements OnApplicationShutdown {
  private readonly connection: ReturnType<typeof openDatabase>;
  readonly db: ReturnType<typeof openDatabase>["db"];

  constructor(config: Config) {
    this.connection = openDatabase(config.databaseUrl);
    this.db = this.connection.db;
    const logger = new Logger(Database.name);
    this.connection.pool.on("error", () => logger.error("An idle PostgreSQL connection was lost."));
  }

  async onApplicationShutdown() {
    await this.connection.pool.end();
  }
}

export type Transaction = Parameters<Parameters<Database["db"]["transaction"]>[0]>[0];
