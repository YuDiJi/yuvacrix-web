"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck } from "lucide-react";

import { cn } from "@/lib/cn";
import {
  isLoginMethodDisabled,
  useLoginPinMutation,
} from "@/store/api/authApi";
import { setCredentials } from "@/store/auth/authSlice";
import { useAppDispatch } from "@/store/hooks";
import { PinInput } from "./PinInput";
import { PinRegistrationFlow } from "./PinRegistrationFlow";

interface PinLoginFormProps {
  onLoginMethodDisabled: () => void | Promise<void>;
}

export function PinLoginForm(_props: PinLoginFormProps) {
  const { onLoginMethodDisabled } = _props;
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [loginPin, loginPinState] = useLoginPinMutation();
  const [mobile, setMobile] = useState("");
  const [pin, setPin] = useState("");
  const [mobileInteracted, setMobileInteracted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showRegistration, setShowRegistration] = useState(false);

  const mobileValid = /^[6-9][0-9]{9}$/.test(mobile);
  const pinDigits = pin.replace(/[^0-9]/g, "");
  const pinValid = /^[0-9]{6}$/.test(pinDigits);
  const showMobileError = mobileInteracted && !mobileValid;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMobileInteracted(true);
    if (!mobileValid || !pinValid || loginPinState.isLoading) return;
    setErrorMessage(null);

    try {
      const response = await loginPin({ mobile, pin: pinDigits }).unwrap();
      dispatch(setCredentials(response));
      router.push(response.user.isProfileCompleted ? "/mode" : "/on-boarding");
    } catch (error) {
      setPin("");
      if (isLoginMethodDisabled(error)) {
        await onLoginMethodDisabled();
        return;
      }
      setErrorMessage("Unable to authenticate");
    }
  }

  if (showRegistration) {
    return (
      <PinRegistrationFlow
        onCancel={() => setShowRegistration(false)}
        onLoginMethodDisabled={onLoginMethodDisabled}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-1 flex-col">
      <h2
        className="font-(family-name:--font-display) text-2xl font-black uppercase text-(--color-text-primary)"
        style={{ letterSpacing: "0.02em" }}
      >
        Sign In
      </h2>
      <p className="mt-1 text-sm text-(--color-text-secondary)">
        Enter your mobile number and private PIN
      </p>

      <div className="mt-7 flex flex-1 flex-col gap-5">
        <div>
          <label htmlFor="pin-mobile-number" className="text-section-label mb-2 block">
            Mobile Number
          </label>
          <div
            className={cn(
              "flex items-center overflow-hidden rounded-2xl border-2 transition-all duration-150",
              mobile ? "border-(--color-sky)" : "border-(--color-bg-border)",
              "focus-within:border-(--color-sky) focus-within:shadow-[0_0_0_3px_rgba(75,139,255,0.12)]",
            )}
          >
            <div className="flex h-14 shrink-0 items-center gap-1.5 border-r-2 border-(--color-bg-border) bg-(--color-bg-base) px-3.5">
              <span className="text-base leading-none">🇮🇳</span>
              <span className="font-(family-name:--font-display) text-base font-bold text-(--color-text-primary)">
                +91
              </span>
            </div>
            <input
              id="pin-mobile-number"
              type="tel"
              inputMode="numeric"
              pattern="[6-9][0-9]{9}"
              autoComplete="tel-national"
              placeholder="99999 99999"
              value={mobile}
              aria-invalid={showMobileError}
              aria-describedby={showMobileError ? "pin-mobile-number-error" : undefined}
              disabled={loginPinState.isLoading}
              onChange={(event) => {
                loginPinState.reset();
                setErrorMessage(null);
                setMobileInteracted(true);
                setMobile(event.target.value.replace(/[^0-9]/g, "").slice(0, 10));
              }}
              onBlur={() => setMobileInteracted(true)}
              className="h-14 flex-1 bg-transparent px-4 font-(family-name:--font-display) text-xl font-bold tracking-[0.08em] text-(--color-text-primary) outline-none placeholder:text-base placeholder:font-medium placeholder:tracking-normal placeholder:text-(--color-text-muted)"
            />
            {mobileValid && (
              <ShieldCheck size={18} className="mr-3.5 shrink-0 text-(--color-four)" />
            )}
          </div>
          {showMobileError && (
            <p
              id="pin-mobile-number-error"
              role="alert"
              className="mt-2 text-sm font-medium text-(--color-live)"
            >
              Enter a valid 10-digit mobile number beginning with 6–9.
            </p>
          )}
        </div>

        <div>
          <label className="text-section-label mb-3 block">Enter 6-digit private PIN</label>
          <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-base) p-4">
            <PinInput
              value={pin}
              onChange={(value) => {
                loginPinState.reset();
                setErrorMessage(null);
                setPin(value);
              }}
              disabled={loginPinState.isLoading}
            />
          </div>
        </div>

        {errorMessage && (
          <p role="alert" className="text-sm font-medium text-(--color-live)">
            {errorMessage}
          </p>
        )}

        <div className="flex-1" />
        <button
          type="submit"
          disabled={!mobileValid || !pinValid || loginPinState.isLoading}
          className={cn(
            "flex h-14 w-full items-center justify-center gap-2 rounded-2xl",
            "font-(family-name:--font-display) text-lg font-black uppercase tracking-[0.06em] text-white",
            "transition-all duration-200 active:scale-[0.97]",
            mobileValid && pinValid && !loginPinState.isLoading
              ? "bg-(--color-brand) shadow-(--shadow-button)"
              : "bg-(--color-bg-border) text-(--color-text-muted)",
          )}
        >
          {loginPinState.isLoading ? (
            <>
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              Signing in…
            </>
          ) : (
            <>
              Sign in with PIN
              <ArrowRight size={18} />
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => {
            setPin("");
            setErrorMessage(null);
            loginPinState.reset();
            setShowRegistration(true);
          }}
          className="mt-4 h-11 w-full rounded-xl border border-(--color-bg-border) font-semibold text-(--color-text-secondary)"
        >
          Create account with mobile
        </button>
        <p className="mt-3 text-center text-sm text-(--color-text-secondary)">
          Forgot your PIN? Contact your administrator to reset it.
        </p>
      </div>
    </form>
  );
}
