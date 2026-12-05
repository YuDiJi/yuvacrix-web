import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

interface PinInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function PinInput(_props: PinInputProps) {
  const { value, onChange, disabled } = _props;
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, index) => value[index] ?? " ");

  function focus(index: number) {
    refs.current[index]?.focus();
  }

  function handleChange(index: number, input: string) {
    const digit = input.replace(/[^0-9]/g, "").slice(-1);
    const next = digits.slice();
    next[index] = digit || " ";
    onChange(next.join(""));
    if (digit && index < 5) focus(index + 1);
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      if (digits[index].trim()) {
        const next = digits.slice();
        next[index] = " ";
        onChange(next.join(""));
      } else if (index > 0) {
        focus(index - 1);
      }
    } else if (event.key === "ArrowLeft" && index > 0) {
      focus(index - 1);
    } else if (event.key === "ArrowRight" && index < 5) {
      focus(index + 1);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const pasted = event.clipboardData.getData("text");
    if (!/^[0-9]{6}$/.test(pasted)) {
      onChange("");
      focus(0);
      return;
    }
    onChange(pasted);
    focus(5);
  }

  return (
    <div className="flex items-center justify-between gap-2">
      {digits.map((digit, index) => {
        const filled = Boolean(digit.trim());
        return (
          <input
            key={index}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            autoComplete="off"
            spellCheck={false}
            value={digit.trim()}
            disabled={disabled}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={handlePaste}
            onFocus={(event) => event.target.select()}
            aria-label={`PIN digit ${index + 1}`}
            className={cn(
              "h-13 w-11 rounded-2xl border-2 bg-(--color-bg-card) text-center",
              "font-(family-name:--font-display) text-2xl font-black text-(--color-text-primary)",
              "transition-all duration-150 outline-none",
              filled
                ? "border-(--color-brand) shadow-[0_0_0_3px_rgba(27,63,160,0.12)]"
                : "border-(--color-bg-border) focus:border-(--color-sky) focus:shadow-[0_0_0_3px_rgba(75,139,255,0.12)]",
              disabled && "cursor-not-allowed opacity-50",
            )}
            style={{ caretColor: "transparent" }}
          />
        );
      })}
    </div>
  );
}
