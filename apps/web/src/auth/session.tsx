import { fetchAuthSession, signOut as cognitoSignOut } from "aws-amplify/auth";
import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator, getAuth, onIdTokenChanged, signOut as firebaseSignOut, type User,
} from "firebase/auth";
import type { User as OidcUser } from "oidc-client-ts";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { hostedCognito, hostedLogoutUrl, usesCognito } from "./cognito";

const emulator = import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_URL;
const loopback = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;

export const firebase = !usesCognito && projectId && apiKey && (!emulator || loopback)
  ? getAuth(initializeApp({ projectId, apiKey }))
  : null;
if (firebase && emulator) connectAuthEmulator(firebase, emulator, { disableWarnings: true });
export const usingEmulator = Boolean(firebase && emulator);

export type Session = {
  source: "cognito" | "firebase" | "hosted";
  uid: string;
  email: string;
  verified: boolean;
  firebaseUser?: User;
  getToken: () => Promise<string>;
};

type AuthContextValue = {
  session: Session | null | undefined;
  refreshSession: () => Promise<Session | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function fromFirebase(user: User | null): Session | null {
  return user && {
    source: "firebase",
    uid: user.uid,
    email: user.email ?? "",
    verified: usingEmulator || user.emailVerified,
    firebaseUser: user,
    getToken: () => user.getIdToken(),
  };
}

async function currentHostedUser() {
  const user = await hostedCognito?.getUser();
  if (!user?.expired) return user;
  return user.refresh_token ? hostedCognito?.signinSilent() : null;
}

function fromHosted(user: OidcUser): Session {
  return {
    source: "hosted",
    uid: user.profile.sub,
    email: user.profile.email ?? "",
    verified: user.profile.email_verified === true,
    getToken: async () => {
      const current = await currentHostedUser();
      if (!current?.id_token) throw new Error("Your session expired. Sign in again.");
      return current.id_token;
    },
  };
}

async function readSession(): Promise<Session | null> {
  if (firebase) return fromFirebase(firebase.currentUser);
  if (usesCognito) {
    const { tokens } = await fetchAuthSession();
    const claims = tokens?.idToken?.payload;
    if (typeof claims?.sub === "string" && typeof claims.email === "string") {
      return {
        source: "cognito",
        uid: claims.sub,
        email: claims.email,
        verified: claims.email_verified === true,
        getToken: async () => {
          const { tokens: current } = await fetchAuthSession();
          if (!current?.idToken) throw new Error("Your session expired. Sign in again.");
          return current.idToken.toString();
        },
      };
    }
  }

  const hosted = await currentHostedUser();
  return hosted ? fromHosted(hosted) : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>();

  const refreshSession = useCallback(async () => {
    const next = await readSession();
    setSession(next);
    return next;
  }, []);

  useEffect(() => {
    if (firebase) return onIdTokenChanged(firebase, (user) => setSession(fromFirebase(user)));
    let active = true;
    void readSession().then(
      (initial) => { if (active) setSession((current) => current === undefined ? initial : current); },
      () => { if (active) setSession((current) => current === undefined ? null : current); },
    );
    return () => { active = false; };
  }, []);

  async function signOut() {
    if (firebase) {
      await firebaseSignOut(firebase);
    } else {
      if (usesCognito) await cognitoSignOut();
      await hostedCognito?.removeUser();
      if (session?.source === "hosted" && hostedLogoutUrl) window.location.assign(hostedLogoutUrl);
    }
    setSession(null);
  }

  return <AuthContext.Provider value={{ session, refreshSession, signOut }}>
    {children}
  </AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("AuthProvider is required.");
  return auth;
}
