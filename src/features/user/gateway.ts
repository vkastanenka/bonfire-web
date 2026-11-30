import { useEffect } from "react";
import { useNavigate, type UseNavigateResult } from "@tanstack/react-router";
import {
  presences,
  userMessageTypes,
  type DisabledPayload,
  type EmailUpdatedPayload,
  type Me,
  type PreferredPresenceUpdatedPayload,
  type Presence,
  type PresenceUpdatedPayload,
  type ProfileUpdatedPayload,
  type User,
  type UsernameUpdatedPayload,
} from "@/bonfire-sdk";
import { bonfireSdk } from "@/app";
import { paths } from "@/constants";
import { useAuthStore } from "@/features/auth";
import { usePresenceStore } from "@/features/presence";
import { useUserStore, type UsersMap } from "@/features/user";
import { useGatewayStore } from "../gateway";

export const useUserGatewayEvents = () => {
  const navigate = useNavigate();
  const me = useAuthStore((state) => state.me);
  const setMe = useAuthStore((state) => state.setMe);
  const clearSession = useAuthStore((state) => state.clearSession);
  const setPresence = usePresenceStore((state) => state.set);
  const setGatewayPresence = useGatewayStore((state) => state.setPresence);
  const users = useUserStore((state) => state.users);
  const upsertUser = useUserStore((state) => state.upsertUser);
  const setUserPresence = useUserStore((state) => state.setUserPresence);

  useEffect(() => {
    const unregisterEmailUpdated =
      bonfireSdk.gateway.registerMessageHandler<EmailUpdatedPayload>(
        userMessageTypes.emailUpdated,
        (payload) => handleEmailUpdated(payload, me, setMe),
      );

    const unregisterUsernameUpdated =
      bonfireSdk.gateway.registerMessageHandler<UsernameUpdatedPayload>(
        userMessageTypes.usernameUpdated,
        (payload) =>
          handleUsernameUpdated(payload, me, setMe, users, upsertUser),
      );

    const unregisterPasswordUpdated = bonfireSdk.gateway.registerMessageHandler(
      userMessageTypes.passwordUpdated,
      () => handlePasswordUpdated(clearSession, navigate),
    );

    const unregisterPreferredPresenceUpdated =
      bonfireSdk.gateway.registerMessageHandler<PreferredPresenceUpdatedPayload>(
        userMessageTypes.preferredPresenceUpdated,
        (payload) =>
          handlePreferredPresenceUpdated(
            payload,
            me,
            setMe,
            setPresence,
            setGatewayPresence,
            users,
            upsertUser,
            setUserPresence,
          ),
      );

    const unregisterProfileUpdated =
      bonfireSdk.gateway.registerMessageHandler<ProfileUpdatedPayload>(
        userMessageTypes.profileUpdated,
        (payload) =>
          handleProfileUpdated(payload, me, setMe, users, upsertUser),
      );

    const unregisterDisabled =
      bonfireSdk.gateway.registerMessageHandler<DisabledPayload>(
        userMessageTypes.disabled,
        (payload) =>
          handleDisabled(
            payload,
            me,
            clearSession,
            navigate,
            users,
            upsertUser,
          ),
      );

    const unregisterPresenceUpdated =
      bonfireSdk.gateway.registerMessageHandler<PresenceUpdatedPayload>(
        userMessageTypes.presenceUpdated,
        (payload) =>
          handlePresenceUpdated(
            payload,
            me,
            setPresence,
            setGatewayPresence,
            setUserPresence,
          ),
      );

    return () => {
      unregisterEmailUpdated();
      unregisterUsernameUpdated();
      unregisterPasswordUpdated();
      unregisterPreferredPresenceUpdated();
      unregisterProfileUpdated();
      unregisterDisabled();
      unregisterPresenceUpdated();
    };
  }, [
    navigate,
    me,
    setMe,
    setPresence,
    setGatewayPresence,
    clearSession,
    users,
    upsertUser,
    setUserPresence,
  ]);
};

