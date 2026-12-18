import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { PinInput } from "./PinInput";

function ControlledPinInput() {
  const [value, setValue] = useState("");
  return <PinInput value={value} onChange={setValue} />;
}

describe("PinInput", () => {
  it("renders six masked, accessible numeric PIN fields", () => {
    render(<ControlledPinInput />);
    const fields = Array.from({ length: 6 }, (_, index) =>
      screen.getByLabelText(`PIN digit ${index + 1}`),
    );

    expect(fields).toHaveLength(6);
    for (const field of fields) {
      expect(field.getAttribute("type")).toBe("password");
      expect(field.getAttribute("inputmode")).toBe("numeric");
    }
  });

  it("accepts exactly six ASCII digits from a paste and focuses the last field", async () => {
    const user = userEvent.setup();
    render(<ControlledPinInput />);
    const first = screen.getByLabelText("PIN digit 1");

    await user.click(first);
    await user.paste("004271");

    expect((screen.getByLabelText("PIN digit 1") as HTMLInputElement).value).toBe("0");
    expect((screen.getByLabelText("PIN digit 6") as HTMLInputElement).value).toBe("1");
    expect(document.activeElement).toBe(screen.getByLabelText("PIN digit 6"));
  });

  it("rejects an unsafe non-digit paste without retaining its content", async () => {
    const user = userEvent.setup();
    render(<ControlledPinInput />);
    const first = screen.getByLabelText("PIN digit 1");

    await user.click(first);
    await user.paste("12x456");

    expect((first as HTMLInputElement).value).toBe("");
    expect(document.activeElement).toBe(first);
  });
});
