import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail,
  signInWithEmailAndPassword, updateProfile,
} from "firebase/auth";
import { ArrowRight, BadgeDollarSign, Mail, Sparkles } from "lucide-react";
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Brand } from "@talentforge/ui";
import { homeUrl } from "../config";
import { Busy, Notice } from "../components/common";
import { cognito, firebase, signOut, useSession, usingEmulator } from "./session";

type Mode = "sign-in" | "sign-up" | "reset";
const labels = {
  "sign-in": { title: "Welcome back", button: "Sign in", description: "Sign in to your TalentForge workspace." },
  "sign-up": { title: "Get your first deal analyzed", button: "Create account", description: "Create your workspace and analyze one offer for free." },
  reset: { title: "Reset your password", button: "Send reset link", description: "Enter the email address you use for TalentForge." },
};

function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="auth-page">
    <header className="auth-header"><Brand href={homeUrl} /><Link className="button secondary" to="/demo">Explore the demo <ArrowRight size={15} /></Link></header>
    <main className="auth-main">
      <div className="auth-card">{children}</div>
      <div className="auth-aside">
        <span className="auth-aside-icon"><BadgeDollarSign size={28} /></span>
        <h2>Go into your next brand deal with a number in mind.</h2>
        <p>Get a rate estimate based on your audience, your floor, and what the brand is asking for.</p>
      </div>
    </main>
  </div>;
}

export function AuthPage({ mode }: { mode: Mode }) {
  const session = useSession();
  const location = useLocation();
  const next = typeof location.state?.next === "string" && /^\/(?!\/)/.test(location.state.next) ? location.state.next : "/";
  const navigate = useNavigate();
  const [error, setError] = useState<Error>();
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const info = labels[mode];
  if (session && !pending && !error) return <Navigate to={next} replace />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const values = new FormData(event.currentTarget);
    const email = String(values.get("email") ?? "").trim();
    const password = String(values.get("password") ?? "");
    try {
      if (cognito) {
        await cognito.signinRedirect({ state: next, extraQueryParams: mode === "sign-up" ? { screen_hint: "signup" } : {} });
        return;
      }
      if (!firebase) throw new Error("Sign-in is unavailable. Try the sample workspace.");
      if (mode === "reset") {
        await sendPasswordResetEmail(firebase, email);
        setSent(true);
        return;
      }
      if (mode === "sign-up") {
        const name = `${String(values.get("first") ?? "").trim()} ${String(values.get("last") ?? "").trim()}`.trim();
        if (!name) throw new Error("Enter your name.");
        const { user } = await createUserWithEmailAndPassword(firebase, email, password);
        await updateProfile(user, { displayName: name });
        await user.getIdToken(true);
        if (!usingEmulator) await sendEmailVerification(user);
      } else {
        await signInWithEmailAndPassword(firebase, email, password);
      }
      navigate(next, { replace: true });
    } catch (failure) {
      const code = typeof failure === "object" && failure !== null && "code" in failure ? failure.code : null;
      const message = code === "auth/email-already-in-use" ? "This email already has an account. Sign in instead."
        : code === "auth/too-many-requests" ? "There have been too many attempts. Try again shortly."
        : mode === "sign-in" ? "Could not sign in. Check your email and password."
        : "Could not complete the request. Check your details and try again.";
      setError(new Error(message));
    } finally {
      setPending(false);
    }
  }

  return <AuthLayout>
    <span className="auth-icon"><Sparkles size={23} /></span>
    <h1>{info.title}</h1><p>{info.description}</p>
    {error && <Notice error={error} />}
    {sent ? <Notice>If that email has an account, you’ll receive a reset link.</Notice> :
      <form className="form-stack" onSubmit={(event) => void submit(event)}>
        {!cognito && <>
          {mode === "sign-up" && <div className="field-pair">
            <label>First name<input name="first" autoComplete="given-name" maxLength={39} required /></label>
            <label>Last name<input name="last" autoComplete="family-name" maxLength={40} required /></label>
          </div>}
          <label>Email<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
          {mode !== "reset" && <label>Password
            <input name="password" type="password" autoComplete={mode === "sign-up" ? "new-password" : "current-password"} minLength={mode === "sign-up" ? 8 : undefined} required />
          </label>}
        </>}
        {mode === "sign-in" && !cognito && <Link className="inline-link align-end" to="/reset-password">Forgot password?</Link>}
        <button className="button large" disabled={pending || (!firebase && !cognito)}>{pending ? "Please wait…" : info.button}<ArrowRight size={17} /></button>
      </form>}
    {!cognito && !firebase && <Notice>Sign-in is unavailable in this build. You can still explore the demo.</Notice>}
    <div className="auth-links">
      {mode === "sign-in" ? <>New to TalentForge? <Link to="/sign-up" state={{ next }}>Create an account</Link></> : <Link to="/sign-in" state={{ next }}>Back to sign in</Link>}
    </div>
  </AuthLayout>;
}

export function AuthCallback() {
  const navigate = useNavigate();
  const started = useRef(false);
  const [error, setError] = useState<Error>();
  useEffect(() => {
    if (!cognito || started.current) return;
    started.current = true;
    void cognito.signinRedirectCallback().then((user) => {
      const next = typeof user.state === "string" && /^\/(?!\/)/.test(user.state) ? user.state : "/";
      navigate(next, { replace: true });
    }).catch(() => setError(new Error("Could not complete sign-in. Start a new sign-in from TalentForge.")));
  }, [navigate]);
  return <AuthLayout>{error || !cognito ? <><Notice error={error ?? new Error("Sign-in is unavailable.")} /><Link className="button" to="/sign-in">Back to sign in</Link></> : <Busy label="Signing you in…" />}</AuthLayout>;
}

function VerifyEmail() {
  const session = useSession();
  const [error, setError] = useState<Error>();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function verify(action: "resend" | "check" | "out") {
    setPending(true);
    setError(undefined);
    setMessage("");
    try {
      if (action === "out") await signOut();
      if (action === "resend" && session?.firebaseUser) {
        await sendEmailVerification(session.firebaseUser);
        setMessage("A new verification email has been sent.");
      }
      if (action === "check" && session?.firebaseUser) {
        await session.firebaseUser.reload();
        await session.firebaseUser.getIdToken(true);
        if (!session.firebaseUser.emailVerified) throw new Error("Email is still unverified. Open the link in your inbox first.");
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure : new Error("Could not verify the email. Try again."));
    } finally {
      setPending(false);
    }
  }

  return <AuthLayout>
    <span className="auth-icon"><Mail size={24} /></span><h1>Verify your email</h1>
    <p>Open the verification link for {session?.email} to access your workspace.</p>
    {error && <Notice error={error} />}{message && <Notice>{message}</Notice>}
    <div className="form-stack">
      {session?.firebaseUser && <>
        <button className="button" disabled={pending} onClick={() => void verify("check")}>I’ve verified my email</button>
        <button className="button secondary" disabled={pending} onClick={() => void verify("resend")}>Send another email</button>
      </>}
      <button className="button ghost" disabled={pending} onClick={() => void verify("out")}>Sign out</button>
    </div>
  </AuthLayout>;
}

export function AuthGate() {
  const session = useSession();
  const location = useLocation();
  if (session === undefined) return <Busy />;
  if (!session) return <Navigate to="/sign-in" state={{ next: location.pathname + location.search }} replace />;
  if (!session.verified) return <VerifyEmail />;
  return <Outlet />;
}
