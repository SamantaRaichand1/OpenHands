import { beforeEach, describe, expect, it } from "vitest";
import type { OpenHandsEvent } from "#/types/agent-server/core";
import {
  isErrorEventDismissed,
  latestUnrecoveredErrorEvent,
  recordErrorEventDismissed,
} from "./conversation-error-banner";

const errorEvent = (id: string, kind = "ConversationErrorEvent") =>
  ({
    id,
    kind,
    code: "LLMAuthenticationError",
    detail: "Your LLM API key appears to be invalid or has expired.",
  }) as unknown as OpenHandsEvent;

const statusEvent = (id: string, status: string) =>
  ({
    id,
    kind: "ConversationStateUpdateEvent",
    key: "execution_status",
    value: status,
  }) as unknown as OpenHandsEvent;

describe("latestUnrecoveredErrorEvent", () => {
  it("returns the latest displayable error history ends on", () => {
    const events = [
      errorEvent("e1"),
      statusEvent("s1", "error"),
      errorEvent("e2", "ServerErrorEvent"),
      statusEvent("s2", "error"),
    ];
    expect(latestUnrecoveredErrorEvent(events)?.id).toBe("e2");
  });

  it("returns null when a later run recovered", () => {
    for (const status of ["running", "waiting_for_confirmation", "finished"]) {
      const events = [errorEvent("e1"), statusEvent("s1", status)];
      expect(latestUnrecoveredErrorEvent(events)).toBeNull();
    }
  });

  it("keeps the error when later statuses do not prove recovery", () => {
    for (const status of ["error", "stuck", "paused", "idle"]) {
      const events = [errorEvent("e1"), statusEvent("s1", status)];
      expect(latestUnrecoveredErrorEvent(events)?.id).toBe("e1");
    }
  });

  it("ignores AgentErrorEvent, which renders inline", () => {
    expect(
      latestUnrecoveredErrorEvent([errorEvent("e1", "AgentErrorEvent")]),
    ).toBeNull();
    expect(latestUnrecoveredErrorEvent([])).toBeNull();
  });
});

describe("dismissed error events", () => {
  beforeEach(() => localStorage.clear());

  it("remembers a dismissal per conversation and event", () => {
    recordErrorEventDismissed("conv-1", "e1");
    expect(isErrorEventDismissed("conv-1", "e1")).toBe(true);
    expect(isErrorEventDismissed("conv-1", "e2")).toBe(false);
    expect(isErrorEventDismissed("conv-2", "e1")).toBe(false);
    expect(isErrorEventDismissed("conv-1", undefined)).toBe(false);
  });
});
