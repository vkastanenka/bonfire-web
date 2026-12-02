import { type Channel, type Me, type User } from "@/bonfire-sdk";
import type { ChannelMap } from "../channels";
import type { ChannelMembershipMap } from "../auth";

const sanitizeDisplayName = (displayName: string): string => {
  return displayName.trim().toLowerCase();
};

const getUserDisplayName = (
  userId: string,
  users: Record<string, User>,
): string => {
  const displayName = users[userId]?.displayName;
  if (displayName) {
    return sanitizeDisplayName(displayName);
  }
  return userId.toLowerCase();
};

const getMemberDisplayName = (
  userId: string,
  me: Me | null,
  users: Record<string, User>,
): string => {
  if (me && me.id === userId) {
    return sanitizeDisplayName(me.displayName);
  }
  return getUserDisplayName(userId, users);
};

const sortUniqueIds = (
  ids: string[],
  resolveName: (id: string) => string,
): string[] => {
  const uniqueIds = Array.from(new Set(ids));
  return uniqueIds.sort((a, b) => {
    const cmp = resolveName(a).localeCompare(resolveName(b));
    return cmp !== 0 ? cmp : a.localeCompare(b);
  });
};

export const sortUserIdsByDisplayName = (
  ids: string[],
  users: Record<string, User>,
): string[] => {
  return sortUniqueIds(ids, (id) => getUserDisplayName(id, users));
};

export const sortUserIdsByDisplayNameWithMe = (
  ids: string[],
  me: Me | null,
  users: Record<string, User>,
): string[] => {
  return sortUniqueIds(ids, (id) => getMemberDisplayName(id, me, users));
};

const parseTimestampMs = (value?: string | Date | null): number => {
  if (!value) return 0;
  const ms = typeof value === "number" ? value : new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
};

const normalizeUuid = (id: string): string =>
  id.replace(/-/g, "").toLowerCase();

export const sortSidebarIds = (
  channelIds: string[],
  channels: ChannelMap,
  memberships: ChannelMembershipMap,
): string[] => {
  const uniqueIds = Array.from(new Set(channelIds));

  return uniqueIds.sort((idA, idB) => {
    const chA: Channel | undefined = channels[idA];
    const chB: Channel | undefined = channels[idB];

    const pinA = parseTimestampMs(memberships[idA]?.pinnedAt);
    const pinB = parseTimestampMs(memberships[idB]?.pinnedAt);
    const isPinnedA = pinA > 0;
    const isPinnedB = pinB > 0;

    // 1. Pinned channels come before unpinned channels
    if (isPinnedA !== isPinnedB) {
      return isPinnedA ? -1 : 1;
    }

    // 2. Both pinned: newest pinnedAt first (matches pinB.Compare(pinA))
    if (isPinnedA && isPinnedB && pinB !== pinA) {
      return pinB - pinA;
    }

    // 3. Last message timestamp: newest lastMessageAt first (matches tB.Compare(tA))
    const lastMsgA = parseTimestampMs(chA?.lastMessageAt);
    const lastMsgB = parseTimestampMs(chB?.lastMessageAt);
    if (lastMsgB !== lastMsgA) {
      return lastMsgB - lastMsgA;
    }

    // 4. Channel creation timestamp: newest createdAt first (matches cB.Compare(cA))
    const createdA = parseTimestampMs(chA?.createdAt);
    const createdB = parseTimestampMs(chB?.createdAt);
    if (createdB !== createdA) {
      return createdB - createdA;
    }

    // 5. Deterministic tie-breaker by UUID
    const normA = normalizeUuid(idA);
    const normB = normalizeUuid(idB);
    if (normA === normB) return 0;
    return normA < normB ? -1 : 1;
  });
};
