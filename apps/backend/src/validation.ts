import { BadRequestException } from "@nestjs/common";
import type { ZodType } from "zod";

export function parseInput<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue?.path.length ? `${issue.path.join(".")}: ` : "";
    throw new BadRequestException({ code: "INVALID_INPUT", message: field + (issue?.message ?? "Check your input.") });
  }
  return result.data;
}
