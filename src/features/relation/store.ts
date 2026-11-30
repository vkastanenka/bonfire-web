import { create } from "zustand";

export interface RelationState {
  outgoingPendingIds: string[];
  incomingPendingIds: string[];
  friendIds: string[];
  friendChannels: Record<string, string>;
  outgoingBlockIds: string[];
  setOutgoingPendingIds: (outgoingPendingIds: string[]) => void;
  setIncomingPendingIds: (incomingPendingIds: string[]) => void;
  setFriendIds: (friendIds: string[]) => void;
  setFriendChannels: (friendChannels: Record<string, string>) => void;
  setOutgoingBlockIds: (outgoingBlockIds: string[]) => void;
  addFriendId: (userId: string, channelId?: string) => void;
  removeFriendId: (userId: string) => void;
  addOutgoingBlockId: (userId: string) => void;
  removeOutgoingBlockId: (userId: string) => void;
  hydrateRelations: (payload: {
    outgoingPendingIds: string[];
    incomingPendingIds: string[];
    friendIds: string[];
    friendChannels?: Record<string, string>;
    outgoingBlockIds: string[];
  }) => void;
  clearRelations: () => void;
}

export interface RelationStore {
  getState: () => RelationState;
}

const initialState = {
  outgoingPendingIds: [] as string[],
  incomingPendingIds: [] as string[],
  friendIds: [] as string[],
  friendChannels: {} as Record<string, string>,
  outgoingBlockIds: [] as string[],
};

function omitKey<T>(
  record: Record<string, T>,
  keyToRemove: string,
): Record<string, T> {
  if (!(keyToRemove in record)) {
    return record;
  }
  const next = { ...record };
  delete next[keyToRemove];
  return next;
}

export const useRelationStore = create<RelationState>((set) => ({
  ...initialState,
  setOutgoingPendingIds: (outgoingPendingIds) => set({ outgoingPendingIds }),
  setIncomingPendingIds: (incomingPendingIds) => set({ incomingPendingIds }),
  setFriendIds: (friendIds) => set({ friendIds }),
  setFriendChannels: (friendChannels) => set({ friendChannels }),
  setOutgoingBlockIds: (outgoingBlockIds) => set({ outgoingBlockIds }),
  addFriendId: (userId, channelId) =>
    set((state) => ({
      friendIds: state.friendIds.includes(userId)
        ? state.friendIds
        : [...state.friendIds, userId],
      friendChannels: channelId
        ? { ...state.friendChannels, [userId]: channelId }
        : state.friendChannels,
      incomingPendingIds: state.incomingPendingIds.filter(
        (id) => id !== userId,
      ),
      outgoingPendingIds: state.outgoingPendingIds.filter(
        (id) => id !== userId,
      ),
    })),
  removeFriendId: (userId) =>
    set((state) => ({
      friendIds: state.friendIds.filter((id) => id !== userId),
      friendChannels: omitKey(state.friendChannels, userId),
    })),
  addOutgoingBlockId: (userId) =>
    set((state) => ({
      outgoingBlockIds: state.outgoingBlockIds.includes(userId)
        ? state.outgoingBlockIds
        : [...state.outgoingBlockIds, userId],
      friendIds: state.friendIds.filter((id) => id !== userId),
      friendChannels: omitKey(state.friendChannels, userId),
      incomingPendingIds: state.incomingPendingIds.filter(
        (id) => id !== userId,
      ),
      outgoingPendingIds: state.outgoingPendingIds.filter(
        (id) => id !== userId,
      ),
    })),
  removeOutgoingBlockId: (userId) =>
    set((state) => ({
      outgoingBlockIds: state.outgoingBlockIds.filter((id) => id !== userId),
    })),
  hydrateRelations: ({
    outgoingPendingIds,
    incomingPendingIds,
    friendIds,
    friendChannels = {},
    outgoingBlockIds,
  }) =>
    set({
      outgoingPendingIds,
      incomingPendingIds,
      friendIds,
      friendChannels,
      outgoingBlockIds,
    }),
  clearRelations: () => set(initialState),
}));
