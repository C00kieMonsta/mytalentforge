import { autoSignIn, confirmSignUp, resendSignUpCode } from "aws-amplify/auth";
import type { FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Notice } from "../components/common";
import { AuthLayout, AuthSubmit, CodeField } from "./AuthLayout";
import { useAuthAction, useAuthRoute } from "./authFlow";
import { usesCognito } from "./cognito";
import { useAuth } from "./session";

export function EmailCodePage() {
  const { session, refreshSession } = useAuth();
  const route = useAuthRoute();
  const navigate = useNavigate();
  const { run, error, message, pending } = useAuthAction();

  if (session?.verified) return <Navigate to={route.next} replace />;
  if (!usesCognito || !route.email) return <Navigate to="/sign-in" replace state={route} />;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "");
    void run("Verifying…", "Couldn’t verify your email. Check the code and try again.", async () => {
      const result = await confirmSignUp({ username: route.email, confirmationCode: code });
      if (result.nextStep.signUpStep === "COMPLETE_AUTO_SIGN_IN") {
        const signedIn = await autoSignIn().catch(() => null);
        if (signedIn?.isSignedIn && await refreshSession()) {
          navigate(route.next, { replace: true });
          return;
        }
      }
      navigate("/sign-in", { state: { ...route, message: "Email verified. Sign in to open your workspace." }, replace: true });
    });
  }

  return <AuthLayout title="Verify your email"
    description={<>Enter the six-digit code sent to <strong>{route.email}</strong>.</>}>
    {error ? <Notice error={error} /> : message && <Notice>{message}</Notice>}
    <form className="form-stack auth-form" onSubmit={submit}>
      <CodeField />
      <AuthSubmit label="Verify email" pending={pending} />
    </form>
    <p className="auth-links">Need another code? <button type="button" className="auth-text-button"
      disabled={Boolean(pending)} onClick={() => void run("Sending code…", "Couldn’t send a new code. Try again.", async () => {
        await resendSignUpCode({ username: route.email });
        return "We sent a new code.";
      })}>Resend code</button></p>
    <Link className="inline-link" to="/sign-in" state={route}>Back to sign in</Link>
  </AuthLayout>;
}
