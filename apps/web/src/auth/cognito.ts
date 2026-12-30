import { Amplify } from "aws-amplify";
import { cognitoUserPoolsTokenProvider } from "aws-amplify/auth/cognito";
import { sessionStorage } from "aws-amplify/utils";
import { UserManager } from "oidc-client-ts";

const userPoolId = import.meta.env.VITE_COGNITO_USER_POOL_ID;
const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID;
const issuer = import.meta.env.VITE_COGNITO_ISSUER;
const hostedDomain = import.meta.env.VITE_COGNITO_DOMAIN;
const browserBase = `${window.location.origin}${import.meta.env.BASE_URL}`;

export const usesCognito = Boolean(userPoolId && clientId);

if (userPoolId && clientId) {
  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId,
        userPoolClientId: clientId,
        loginWith: { email: true },
        signUpVerificationMethod: "code",
      },
    },
  });
  cognitoUserPoolsTokenProvider.setKeyValueStorage(sessionStorage);
}

// Existing hosted sessions and callbacks can finish on the same user pool client.
export const hostedCognito = issuer && clientId && hostedDomain ? new UserManager({
  authority: issuer,
  client_id: clientId,
  redirect_uri: `${browserBase}auth/callback`,
  response_type: "code",
  scope: "openid email profile",
  loadUserInfo: false,
  automaticSilentRenew: false,
  metadata: {
    issuer,
    authorization_endpoint: `${hostedDomain}/oauth2/authorize`,
    token_endpoint: `${hostedDomain}/oauth2/token`,
    jwks_uri: `${issuer}/.well-known/jwks.json`,
  },
}) : null;

export const hostedLogoutUrl = hostedDomain && clientId
  ? `${hostedDomain}/logout?${new URLSearchParams({ client_id: clientId, logout_uri: `${browserBase}sign-in` })}`
  : null;