const patchExistingUser = (
  users: UsersMap,
  userId: string,
  upsertUser: (user: User) => void,
  patch: Partial<User>,
) => {
  const existing = users[userId];
  if (!existing) return;

  upsertUser({
    ...existing,
    ...patch,
  });
};

const handleEmailUpdated = (
  payload: EmailUpdatedPayload,
  me: Me | null,
  setMe: (me: Me | null) => void,
) => {
  if (me && me.id === payload.userId) {
    setMe({
      ...me,
      email: payload.email,
      updatedAt: payload.updatedAt,
    });
    return;
  }
};

const handleUsernameUpdated = (
  payload: UsernameUpdatedPayload,
  me: Me | null,
  setMe: (me: Me | null) => void,
  users: UsersMap,
  upsertUser: (user: User) => void,
) => {
  if (me && me.id === payload.userId) {
    setMe({
      ...me,
      username: payload.username,
      updatedAt: payload.updatedAt,
    });
    return;
  }

  patchExistingUser(users, payload.userId, upsertUser, {
    username: payload.username,
    updatedAt: payload.updatedAt,
  });
};

const handlePasswordUpdated = (
  clearSession: () => void,
  navigate: UseNavigateResult<string>,
) => {
  clearSession();
  navigate({ to: paths.login });
};

const handlePreferredPresenceUpdated = (
  payload: PreferredPresenceUpdatedPayload,
  me: Me | null,
  setMe: (me: Me | null) => void,
  setPresence: (presence: Presence) => void,
  setGatewayPresence: (presence: Presence) => void,
  users: UsersMap,
  upsertUser: (user: User) => void,
  setUserPresence: (userId: string, presence: Presence) => void,
) => {
  if (me && me.id === payload.userId) {
    setMe({
      ...me,
      preferredPresence: payload.presence,
      preferredPresenceUntil: payload.until,
      updatedAt: payload.updatedAt,
    });
    if (!payload.presence) {
      setGatewayPresence(presences.online);
      setPresence(presences.online);
    }
    return;
  }

  patchExistingUser(users, payload.userId, upsertUser, {
    preferredPresence: payload.presence,
    preferredPresenceUntil: payload.until,
    updatedAt: payload.updatedAt,
  });

  if (!payload.presence) {
    setUserPresence(payload.userId, presences.online);
    return;
  }

  setUserPresence(payload.userId, payload.presence);
};

const handleProfileUpdated = (
  payload: ProfileUpdatedPayload,
  me: Me | null,
  setMe: (me: Me | null) => void,
  users: UsersMap,
  upsertUser: (user: User) => void,
) => {
  if (me && me.id === payload.userId) {
    setMe({
      ...me,
      displayName: payload.displayName,
      bio: payload.bio,
      avatarUrl: payload.avatarUrl,
      bannerColor: payload.bannerColor,
      updatedAt: payload.updatedAt,
    });
    return;
  }

  patchExistingUser(users, payload.userId, upsertUser, {
    displayName: payload.displayName,
    bio: payload.bio,
    avatarUrl: payload.avatarUrl,
    bannerColor: payload.bannerColor,
    updatedAt: payload.updatedAt,
  });
};

const handleDisabled = async (
  payload: DisabledPayload,
  me: Me | null,
  clearSession: () => void,
  navigate: UseNavigateResult<string>,
  users: UsersMap,
  upsertUser: (user: User) => void,
) => {
  if (me && me.id === payload.userId) {
    clearSession();
    navigate({ to: paths.login });
    return;
  }

  patchExistingUser(users, payload.userId, upsertUser, {
    isDisabled: true,
    updatedAt: payload.updatedAt,
  });
};

const handlePresenceUpdated = (
  payload: PresenceUpdatedPayload,
  me: Me | null,
  setPresence: (presence: Presence) => void,
  setGatewayPresence: (presence: Presence) => void,
  setUserPresence: (userId: string, presence: Presence) => void,
) => {
  if (me && me.id === payload.userId) {
    setGatewayPresence(payload.presence);
    setPresence(payload.presence);
    return;
  }

  setUserPresence(payload.userId, payload.presence);
};
