import { confirmResetPassword, confirmSignIn, resetPassword } from "aws-amplify/auth";
import { sendPasswordResetEmail } from "firebase/auth";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Notice } from "../components/common";
import { AuthLayout, AuthSubmit, CodeField, PasswordField } from "./AuthLayout";
import { AuthMessage, authErrorCode, useAuthAction, useAuthRoute } from "./authFlow";
import { usesCognito } from "./cognito";
import { firebase, useAuth } from "./session";

export function RequestPasswordReset() {
  const route = useAuthRoute();
  const [email, setEmail] = useState(route.email);
  const navigate = useNavigate();
  const { run, message, error, pending } = useAuthAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = email.trim();
    void run("Sending…", "Couldn’t start a password reset. Check your email and try again.", async () => {
      if (usesCognito) {
        try {
          await resetPassword({ username: address });
        } catch (failure) {
          if (authErrorCode(failure) !== "UserNotFoundException") throw failure;
        }
        navigate("/reset-password/confirm", { state: { email: address, next: route.next } });
      } else if (firebase) {
        await sendPasswordResetEmail(firebase, address);
        return "If that email has an account, you’ll receive a reset link.";
      }
    });
  }

  return <AuthLayout title="Reset your password"
    description="Enter the email address you use for TalentForge.">
    {error ? <Notice error={error} /> : message && <Notice>{message}</Notice>}
    <form className="form-stack auth-form" onSubmit={submit}>
      <label>Email address<input name="email" type="email" autoComplete="username" placeholder="you@example.com"
        value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
      <AuthSubmit label={usesCognito ? "Send reset code" : "Send reset link"} pending={pending}
        disabled={!usesCognito && !firebase} />
    </form>
    <Link className="inline-link" to="/sign-in" state={{ email, next: route.next }}>Back to sign in</Link>
  </AuthLayout>;
}

export function SetPassword({ temporary = false }: { temporary?: boolean }) {
  const route = useAuthRoute();
  const navigate = useNavigate();
  const { session, refreshSession } = useAuth();
  const { run, error, pending } = useAuthAction();

  if (session?.verified) return <Navigate to={route.next} replace />;
  if (!usesCognito || !route.email) return <Navigate to="/reset-password" replace state={route} />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const password = String(values.get("password") ?? "");
    void run("Saving password…", "Couldn’t set your password. Check your details and try again.", async () => {
      if (temporary) {
        const result = await confirmSignIn({ challengeResponse: password });
        if (!result.isSignedIn || !await refreshSession()) throw new AuthMessage("Couldn’t finish signing in. Try signing in again.");
        navigate(route.next, { replace: true });
        return;
      }

      await confirmResetPassword({
        username: route.email,
        confirmationCode: String(values.get("code") ?? ""),
        newPassword: password,
      });
      navigate("/sign-in", { state: { ...route, message: "Password updated. Sign in with your new password." }, replace: true });
    });
  }

  return <AuthLayout title="Set a new password" description={temporary
    ? "Choose a password to finish signing in."
    : <>If an account exists for <strong>{route.email}</strong>, we sent a six-digit reset code.</>}>
    {error && <Notice error={error} />}
    <form className="form-stack auth-form" onSubmit={submit}>
      {!temporary && <CodeField />}
      <PasswordField create label="New password" />
      <AuthSubmit label={temporary ? "Save password and sign in" : "Save new password"} pending={pending} />
    </form>
    {temporary ? <Link className="inline-link" to="/sign-in" state={route}>Back to sign in</Link>
      : <Link className="inline-link" to="/reset-password" state={route}>Request another code</Link>}
  </AuthLayout>;
}
