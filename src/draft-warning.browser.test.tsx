import { vi } from "vitest";

vi.mock("@/features/letter/render", () => ({
  renderLetterToBytes: vi.fn().mockResolvedValue(new Uint8Array([1])),
}));

import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "vitest/browser";
import { expect, it } from "vitest";
import { toast } from "@yusufceng1z/ding-react";
import App from "./App";
import { AppToaster } from "@/components/app-toaster";

// A file of its own: after the App tests that block storage, a failing save there never ends.
it("warns once a session that the letter cannot be kept when the Draft fails to save", async () => {
  const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(() => {
    throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
  });
  const warning = vi.spyOn(toast, "warning");
  render(
    <>
      <App />
      <AppToaster />
    </>,
  );
  const subject = await screen.findByRole("textbox", { name: "Subject" });
  await userEvent.click(subject);
  await userEvent.keyboard("One");
  await waitFor(() =>
    expect(document.querySelector(".tst-viewport")).toHaveTextContent(
      "Your letter can’t be kept in this browser",
    ),
  );
  const tried = put.mock.calls.length;

  // The next save, after its delay, fails too, and says nothing new.
  await userEvent.keyboard(" Two");
  await vi.waitFor(() => expect(put.mock.calls.length).toBeGreaterThan(tried + 1), {
    timeout: 2000,
  });
  await screen.findByText("Not saved");
  expect(warning).toHaveBeenCalledOnce();
});
