import { Controller, Headers, HttpCode, Module, Post, Req, type RawBodyRequest } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import type { Request } from "express";
import { CurrentCreator, Public, type Creator } from "../auth/auth.js";
import { WorkspacesModule } from "../workspaces/workspaces.module.js";
import { BillingService } from "./billing.service.js";

@ApiTags("Billing")
@Controller("billing")
class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Post("checkout")
  @ApiBearerAuth()
  checkout(@CurrentCreator() creator: Creator) {
    return this.billing.checkout(creator);
  }

  @Post("portal")
  @ApiBearerAuth()
  portal(@CurrentCreator() creator: Creator) {
    return this.billing.portal(creator);
  }

  @Post("refresh")
  @ApiBearerAuth()
  refresh(@CurrentCreator() creator: Creator) {
    return this.billing.refresh(creator);
  }

  @Post("local")
  @ApiBearerAuth()
  activateLocal(@CurrentCreator() creator: Creator) {
    return this.billing.activateLocal(creator);
  }

  @Post("webhook")
  @HttpCode(200)
  @Public()
  @SkipThrottle()
  webhook(@Req() req: RawBodyRequest<Request>, @Headers("stripe-signature") signature?: string) {
    return this.billing.webhook(req.rawBody, signature);
  }
}

@Module({
  imports: [WorkspacesModule],
  controllers: [BillingController],
  providers: [BillingService],
})
export class BillingModule {}
