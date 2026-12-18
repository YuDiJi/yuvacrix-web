"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";

import { cn } from "@/lib/cn";
import {
  completePinRegistrationEphemerally,
  isLoginMethodDisabled,
} from "@/store/api/authApi";
import { setCredentials } from "@/store/auth/authSlice";
import { useAppDispatch } from "@/store/hooks";
import { PinInput } from "./PinInput";
import { isValidPrivatePin } from "./privatePinPolicy";

interface PinRegistrationFlowProps {
  onCancel: () => void;
  onLoginMethodDisabled: () => void | Promise<void>;
}

type RegistrationStep = "create" | "confirm";

function errorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("status" in error)) return undefined;
  return typeof error.status === "number" ? error.status : undefined;
}

function normalizeMobileInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (
    digits.length === 12 &&
    digits.startsWith("91") &&
    /^[6-9][0-9]{9}$/.test(digits.slice(2))
  ) {
    return digits.slice(2);
  }
  return digits.slice(0, 10);
}

export function PinRegistrationFlow({
  onCancel,
  onLoginMethodDisabled,
}: PinRegistrationFlowProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const [completeIsLoading, setCompleteIsLoading] = useState(false);
  const [step, setStep] = useState<RegistrationStep>("create");
  const [mobile, setMobile] = useState("");
  const [privatePin, setPrivatePin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mobileDigits = mobile.replace(/\D/g, "").slice(-10);
  const pinDigits = privatePin.replace(/\D/g, "");
  const confirmDigits = confirmPin.replace(/\D/g, "");
  const mobileValid = /^[6-9][0-9]{9}$/.test(mobileDigits);
  const pinValid = isValidPrivatePin(pinDigits, mobileDigits);
  const confirmComplete = /^[0-9]{6}$/.test(confirmDigits);
  const pinsMatch = confirmComplete && confirmDigits === pinDigits;

  function clearSecrets() {
    setPrivatePin("");
    setConfirmPin("");
    setStep("create");
  }

  function handleContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mobileValid || !pinValid || completeIsLoading) return;
    setErrorMessage(null);
    setConfirmPin("");
    setStep("confirm");
  }

  async function handleComplete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mobileValid || !pinValid || !pinsMatch || completeIsLoading) return;
    setErrorMessage(null);
    setCompleteIsLoading(true);
    try {
      const response = await completePinRegistrationEphemerally(dispatch, {
        mobile: mobileDigits,
        privatePin: pinDigits,
      });
      clearSecrets();
      dispatch(setCredentials(response));
      router.push(response.user.isProfileCompleted ? "/mode" : "/on-boarding");
    } catch (error) {
      const disabled = isLoginMethodDisabled(error);
      const status = errorStatus(error);
      clearSecrets();
      if (disabled) {
        await onLoginMethodDisabled();
        return;
      }
      setErrorMessage(
        status === 429
          ? "Too many attempts. Wait a moment and try again."
          : status === 503
            ? "Registration is temporarily unavailable. Try again in a moment."
            : "Unable to complete registration. Check your mobile number or sign in if you already have an account.",
      );
    } finally {
      setCompleteIsLoading(false);
    }
  }

  function cancel() {
    clearSecrets();
    onCancel();
  }

  return (
    <section className="flex flex-1 flex-col" aria-live="polite">
      <button
        type="button"
        onClick={step === "confirm" ? () => { setConfirmPin(""); setErrorMessage(null); setStep("create"); } : cancel}
        className="mb-5 inline-flex w-fit items-center gap-2 text-sm font-semibold text-(--color-text-secondary)"
      >
        <ArrowLeft size={16} /> {step === "confirm" ? "Back" : "Back to sign in"}
      </button>

      {step === "create" && (
        <form onSubmit={handleContinue} className="flex flex-1 flex-col">
          <h2 className="font-(family-name:--font-display) text-2xl font-black uppercase text-(--color-text-primary)">
            Create your account
          </h2>
          <p className="mt-1 text-sm text-(--color-text-secondary)">
            Enter your mobile number and choose a 6-digit private PIN.
          </p>

          <div className="mt-7 flex flex-col gap-5">
            <div>
              <label htmlFor="registration-mobile" className="text-section-label mb-2 block">
                Mobile Number
              </label>
              <div
                className={cn(
                  "flex items-center overflow-hidden rounded-2xl border-2",
                  mobile ? "border-(--color-sky)" : "border-(--color-bg-border)",
                )}
              >
                <div className="flex h-14 shrink-0 items-center gap-1.5 border-r-2 border-(--color-bg-border) bg-(--color-bg-base) px-3.5">
                  <span aria-hidden="true">🇮🇳</span>
                  <span className="font-(family-name:--font-display) font-bold">+91</span>
                </div>
                <input
                  id="registration-mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  pattern="[6-9][0-9]{9}"
                  placeholder="99999 99999"
                  value={mobile}
                  disabled={completeIsLoading}
                  aria-invalid={mobile.length > 0 && !mobileValid}
                  onChange={(event) => {
                    setErrorMessage(null);
                    setMobile(normalizeMobileInput(event.target.value));
                  }}
                  className="h-14 min-w-0 flex-1 bg-transparent px-4 font-(family-name:--font-display) text-xl font-bold tracking-[0.08em] outline-none placeholder:text-base placeholder:font-medium placeholder:tracking-normal"
                  aria-label="Mobile number"
                />
                {mobileValid && (
                  <ShieldCheck size={18} className="mr-3.5 shrink-0 text-(--color-four)" />
                )}
              </div>
              {mobile.length > 0 && !mobileValid && (
                <p role="alert" className="mt-2 text-sm text-(--color-live)">
                  Enter a valid 10-digit mobile number beginning with 6–9.
                </p>
              )}
            </div>

            <div>
              <label className="text-section-label mb-3 block">Create 6-digit PIN</label>
              <div className="rounded-2xl border border-(--color-bg-border) bg-(--color-bg-base) p-4">
                <PinInput
                  value={privatePin}
                  onChange={(value) => {
                    setErrorMessage(null);
                    setPrivatePin(value);
                  }}
                  disabled={completeIsLoading}
                />
              </div>
              {pinDigits.length >= 6 && !pinValid && (
                <p role="alert" className="mt-2 text-sm text-(--color-live)">
                  Choose a PIN that meets the security requirements and does not contain your mobile number.
                </p>
              )}
            </div>
          </div>

          {errorMessage && (
            <p role="alert" className="mt-4 text-sm font-medium text-(--color-live)">
              {errorMessage}
            </p>
          )}
          <div className="flex-1" />
          <button
            type="submit"
            disabled={!mobileValid || !pinValid || completeIsLoading}
            className="mt-8 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-(--color-brand) font-(family-name:--font-display) text-lg font-black uppercase text-white disabled:bg-(--color-bg-border) disabled:text-(--color-text-muted)"
          >
            Continue <ArrowRight size={18} />
          </button>
        </form>
      )}

      {step === "confirm" && (
        <form onSubmit={handleComplete} className="flex flex-1 flex-col">
          <h2 className="font-(family-name:--font-display) text-2xl font-black uppercase text-(--color-text-primary)">
            Confirm your PIN
          </h2>
          <p className="mt-1 text-sm text-(--color-text-secondary)">
            Re-enter your 6-digit private PIN for +91 {mobileDigits}.
          </p>
          <div className="mt-8 rounded-2xl border border-(--color-bg-border) bg-(--color-bg-base) p-4">
            <PinInput
              value={confirmPin}
              onChange={(value) => {
                setErrorMessage(null);
                setConfirmPin(value);
              }}
              disabled={completeIsLoading}
            />
          </div>
          {confirmComplete && !pinsMatch && (
            <p role="alert" className="mt-3 text-sm text-(--color-live)">
              PINs do not match.
            </p>
          )}
          {errorMessage && (
            <p role="alert" className="mt-4 text-sm font-medium text-(--color-live)">
              {errorMessage}
            </p>
          )}
          <div className="flex-1" />
          <button
            type="submit"
            disabled={!pinsMatch || completeIsLoading}
            className="mt-8 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-(--color-brand) font-(family-name:--font-display) text-lg font-black uppercase text-white disabled:bg-(--color-bg-border) disabled:text-(--color-text-muted)"
          >
            {completeIsLoading ? "Creating account…" : <>Create account <ArrowRight size={18} /></>}
          </button>
          <p className="mt-3 text-center text-xs text-(--color-text-secondary)">
            Your PIN is private. YuvaCrix will never ask you to share it.
          </p>
        </form>
      )}
    </section>
  );
}
