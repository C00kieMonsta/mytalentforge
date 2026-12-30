import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { BillingModule } from "./billing/billing.module.js";
import { DealsModule } from "./deals/deals.module.js";
import { PlatformModule } from "./platform.module.js";
import { WorkspacesModule } from "./workspaces/workspaces.module.js";

@Module({
  imports: [
    PlatformModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    WorkspacesModule,
    DealsModule,
    BillingModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
