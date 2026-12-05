import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

function HarnessControl() {
  const [ready, setReady] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setReady(true)}>
        Exercise harness
      </button>
      <p role="status">{ready ? "Harness ready" : "Harness idle"}</p>
    </div>
  );
}

describe("frontend test harness", () => {
  it("renders React in jsdom and handles user interaction", async () => {
    const user = userEvent.setup();
    render(<HarnessControl />);

    expect(screen.getByRole("status").textContent).toBe("Harness idle");

    await user.click(screen.getByRole("button", { name: "Exercise harness" }));

    expect(screen.getByRole("status").textContent).toBe("Harness ready");
  });
});
