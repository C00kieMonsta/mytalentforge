# TalentForge

TalentForge helps creators assess sponsorship offers and track negotiations. Paste a brand email or DM, compare the offer with an estimate, review the terms, and copy a counteroffer draft.

## Apps

| App | Production | Local |
| --- | --- | --- |
| Landing, React + Vite | `https://mytalentforge.ai/` | `http://localhost:3002/` |
| Creator workspace, React + Vite | `https://app.mytalentforge.ai/` | `http://localhost:3000/` |
| NestJS REST API | `https://api.mytalentforge.ai/` | `http://127.0.0.1:3017/` |

The pnpm workspace follows the reference architecture. Shared Zod contracts live in `packages/types`, the rate and draft logic in `packages/domain`, and the PostgreSQL schema and migrations in `packages/db`. Only the API connects to PostgreSQL. `packages/ui` shares the two frontends’ visual styles.

## Local development

Use Node.js 22, pnpm 10, and Docker Compose.

```sh
pnpm install --frozen-lockfile
cp .env.example .env
pnpm db:up
pnpm db:migrate
pnpm dev
```

Open the landing page or workspace. To test the full flow, create a local account, save your creator profile, and paste a brand offer in the Negotiation Desk. In **Billing**, select **Activate local test plan** to enable both drafts. Local development uses the Firebase Auth emulator and a rule-based offer extractor. API health and Swagger are available at `/health` and `/api-docs`.

```sh
pnpm type-check
pnpm test
pnpm build
```

Run `pnpm db:up` before restarting the development servers when Postgres is stopped. Generate a migration with `pnpm --filter @talentforge/db generate --name <description>` after editing the database schema.

## AWS deployment

[The AWS template](infrastructure/aws.yml) uses one Ohio EC2 t4g.micro with 12 GB of encrypted storage, an Elastic IP, Caddy, and PostgreSQL. Cognito Lite powers the workspace’s sign-up, sign-in, email verification, and password reset forms. Bedrock extracts offers with Nova Micro. Daily database backups expire after 14 days in a private S3 bucket. The estimated fixed infrastructure cost is about USD $11/month before tax and usage charges.

Deploy the template with the intended public subnet and VPC. The production stack is `TalentForge` in `us-east-2` under the `talentforge` profile. The release script reads the stack outputs, builds the three apps, uploads a private release artifact, and runs migrations and service checks through Systems Manager.

```sh
AWS_PROFILE=talentforge AWS_REGION=us-east-2 bash infrastructure/deploy-aws.sh
```

Point the GoDaddy A records for `@`, `app`, and `api` to the stack’s `PublicIp` output. The existing `www` CNAME can point to the apex. Caddy issues TLS certificates after DNS resolves to the instance. Verify the landing page, `https://app.mytalentforge.ai/`, and `https://api.mytalentforge.ai/health`.

### Automatic releases

[Deploy TalentForge](.github/workflows/deploy.yml) runs on pushes to `main` and supports manual runs from the Actions tab. It compares each app’s inputs with the manifest from the last successful release. Changes to `apps/web`, `apps/backend`, and `apps/landing` affect their own apps. Changes to a shared package affect its consumers. The pnpm lockfile and shared deployment files can affect all three. Docs-only pushes skip deployment once the baseline is set.

The [GitHub IAM template](infrastructure/github-actions.yml) restricts OIDC authentication to this repository’s `main` branch. Set the repository variable `TALENTFORGE_DEPLOY_ROLE_ARN` to its `DeployRoleArn` output. The role can upload app artifacts and request installation on the TalentForge instance. AWS infrastructure updates use the separate CloudFormation deployment.

Run `bash infrastructure/deploy-aws.sh --plan` to list affected apps or `bash infrastructure/deploy-aws.sh --changed` to deploy them locally. Frontend-only releases reuse the live backend. The instance records each app’s fingerprint after its health checks pass.

## Stripe

The server enforces one free analysis and gates both counteroffer drafts on an active Lite subscription. For live billing, configure a recurring USD $29/month Stripe Price and enable the Stripe customer portal.

Set up the webhook at `https://api.mytalentforge.ai/billing/webhook` with `checkout.session.completed` and `customer.subscription.created`, `customer.subscription.updated`, and `customer.subscription.deleted`. Use a root-owned, mode-600 `/etc/talentforge/stripe.env` on EC2 for these settings, then restart `talentforge-api`.

```dotenv
BILLING_MODE=stripe
STRIPE_SECRET_KEY=
STRIPE_PRICE_ID=
STRIPE_WEBHOOK_SECRET=
```

Without the Stripe configuration, the workspace offers one free analysis per account. Paid analyses and reply drafts become available after Stripe activation.
