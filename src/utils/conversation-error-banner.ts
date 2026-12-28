import { ExecutionStatus } from "#/types/agent-server/core/base/common";
import type {
  ConversationErrorEvent,
  ServerErrorEvent,
} from "#/types/agent-server/core/events/conversation-state-event";
import {
  isConversationStateUpdateEvent,
  isDisplayableErrorEvent,
} from "#/types/agent-server/type-guards";
import type { OpenHandsEvent } from "#/types/agent-server/core";
import { reportedExecutionStatus } from "#/utils/session-replay-status";

export type DisplayableErrorEvent = ConversationErrorEvent | ServerErrorEvent;

/**
 * Statuses that prove the conversation moved past an earlier failure: a
 * later run is under way, waiting on the user, or finished successfully.
 * `error`/`stuck`/`paused`/`idle` do not prove recovery, so they leave
 * the banner in place.
 */
const RECOVERY_STATUSES: ReadonlySet<ExecutionStatus> = new Set([
  ExecutionStatus.RUNNING,
  ExecutionStatus.WAITING_FOR_CONFIRMATION,
  ExecutionStatus.FINISHED,
]);

/**
 * The displayable error a conversation's history ends on, if any.
 *
 * The banner's only writer used to be the live WebSocket handler, so a
 * conversation that failed while closed (or before a reload) showed no
 * reason for its `error` status. Deriving the banner from history
 * fixes that, while a later recovery status keeps an errored-then-
 * recovered conversation from showing a stale banner.
 */
export const latestUnrecoveredErrorEvent = (
  events: readonly OpenHandsEvent[],
): DisplayableErrorEvent | null => {
  let latest: DisplayableErrorEvent | null = null;
  for (const event of events) {
    if (isDisplayableErrorEvent(event)) {
      latest = event as DisplayableErrorEvent;
    } else if (
      latest &&
      isConversationStateUpdateEvent(event) &&
      RECOVERY_STATUSES.has(reportedExecutionStatus(event) as ExecutionStatus)
    ) {
      latest = null;
    }
  }
  return latest;
};

const dismissedErrorKey = (conversationId: string): string =>
  `openhands:dismissed-conversation-error:${conversationId}`;

/** Whether the user already dismissed this exact error event's banner. */
export const isErrorEventDismissed = (
  conversationId: string,
  eventId: string | undefined,
): boolean => {
  if (!eventId) return false;
  try {
    return localStorage.getItem(dismissedErrorKey(conversationId)) === eventId;
  } catch {
    return false;
  }
};

/** Remember a banner dismissal so a reload does not resurrect it. */
export const recordErrorEventDismissed = (
  conversationId: string,
  eventId: string | undefined,
): void => {
  if (!eventId) return;
  try {
    localStorage.setItem(dismissedErrorKey(conversationId), eventId);
  } catch {
    // Storage unavailable (private mode, quota): dismissal still
    // applies for this session via the error store.
  }
};
