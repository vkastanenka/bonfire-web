import {
  type FriendAddedPayload,
  type RelationPeerIdPayload,
  type RelationTransitionResponse,
  type User,
} from "@/bonfire-sdk";
import { useAuthStore, type ChannelMembershipMap } from "@/features/auth";
import { useChannelStore, type ChannelMap } from "@/features/channels";
import { useUserStore } from "@/features/user";
import { mergeUniqueIds, playMentionSound } from "@/utils";
import { useRelationStore } from "./store";
import {
  sortSidebarIds,
  sortUserIdsByDisplayName,
  sortUserIdsByDisplayNameWithMe,
} from "./utils";

export const applyTransitionRequestSuccess = (
  data: RelationTransitionResponse,
) => {
  const { channel, membership, peerUser, peerPresence } = data;
  const isNewFriend = Boolean(channel && membership);

  if (isNewFriend) {
    applyFriendAdded({ peerUser, peerPresence, channel, membership });
    return;
  }

  applyOutgoingPendingAdded(peerUser);
};

export const applyOutgoingPendingAdded = (peerUser: User) => {
  const userStore = useUserStore.getState();
  userStore.upsertUser(peerUser);

  const usersMap = {
    ...useUserStore.getState().users,
    [peerUser.id]: peerUser,
  };
  const relationStore = useRelationStore.getState();

  relationStore.setOutgoingPendingIds(
    sortUserIdsByDisplayName(
      mergeUniqueIds(relationStore.outgoingPendingIds, peerUser.id),
      usersMap,
    ),
  );
};

export const applyIncomingPendingAdded = (peerUser: User) => {
  const userStore = useUserStore.getState();
  userStore.upsertUser(peerUser);

  const usersMap = {
    ...useUserStore.getState().users,
    [peerUser.id]: peerUser,
  };
  const relationStore = useRelationStore.getState();

  relationStore.setIncomingPendingIds(
    sortUserIdsByDisplayName(
      mergeUniqueIds(relationStore.incomingPendingIds, peerUser.id),
      usersMap,
    ),
  );
};

export const applyFriendAdded = ({
  peerUser,
  peerPresence,
  channel,
  membership,
}: RelationTransitionResponse | FriendAddedPayload) => {
  const userStore = useUserStore.getState();
  userStore.upsertUser(peerUser);
  if (peerPresence) {
    userStore.setUserPresence(peerUser.id, peerPresence);
  }

  const usersMap = {
    ...useUserStore.getState().users,
    [peerUser.id]: peerUser,
  };
  const me = useAuthStore.getState().me;
  const relationStore = useRelationStore.getState();

  if (channel && membership) {
    const authStore = useAuthStore.getState();
    const channelStore = useChannelStore.getState();

    const nextMemberships: ChannelMembershipMap = {
      ...authStore.channelMemberships,
      [membership.channelId]: membership,
    };
    const nextChannels: ChannelMap = {
      ...channelStore.channels,
      [channel.id]: channel,
    };
    const nextSidebarIds = sortSidebarIds(
      [...authStore.sidebarIds, channel.id],
      nextChannels,
      nextMemberships,
    );

    authStore.setChannelMemberships(nextMemberships);
    authStore.setSidebarIds(nextSidebarIds);

    const existingMemberIds = channelStore.channelMemberIds[channel.id] ?? [];
    const sortedMemberIds = sortUserIdsByDisplayNameWithMe(
      mergeUniqueIds(existingMemberIds, membership.userId, peerUser.id),
      me,
      usersMap,
    );

    channelStore.setChannels(nextChannels);
    channelStore.setChannelMemberIds({
      ...channelStore.channelMemberIds,
      [channel.id]: sortedMemberIds,
    });

    relationStore.setFriendChannels({
      ...relationStore.friendChannels,
      [peerUser.id]: channel.id,
    });

    if ((membership.mentionCount ?? 0) > 0) {
      playMentionSound();
    }
  }

  relationStore.setFriendIds(
    sortUserIdsByDisplayName(
      mergeUniqueIds(relationStore.friendIds, peerUser.id),
      usersMap,
    ),
  );
  relationStore.setIncomingPendingIds(
    relationStore.incomingPendingIds.filter((id) => id !== peerUser.id),
  );
  relationStore.setOutgoingPendingIds(
    relationStore.outgoingPendingIds.filter((id) => id !== peerUser.id),
  );
  relationStore.setOutgoingBlockIds(
    relationStore.outgoingBlockIds.filter((id) => id !== peerUser.id),
  );
};

export const applyUserBlocked = ({ peerId }: RelationPeerIdPayload) => {
  const users = useUserStore.getState().users;
  const relationStore = useRelationStore.getState();

  relationStore.setOutgoingBlockIds(
    sortUserIdsByDisplayName(
      mergeUniqueIds(relationStore.outgoingBlockIds, peerId),
      users,
    ),
  );
  relationStore.setFriendIds(
    relationStore.friendIds.filter((friendId) => friendId !== peerId),
  );
  relationStore.setFriendChannels(
    omitFriendChannel(relationStore.friendChannels, peerId),
  );
  relationStore.setIncomingPendingIds(
    relationStore.incomingPendingIds.filter(
      (pendingId) => pendingId !== peerId,
    ),
  );
  relationStore.setOutgoingPendingIds(
    relationStore.outgoingPendingIds.filter(
      (pendingId) => pendingId !== peerId,
    ),
  );
};

export const clearRelationPeerId = ({ peerId }: RelationPeerIdPayload) => {
  useRelationStore.setState((state) => ({
    friendIds: state.friendIds.filter((item) => item !== peerId),
    friendChannels: omitFriendChannel(state.friendChannels, peerId),
    outgoingBlockIds: state.outgoingBlockIds.filter((item) => item !== peerId),
    incomingPendingIds: state.incomingPendingIds.filter(
      (item) => item !== peerId,
    ),
    outgoingPendingIds: state.outgoingPendingIds.filter(
      (item) => item !== peerId,
    ),
  }));
};

const omitFriendChannel = (
  friendChannels: Record<string, string>,
  userId: string,
): Record<string, string> => {
  if (!(userId in friendChannels)) {
    return friendChannels;
  }
  const next = { ...friendChannels };
  delete next[userId];
  return next;
};
