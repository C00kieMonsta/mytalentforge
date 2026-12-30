import { Injectable } from "@nestjs/common";
import { z } from "zod";

const environment = z.object({
  NODE_ENV: z.string().optional(),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
  HOST: z.string().optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().nonnegative().default(0),
  DATABASE_URL: z.url(),
  APP_ORIGIN: z.url().default("http://localhost:3000"),
  FIREBASE_PROJECT_ID: z.string().min(1).optional(),
  FIREBASE_AUTH_EMULATOR_HOST: z.string().optional(),
  COGNITO_USER_POOL_ID: z.string().min(1).optional(),
  COGNITO_CLIENT_ID: z.string().min(1).optional(),
  ANALYSIS_MODE: z.enum(["local", "bedrock"]).default("local"),
  AWS_REGION: z.string().optional(),
  BEDROCK_MODEL_ID: z.string().optional(),
  BILLING_MODE: z.enum(["local", "stripe", "unavailable"]).default("local"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_PRICE_ID: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
});

@Injectable()
export class Config {
  private readonly env = environment.parse(process.env);
  readonly production = this.env.NODE_ENV === "production";
  readonly port = this.env.PORT;
  readonly host = this.env.HOST ?? (this.production ? "0.0.0.0" : "127.0.0.1");
  readonly appOrigin = new URL(this.env.APP_ORIGIN).origin;
  readonly trustProxyHops = this.env.TRUST_PROXY_HOPS;
  readonly databaseUrl = this.env.DATABASE_URL;
  readonly firebaseProjectId = this.env.FIREBASE_PROJECT_ID;
  readonly useAuthEmulator = Boolean(this.env.FIREBASE_AUTH_EMULATOR_HOST);
  readonly cognitoUserPoolId = this.env.COGNITO_USER_POOL_ID;
  readonly cognitoClientId = this.env.COGNITO_CLIENT_ID;
  readonly analysisMode = this.env.ANALYSIS_MODE;
  readonly awsRegion = this.env.AWS_REGION;
  readonly bedrockModel = this.env.BEDROCK_MODEL_ID;
  readonly billingMode = this.env.BILLING_MODE;
  readonly stripeKey = this.env.STRIPE_SECRET_KEY;
  readonly stripePrice = this.env.STRIPE_PRICE_ID;
  readonly stripeWebhookSecret = this.env.STRIPE_WEBHOOK_SECRET;

  constructor() {
    if (
      this.production &&
      (this.useAuthEmulator || this.analysisMode !== "bedrock" || this.billingMode === "local" ||
        !this.appOrigin.startsWith("https://"))
    ) {
      throw new Error("Production requires Bedrock, an HTTPS APP_ORIGIN and a non-local billing mode.");
    }
    if (this.cognitoUserPoolId ? !this.cognitoClientId : !this.firebaseProjectId) {
      throw new Error("Configure a Cognito user pool and client or a Firebase project.");
    }
    if (this.analysisMode === "bedrock" && (!this.awsRegion || !this.bedrockModel)) {
      throw new Error("Bedrock requires AWS_REGION and BEDROCK_MODEL_ID.");
    }
    if (this.billingMode === "stripe" && (!this.stripeKey || !this.stripePrice || !this.stripeWebhookSecret)) {
      throw new Error("Stripe requires a secret key, Price ID and webhook signing secret.");
    }
  }
}
