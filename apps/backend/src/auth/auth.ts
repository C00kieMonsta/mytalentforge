import {
  createParamDecorator,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { CognitoJwtVerifier } from "aws-jwt-verify";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import type { Request } from "express";
import { Config } from "../config.js";

export type Creator = { uid: string; email: string; name: string };
type CreatorRequest = Request & { creator: Creator };
type Identity = { uid: string; email?: string; verified?: boolean; name: unknown };

export const Public = () => SetMetadata("public", true);
export const CurrentCreator = createParamDecorator((_: unknown, context: ExecutionContext) => {
  return context.switchToHttp().getRequest<CreatorRequest>().creator;
});

@Injectable()
export class AuthGuard implements CanActivate {
  private readonly verifyIdentity: (token: string) => Promise<Identity>;
  constructor(private readonly reflector: Reflector, private readonly config: Config) {
    if (config.cognitoUserPoolId && config.cognitoClientId) {
      const verifier = CognitoJwtVerifier.create({
        userPoolId: config.cognitoUserPoolId,
        clientId: config.cognitoClientId,
        tokenUse: "id",
      });
      this.verifyIdentity = async (token) => {
        const identity = await verifier.verify(token);
        return {
          uid: identity.sub,
          email: typeof identity.email === "string" ? identity.email : undefined,
          verified: identity.email_verified === true,
          name: identity.name,
        };
      };
    } else {
      const auth = getAuth(initializeApp({ projectId: config.firebaseProjectId }));
      this.verifyIdentity = async (token) => {
        const identity = await auth.verifyIdToken(token);
        return { uid: identity.uid, email: identity.email, verified: identity.email_verified, name: identity.name };
      };
    }
  }

  async canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>("public", [
      context.getHandler(), context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<CreatorRequest>();
    const token = request.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new UnauthorizedException("Sign in to continue.");

    const identity = await this.verifyIdentity(token).catch(() => {
      throw new UnauthorizedException("Your session expired. Sign in again.");
    });
    if (!identity.email) throw new ForbiddenException("An email address is required.");
    if (!this.config.useAuthEmulator && !identity.verified) {
      throw new ForbiddenException({ code: "EMAIL_UNVERIFIED", message: "Verify your email address to continue." });
    }

    request.creator = {
      uid: identity.uid,
      email: identity.email,
      name: (typeof identity.name === "string" ? identity.name.trim().slice(0, 80) : "") || "Creator",
    };
    return true;
  }
}
