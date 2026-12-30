import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Patch, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { dealInputSchema, dealUpdateSchema, draftKindSchema } from "@talentforge/types";
import { CurrentCreator, type Creator } from "../auth/auth.js";
import { parseInput } from "../validation.js";
import { WorkspacesModule } from "../workspaces/workspaces.module.js";
import { DealsService } from "./deals.service.js";
import { OfferAnalysisService } from "./offer-analysis.service.js";

@ApiTags("Deals")
@ApiBearerAuth()
@Controller("deals")
class DealsController {
  constructor(private readonly deals: DealsService) {}

  @Post("analyze")
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  analyze(@CurrentCreator() creator: Creator, @Body() input: unknown) {
    return this.deals.analyze(creator, parseInput(dealInputSchema, input));
  }

  @Get(":id")
  deal(@CurrentCreator() creator: Creator, @Param("id", ParseUUIDPipe) id: string) {
    return this.deals.get(creator.uid, id);
  }

  @Patch(":id")
  update(
    @CurrentCreator() creator: Creator,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: unknown,
  ) {
    return this.deals.update(creator.uid, id, parseInput(dealUpdateSchema, input));
  }

  @Get(":id/drafts/:kind")
  draft(
    @CurrentCreator() creator: Creator,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("kind") kind: string,
  ) {
    return this.deals.draft(creator, id, parseInput(draftKindSchema, kind));
  }
}

@Module({
  imports: [WorkspacesModule],
  controllers: [DealsController],
  providers: [DealsService, OfferAnalysisService],
})
export class DealsModule {}
