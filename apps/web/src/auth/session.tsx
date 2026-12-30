import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator, getAuth, onIdTokenChanged, signOut as firebaseSignOut, type User,
} from "firebase/auth";
import { UserManager, type User as OidcUser } from "oidc-client-ts";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const issuer = import.meta.env.VITE_COGNITO_ISSUER;
const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID;
const hostedDomain = import.meta.env.VITE_COGNITO_DOMAIN;
const browserBase = `${window.location.origin}${import.meta.env.BASE_URL}`;
export const cognito = issuer && clientId && hostedDomain ? new UserManager({
  authority: issuer,
  client_id: clientId,
  redirect_uri: `${browserBase}auth/callback`,
  response_type: "code",
  scope: "openid email profile",
  loadUserInfo: false,
  automaticSilentRenew: true,
  metadata: {
    issuer,
    authorization_endpoint: `${hostedDomain}/oauth2/authorize`,
    token_endpoint: `${hostedDomain}/oauth2/token`,
    jwks_uri: `${issuer}/.well-known/jwks.json`,
  },
}) : null;

const emulator = import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL;
const loopback = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
export const firebase = !cognito && projectId && apiKey && (!emulator || loopback)
  ? getAuth(initializeApp({ projectId, apiKey }))
  : null;
if (firebase && emulator) connectAuthEmulator(firebase, emulator, { disableWarnings: true });
export const usingEmulator = Boolean(firebase && emulator);

export type Session = {
  uid: string;
  email: string;
  verified: boolean;
  firebaseUser?: User;
  getToken: () => Promise<string>;
};

const AuthContext = createContext<Session | null | undefined>(undefined);

function fromFirebase(user: User | null): Session | null {
  return user && {
    uid: user.uid,
    email: user.email ?? "",
    verified: usingEmulator || user.emailVerified,
    firebaseUser: user,
    getToken: () => user.getIdToken(),
  };
}

function fromCognito(user: OidcUser | null): Session | null {
  return user && {
    uid: user.profile.sub,
    email: user.profile.email ?? "",
    verified: user.profile.email_verified === true,
    getToken: async () => {
      const current = await cognito?.getUser();
      const session = current?.expired ? await cognito?.signinSilent() : current;
      if (!session?.id_token) throw new Error("Your session expired. Sign in again.");
      return session.id_token;
    },
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>();

  useEffect(() => {
    if (firebase) return onIdTokenChanged(firebase, (user) => setSession(fromFirebase(user)));
    if (!cognito) {
      setSession(null);
      return;
    }
    const manager = cognito;
    let active = true;
    const loaded = manager.events.addUserLoaded((user) => setSession(fromCognito(user)));
    const unloaded = manager.events.addUserUnloaded(() => setSession(null));
    void manager.getUser().then(async (user) => {
      const current = user?.expired ? await manager.signinSilent() : user;
      if (active) setSession(fromCognito(current));
    }).catch(() => {
      if (active) setSession(null);
    });
    return () => { active = false; loaded(); unloaded(); };
  }, []);

  return <AuthContext.Provider value={session}>{children}</AuthContext.Provider>;
}

export function useSession() {
  return useContext(AuthContext);
}

export async function signOut() {
  if (firebase) await firebaseSignOut(firebase);
  if (cognito) {
    await cognito.removeUser();
    const params = new URLSearchParams({ client_id: clientId, logout_uri: `${browserBase}sign-in` });
    window.location.assign(`${hostedDomain}/logout?${params}`);
  }
}
