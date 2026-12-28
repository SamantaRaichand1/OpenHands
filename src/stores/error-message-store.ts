import { create } from "zustand";
import type { ErrorClassification } from "@openhands/typescript-client";
import { recordErrorEventDismissed } from "#/utils/conversation-error-banner";

/**
 * "connection" errors auto-clear once connectivity recovers; "conversation"
 * errors (e.g. a wrong API key) are sticky and clear only on an explicit user
 * action (dismiss, retry, new message).
 */
export type ErrorMessageType = "connection" | "conversation";

interface ErrorMessageState {
  errorMessage: string | null;
  errorType: ErrorMessageType | null;
  /**
   * Structured error code from a ConversationErrorEvent/ServerErrorEvent (e.g.
   * "ACPAuthRequired"), used to render a code-specific header + recovery action.
   * null for errors that carry no code (connection errors, plain strings).
   */
  errorCode: string | null;
  errorClassification: ErrorClassification | null;
  /**
   * Identity of the ConversationErrorEvent/ServerErrorEvent behind the
   * banner, when it came from one. Lets a dismissal be remembered per
   * event (so a reload does not resurrect it) and lets conversation
   * switches tell a banner seeded for the new conversation apart from
   * a stale one left by the previous conversation.
   */
  errorEventId: string | null;
  errorConversationId: string | null;
}

interface ErrorMessageActions {
  setErrorMessage: (
    message: string,
    type?: ErrorMessageType,
    code?: string | null,
    classification?: ErrorClassification | null,
    source?: { eventId?: string; conversationId?: string },
  ) => void;
  removeErrorMessage: () => void;
  /** User dismissal: clears the banner and remembers it per error event. */
  dismissErrorMessage: () => void;
  /** Clears the banner unless it belongs to `conversationId`. */
  removeErrorMessageUnlessFor: (conversationId: string) => void;
  /** Clears the error only when it is a transient connection error. */
  clearConnectionError: () => void;
}

type ErrorMessageStore = ErrorMessageState & ErrorMessageActions;

const initialState: ErrorMessageState = {
  errorMessage: null,
  errorType: null,
  errorCode: null,
  errorClassification: null,
  errorEventId: null,
  errorConversationId: null,
};

export const useErrorMessageStore = create<ErrorMessageStore>((set, get) => ({
  ...initialState,

  setErrorMessage: (
    message: string,
    type: ErrorMessageType = "conversation",
    code: string | null = null,
    classification: ErrorClassification | null = null,
    source?: { eventId?: string; conversationId?: string },
  ) =>
    set(() => ({
      errorMessage: message,
      errorType: type,
      errorCode: code,
      errorClassification: classification,
      errorEventId: source?.eventId ?? null,
      errorConversationId: source?.conversationId ?? null,
    })),

  removeErrorMessage: () => set(() => ({ ...initialState })),

  dismissErrorMessage: () => {
    const { errorEventId, errorConversationId } = get();
    if (errorConversationId && errorEventId) {
      recordErrorEventDismissed(errorConversationId, errorEventId);
    }
    set(() => ({ ...initialState }));
  },

  removeErrorMessageUnlessFor: (conversationId: string) =>
    set((state) =>
      state.errorConversationId === conversationId
        ? state
        : { ...initialState },
    ),

  clearConnectionError: () =>
    set((state) =>
      state.errorType === "connection" ? { ...initialState } : state,
    ),
}));
