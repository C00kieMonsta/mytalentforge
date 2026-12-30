import { Body, Controller, Get, Module, Param, ParseUUIDPipe, Patch, Put } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { brandNotesSchema, profileInputSchema } from "@talentforge/types";
import { CurrentCreator, type Creator } from "../auth/auth.js";
import { parseInput } from "../validation.js";
import { WorkspacesService } from "./workspaces.service.js";

@ApiTags("Workspace")
@ApiBearerAuth()
@Controller()
class WorkspacesController {
  constructor(private readonly workspaces: WorkspacesService) {}

  @Get("workspace")
  workspace(@CurrentCreator() creator: Creator) {
    return this.workspaces.get(creator);
  }

  @Put("profile")
  profile(@CurrentCreator() creator: Creator, @Body() input: unknown) {
    return this.workspaces.saveProfile(creator, parseInput(profileInputSchema, input));
  }

  @Patch("brands/:id/notes")
  notes(
    @CurrentCreator() creator: Creator,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() input: unknown,
  ) {
    return this.workspaces.saveNotes(creator.uid, id, parseInput(brandNotesSchema, input).notes);
  }
}

@Module({
  providers: [WorkspacesService],
  controllers: [WorkspacesController],
  exports: [WorkspacesService],
})
export class WorkspacesModule {}
