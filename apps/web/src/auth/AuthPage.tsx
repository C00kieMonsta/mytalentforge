import { signIn, signUp } from "aws-amplify/auth";
import {
  createUserWithEmailAndPassword, sendEmailVerification,
  signInWithEmailAndPassword, updateProfile,
} from "firebase/auth";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Busy, Notice } from "../components/common";
import { AuthLayout, AuthSubmit, PasswordField } from "./AuthLayout";
import { AuthMessage, useAuthAction, useAuthRoute, workspacePath } from "./authFlow";
import { hostedCognito, usesCognito } from "./cognito";
import { firebase, useAuth, usingEmulator } from "./session";

const authAvailable = usesCognito || Boolean(firebase);

export function AuthPage({ mode }: { mode: "sign-in" | "sign-up" }) {
  const signup = mode === "sign-up";
  const { session, refreshSession } = useAuth();
  const route = useAuthRoute();
  const navigate = useNavigate();
  const [email, setEmail] = useState(route.email);
  const { run, pending, error } = useAuthAction();

  if (session && !pending && !error) return <Navigate to={route.next} replace />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const address = email.trim();
    const password = String(values.get("password") ?? "");
    const name = String(values.get("name") ?? "").trim();
    const state = { email: address, next: route.next };
    void run(signup ? "Creating account…" : "Signing in…",
      signup ? "Couldn’t create your account. Check your details and try again." : "Couldn’t sign in. Check your details and try again.",
      async () => {
        if (signup && !name) throw new AuthMessage("Enter your name.");

        if (usesCognito) {
          if (signup) {
            const result = await signUp({
              username: address,
              password,
              options: { userAttributes: { email: address, name }, autoSignIn: true },
            });
            if (result.nextStep.signUpStep === "CONFIRM_SIGN_UP") {
              navigate("/verify-email", { state, replace: true });
              return;
            }
            navigate("/sign-in", { state: { ...state, message: "Account created. Sign in to open your workspace." }, replace: true });
            return;
          }

          const { nextStep } = await signIn({ username: address, password });
          switch (nextStep.signInStep) {
            case "CONFIRM_SIGN_UP":
              navigate("/verify-email", { state, replace: true });
              return;
            case "RESET_PASSWORD":
              navigate("/reset-password", { state, replace: true });
              return;
            case "CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED":
              navigate("/sign-in/new-password", { state, replace: true });
              return;
            case "DONE":
              break;
            default:
              throw new AuthMessage("This account needs an additional sign-in step. Contact support for help.");
          }
        } else if (firebase) {
          if (signup) {
            const { user } = await createUserWithEmailAndPassword(firebase, address, password);
            await updateProfile(user, { displayName: name });
            await user.getIdToken(true);
            if (!usingEmulator) await sendEmailVerification(user);
          } else {
            await signInWithEmailAndPassword(firebase, address, password);
          }
        }

        if (!await refreshSession()) throw new AuthMessage("Couldn’t open your session. Sign in again.");
        navigate(route.next, { replace: true });
      },
    );
  }

  return <AuthLayout title={signup ? "Create your account" : "Welcome back"}
    description={signup ? "Analyze your first brand offer for free." : "Sign in to your TalentForge workspace."}>
    {error ? <Notice error={error} /> : route.message && <Notice>{route.message}</Notice>}
    {!authAvailable && <Notice error={new Error("Sign-in is unavailable. Try again later.")} />}
    <form className="form-stack auth-form" onSubmit={submit}>
      {signup && <label>Full name<input name="name" autoComplete="name" maxLength={80} required /></label>}
      <label>Email address<input name="email" type="email" autoComplete={signup ? "email" : "username"}
        placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
      <PasswordField create={signup} />
      {!signup && <Link className="inline-link align-end" to="/reset-password" state={{ email, next: route.next }}>Forgot password?</Link>}
      <AuthSubmit label={signup ? "Create account" : "Sign in"} pending={pending} disabled={!authAvailable} />
    </form>
    {signup && <p className="auth-plan-note">No credit card needed.</p>}
    <p className="auth-links">
      {signup ? <>Already have an account? <Link to="/sign-in" state={{ email, next: route.next }}>Sign in</Link></>
        : <>New to TalentForge? <Link to="/sign-up" state={{ email, next: route.next }}>Create an account</Link></>}
    </p>
  </AuthLayout>;
}

export function AuthCallback() {
  const navigate = useNavigate();
  const { refreshSession } = useAuth();
  const started = useRef(false);
  const [error, setError] = useState<Error>();
  useEffect(() => {
    if (!hostedCognito || started.current) return;
    started.current = true;
    void hostedCognito.signinRedirectCallback().then(async (user) => {
      await refreshSession();
      navigate(workspacePath(user.state), { replace: true });
    }).catch(() => setError(new Error("Couldn’t finish signing in. Start a new sign-in from TalentForge.")));
  }, [navigate, refreshSession]);
  return <AuthLayout title="Signing you in">
    {error || !hostedCognito ? <><Notice error={error ?? new Error("Sign-in is unavailable.")} />
      <Link className="button" to="/sign-in">Back to sign in</Link></> : <Busy label="Opening your workspace…" />}
  </AuthLayout>;
}

function VerifyEmail() {
  const { session, refreshSession, signOut } = useAuth();
  const { run, error, message, pending } = useAuthAction();
  const user = session?.firebaseUser;

  return <AuthLayout title="Verify your email" description={user
    ? <>Open the verification link for <strong>{user.email}</strong> to access your workspace.</>
    : "Sign in again to verify your email address."}>
    {error ? <Notice error={error} /> : message && <Notice>{message}</Notice>}
    <div className="form-stack auth-form">
      {user && <>
        <button type="button" className="button large" disabled={Boolean(pending)} onClick={() => void run(
          "Checking…", "Couldn’t check your verification. Try again.", async () => {
            await user.reload();
            await user.getIdToken(true);
            if (!user.emailVerified) throw new AuthMessage("Open the verification link in your inbox first.");
            await refreshSession();
          },
        )}>I’ve verified my email</button>
        <button type="button" className="button secondary" disabled={Boolean(pending)} onClick={() => void run(
          "Sending…", "Couldn’t send the email. Try again.", async () => {
            await sendEmailVerification(user);
            return "A new verification email has been sent.";
          },
        )}>Send another email</button>
      </>}
      <button type="button" className="button ghost" disabled={Boolean(pending)} onClick={() => void run(
        "Signing out…", "Couldn’t sign out. Try again.", signOut,
      )}>Sign out</button>
    </div>
  </AuthLayout>;
}

export function AuthGate() {
  const { session } = useAuth();
  const location = useLocation();
  if (session === undefined) return <Busy />;
  if (!session) return <Navigate to="/sign-in" state={{ next: location.pathname + location.search }} replace />;
  if (!session.verified) return <VerifyEmail />;
  return <Outlet />;
}
