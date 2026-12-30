import { useRef, useState } from "react";
import { useLocation } from "react-router-dom";

export function workspacePath(value: unknown) {
  return typeof value === "string" && /^\/(?![/\\])/.test(value) ? value : "/";
}

export function useAuthRoute() {
  const { state } = useLocation();
  return {
    next: workspacePath(state?.next),
    email: typeof state?.email === "string" ? state.email : "",
    message: typeof state?.message === "string" ? state.message : undefined,
  };
}

export class AuthMessage extends Error {}

export function authErrorCode(error: unknown) {
  if (typeof error !== "object" || error === null) return "";
  if ("code" in error && typeof error.code === "string") return error.code;
  return "name" in error && typeof error.name === "string" ? error.name : "";
}

const messages: Record<string, string> = {
  NotAuthorizedException: "The email or password is incorrect.",
  "auth/invalid-credential": "The email or password is incorrect.",
  "auth/wrong-password": "The email or password is incorrect.",
  UsernameExistsException: "An account already uses this email. Sign in or reset your password.",
  "auth/email-already-in-use": "An account already uses this email. Sign in or reset your password.",
  CodeMismatchException: "That code is incorrect. Check your email and try again.",
  ExpiredCodeException: "That code has expired. Request a new one.",
  InvalidPasswordException: "Use at least 10 characters with an uppercase letter, a lowercase letter, and a number.",
  CodeDeliveryFailureException: "We couldn’t send the email. Check the address and try again.",
  LimitExceededException: "There have been too many attempts. Try again in a few minutes.",
  TooManyRequestsException: "There have been too many attempts. Try again in a few minutes.",
  TooManyFailedAttemptsException: "There have been too many attempts. Try again in a few minutes.",
  "auth/too-many-requests": "There have been too many attempts. Try again in a few minutes.",
  "auth/network-request-failed": "Check your internet connection and try again.",
  NetworkError: "Check your internet connection and try again.",
  SignInException: "This sign-in attempt expired. Return to sign in and try again.",
};

export function useAuthAction() {
  const running = useRef(false);
  const [pending, setPending] = useState<string>();
  const [error, setError] = useState<Error>();
  const [message, setMessage] = useState<string>();

  async function run(label: string, fallback: string, action: () => Promise<string | void>) {
    if (running.current) return;
    running.current = true;
    setPending(label);
    setError(undefined);
    setMessage(undefined);
    try {
      const notice = await action();
      if (notice) setMessage(notice);
    } catch (failure) {
      setError(failure instanceof AuthMessage
        ? failure : new Error(messages[authErrorCode(failure)] ?? fallback));
    } finally {
      running.current = false;
      setPending(undefined);
    }
  }

  return { run, pending, error, message };
}
