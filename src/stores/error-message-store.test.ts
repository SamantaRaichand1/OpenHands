import { beforeEach, describe, expect, it } from "vitest";
import { isErrorEventDismissed } from "#/utils/conversation-error-banner";
import { useErrorMessageStore } from "./error-message-store";

describe("useErrorMessageStore", () => {
  beforeEach(() => {
    localStorage.clear();
    useErrorMessageStore.getState().removeErrorMessage();
  });

  it("dismissing an event-backed banner remembers the dismissal", () => {
    const store = useErrorMessageStore.getState();
    store.setErrorMessage(
      "bad key",
      "conversation",
      "LLMAuthenticationError",
      null,
      {
        eventId: "e1",
        conversationId: "conv-1",
      },
    );
    store.dismissErrorMessage();
    expect(useErrorMessageStore.getState().errorMessage).toBeNull();
    expect(isErrorEventDismissed("conv-1", "e1")).toBe(true);
  });

  it("conversation switch keeps its own seeded banner, clears stale ones", () => {
    const store = useErrorMessageStore.getState();
    store.setErrorMessage("bad key", "conversation", null, null, {
      eventId: "e1",
      conversationId: "conv-1",
    });
    store.removeErrorMessageUnlessFor("conv-1");
    expect(useErrorMessageStore.getState().errorMessage).toBe("bad key");
    store.removeErrorMessageUnlessFor("conv-2");
    expect(useErrorMessageStore.getState().errorMessage).toBeNull();
  });
});
