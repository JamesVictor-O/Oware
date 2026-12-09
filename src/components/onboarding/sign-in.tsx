"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  type PrivyErrorCode,
  useLogin,
  useLoginWithEmail,
  useLoginWithOAuth,
  usePrivy,
} from "@privy-io/react-auth";
import { CodeInput } from "./code-input";
import { Button, ErrorLine, GoogleMark, StepHead } from "./ui";

const RESEND_SECONDS = 30;
// PrivyErrorCode is a type-only export, so compare against its string values
const QUIET = new Set(["oauth_user_denied", "exited_auth_flow"]);

function friendly(code: string): string {
  switch (code) {
    case "invalid_credentials":
      return "That code didn't work. Check it and try again.";
    case "too_many_requests":
      return "Too many tries. Wait a minute, then try again.";
    case "oauth_account_suspended":
      return "This Google account can't be used to sign in.";
    default:
      return "We couldn't sign you in. Please try again.";
  }
}

/** Step 1. Success is picked up by <Onboarding> when `authenticated` flips. */
export function SignInStep({ onContinue }: { onContinue: () => void }) {
  const { authenticated, user, logout } = usePrivy();
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"choose" | "email" | "code">("choose");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [resendIn, setResendIn] = useState(0);

  const onError = (c: PrivyErrorCode) => {
    if (!QUIET.has(String(c))) setError(friendly(String(c)));
  };
  const { initOAuth, loading: googleBusy } = useLoginWithOAuth({ onError });
  const { sendCode, loginWithCode, state } = useLoginWithEmail({ onError });
  const { login } = useLogin({ onError });

  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  const sending = state.status === "sending-code";
  const submitting = state.status === "submitting-code";

  async function send() {
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a full email address, like you@example.com.");
    try {
      await sendCode({ email: email.trim() });
      setCode("");
      setMode("code");
      setResendIn(RESEND_SECONDS);
    } catch {
      /* onError already set the message */
    }
  }

  async function submit(full: string) {
    setError(null);
    try {
      await loginWithCode({ code: full });
    } catch {
      setCode("");
    }
  }

  // Back from step 2 while still signed in
  if (authenticated) {
    const who = user?.google?.email ?? user?.email?.address;
    return (
      <div className="flex flex-col gap-6">
        <StepHead title="Get paid from anywhere." sub={who ? `You're signed in as ${who}.` : "You're signed in."} />
        <Button onClick={onContinue}>Continue</Button>
        <button onClick={() => logout()} className="self-center text-sm text-muted-light underline-offset-4 hover:underline">
          Use a different account
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-7">
      <StepHead title="Get paid from anywhere." sub="Sign in to create your Oware. It takes a minute." />

      <div className="flex flex-col gap-3">
        <Button
          tone="white"
          busy={googleBusy}
          onClick={() => {
            setError(null);
            initOAuth({ provider: "google" }).catch(() => {});
          }}
        >
          <GoogleMark /> Continue with Google
        </Button>

        <AnimatePresence mode="wait" initial={false}>
          {mode === "choose" && (
            <motion.div key="choose" exit={{ opacity: 0 }}>
              <Button tone="outline" onClick={() => setMode("email")}>
                Continue with email
              </Button>
            </motion.div>
          )}

          {mode === "email" && (
            <motion.form
              key="email"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="flex flex-col gap-3"
            >
              <label className="sr-only" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoFocus
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-14 rounded-full bg-soil px-6 text-clay outline-none ring-1 ring-line placeholder:text-muted focus:ring-2 focus:ring-lime"
              />
              <Button type="submit" busy={sending}>
                Send me a code
              </Button>
            </motion.form>
          )}

          {mode === "code" && (
            <motion.div
              key="code"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex flex-col gap-4"
            >
              <p className="text-sm text-muted-light">
                We sent a 6-digit code to <span className="text-clay">{email.trim()}</span>.
              </p>
              <CodeInput
                value={code}
                disabled={submitting}
                invalid={!!error}
                onChange={(c) => {
                  setCode(c);
                  if (error) setError(null);
                  if (c.length === 6) submit(c);
                }}
              />
              <div className="flex items-center justify-between text-sm">
                <button
                  onClick={() => {
                    setMode("email");
                    setError(null);
                  }}
                  className="text-muted-light hover:text-clay"
                >
                  Change email
                </button>
                <button
                  disabled={resendIn > 0 || sending}
                  onClick={send}
                  className="font-medium text-lime disabled:font-normal disabled:text-muted-light"
                >
                  {resendIn > 0 ? `Resend code in 0:${String(resendIn).padStart(2, "0")}` : "Resend code"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <ErrorLine message={error} />
      </div>

      <button
        onClick={() => {
          setError(null);
          login({ loginMethods: ["wallet"], walletChainType: "solana-only" });
        }}
        className="self-center text-sm text-muted-light underline decoration-clay/25 underline-offset-4 hover:text-clay"
      >
        I already have a Solana wallet
      </button>
    </div>
  );
}
