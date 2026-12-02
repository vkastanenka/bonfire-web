import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Box,
  Button,
  Stack,
  Tooltip,
  Typography,
  IconButton,
  ButtonBase,
  Menu,
  MenuItem,
  Divider,
  type TypographyProps,
} from "@mui/material";
import EmojiPeopleIcon from "@mui/icons-material/EmojiPeople";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ChatBubbleIcon from "@mui/icons-material/ChatBubble";
import { Avatar, Header } from "@/features/components";
import { resolveEffectivePresence, useUserStore } from "@/features/user";
import {
  useAcceptFriendRequest,
  useBlockUser,
  useDeleteRelation,
  useRelationStore,
  useSendFriendRequest,
} from "@/features/relation";
import {
  presences,
  sendFriendRequestSchema,
  type Presence,
  type SendFriendRequest,
  type User,
} from "@/bonfire-sdk";
import { Form, VirtualList } from "@/components";
import { paths } from "@/constants";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { handleAipFieldViolations } from "@/utils";
import { toast } from "@/toast";
import { presenceLabels } from "@/features/presence";

const labels = {
  friends: "Friends",
  online: "Online",
  pending: "Pending",
  all: "All",
  addFriend: "Add Friend",
  allFriends: "All friends",
  received: "Received",
  sent: "Sent",
  accept: "Accept",
  ignore: "Ignore",
  cancel: "Cancel",
  more: "More",
  youCanAdd: "You can add friends with their Bonfire username.",
  enterUsername: "Enter a username",
  sendRequest: "Send friend request",
  sentRequest: (username: string) => `Friend request sent to ${username}!`,
  acceptedIncomingRequest: (username: string) =>
    `Accepted incoming friend request from ${username}!`,
  profile: "Profile",
  message: "Message",
  removeFriend: "Remove Friend",
  ignoreFriendRequest: "Ignore Friend Request",
  block: "Block",
  copyUserId: "Copy User ID",
} as const;

const formFields = {
  username: {
    name: "username",
    id: "username-input",
    label: labels.enterUsername,
    required: true,
    autoComplete: "username",
  },
};

const screens = {
  online: "online",
  all: "all",
  pending: "pending",
  add: "add",
} as const;

type Screen = (typeof screens)[keyof typeof screens];

export interface UserFriend {
  user: User;
  presence: Presence;
  channelId: string;
}

interface ContextMenuPosition {
  top: number;
  left: number;
}

interface ActiveFriendMenu {
  friend: UserFriend;
  position: ContextMenuPosition;
}

interface ActiveFriendRequestMenu {
  user: User;
  position: ContextMenuPosition;
}

const FRIEND_ROW_ESTIMATE_SIZE = 61;

const useSectionScrollMargin = (
  sectionRef: RefObject<HTMLDivElement | null>,
  containerRef: RefObject<HTMLDivElement | null>,
  deps: unknown[],
): number => {
  const [scrollMargin, setScrollMargin] = useState(0);

  useEffect(() => {
    const updateMargin = () => {
      const sectionEl = sectionRef.current;
      const containerEl = containerRef.current;
      if (!sectionEl || !containerEl) return;

      const offset =
        sectionEl.getBoundingClientRect().top -
        containerEl.getBoundingClientRect().top +
        containerEl.scrollTop;
      setScrollMargin(Math.max(0, Math.round(offset)));
    };

    const rafId = requestAnimationFrame(updateMargin);

    const containerEl = containerRef.current;
    if (!containerEl || typeof ResizeObserver === "undefined") {
      return () => cancelAnimationFrame(rafId);
    }

    const observer = new ResizeObserver(updateMargin);
    observer.observe(containerEl);
    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionRef, containerRef, ...deps]);

  return scrollMargin;
};

const isOnlinePresence = (presence: Presence | undefined): boolean => {
  if (!presence) return false;
  return presence !== presences.offline && presence !== presences.invisible;
};

const resolveUsers = (ids: string[], users: Record<string, User>): User[] => {
  const result: User[] = [];
  for (const id of ids) {
    const user = users[id];
    if (user) {
      result.push(user);
    }
  }
  return result;
};

const getPreferredScreen = (
  hasOnlineFriends: boolean,
  hasFriends: boolean,
  hasPending: boolean,
): Screen => {
  if (hasOnlineFriends) return screens.online;
  if (hasFriends) return screens.all;
  if (hasPending) return screens.pending;
  return screens.add;
};

export const MePage = () => {
  const users = useUserStore((state) => state.users);
  const userPresences = useUserStore((state) => state.userPresences);
  const outgoingPendingIds = useRelationStore(
    (state) => state.outgoingPendingIds,
  );
  const incomingPendingIds = useRelationStore(
    (state) => state.incomingPendingIds,
  );
  const friendIds = useRelationStore((state) => state.friendIds);
  const friendChannels = useRelationStore((state) => state.friendChannels);

  const allFriends = useMemo<UserFriend[]>(() => {
    const result: UserFriend[] = [];
    for (const id of friendIds) {
      const user = users[id];
      if (user) {
        const channelId = friendChannels[id] ?? "";
        result.push({
          user,
          presence: userPresences[id] ?? presences.offline,
          channelId,
        });
      }
    }
    return result;
  }, [friendIds, friendChannels, users, userPresences]);

  const onlineFriends = useMemo<UserFriend[]>(() => {
    return allFriends.filter((entry) => isOnlinePresence(entry.presence));
  }, [allFriends]);

  const incomingUsers = useMemo(
    () => resolveUsers(incomingPendingIds, users),
    [incomingPendingIds, users],
  );

  const outgoingUsers = useMemo(
    () => resolveUsers(outgoingPendingIds, users),
    [outgoingPendingIds, users],
  );

  const hasFriends = allFriends.length > 0;
  const hasOnlineFriends = onlineFriends.length > 0;
  const hasPending = incomingUsers.length > 0 || outgoingUsers.length > 0;

  const [selectedScreen, setSelectedScreen] = useState<Screen>(() =>
    getPreferredScreen(hasOnlineFriends, hasFriends, hasPending),
  );

  const isScreenAvailable = (candidate: Screen): boolean => {
    if (candidate === screens.online) return hasOnlineFriends;
    if (candidate === screens.all) return hasFriends;
    if (candidate === screens.pending) return hasPending;
    return candidate === screens.add;
  };

  const fallbackScreen = useMemo<Screen>(
    () => getPreferredScreen(hasOnlineFriends, hasFriends, hasPending),
    [hasOnlineFriends, hasFriends, hasPending],
  );

  const activeScreen: Screen = isScreenAvailable(selectedScreen)
    ? selectedScreen
    : fallbackScreen;

  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <Stack sx={{ height: "100%", minHeight: 0 }}>
      <Header>
        <Stack direction="row" sx={{ alignItems: "center", gap: 3 }}>
          <PageLabel />
          {hasOnlineFriends && (
            <Button
              size="small"
              onClick={() => setSelectedScreen(screens.online)}
              disabled={activeScreen === screens.online}
            >
              {labels.online}
            </Button>
          )}
          {hasFriends && (
            <Button
              size="small"
              onClick={() => setSelectedScreen(screens.all)}
              disabled={activeScreen === screens.all}
            >
              {labels.all}
            </Button>
          )}
          {hasPending && (
            <Button
              size="small"
              onClick={() => setSelectedScreen(screens.pending)}
              disabled={activeScreen === screens.pending}
            >
              {labels.pending}
            </Button>
          )}
          <Button
            size="small"
            onClick={() => setSelectedScreen(screens.add)}
            disabled={activeScreen === screens.add}
            variant="contained"
          >
            {labels.addFriend}
          </Button>
        </Stack>
      </Header>

      <Box
        ref={containerRef}
        sx={{
          flex: 1,
          minHeight: 0,
          overflow: "auto",
        }}
      >
        {activeScreen === screens.online && (
          <OnlineScreen friends={onlineFriends} containerRef={containerRef} />
        )}
        {activeScreen === screens.all && (
          <AllScreen friends={allFriends} containerRef={containerRef} />
        )}
        {activeScreen === screens.pending && (
          <PendingScreen
            incoming={incomingUsers}
            outgoing={outgoingUsers}
            containerRef={containerRef}
          />
        )}
        {activeScreen === screens.add && (
          <AddScreen onRequestSent={() => setSelectedScreen(screens.add)} />
        )}
      </Box>
    </Stack>
  );
};

const PageLabel = () => {
  return (
    <Stack
      direction="row"
      sx={{ alignItems: "center", gap: (t) => t.tokens.spacing.tight }}
    >
      <EmojiPeopleIcon />
      <Typography sx={{ fontWeight: 500 }}>{labels.friends}</Typography>
    </Stack>
  );
};

const ScreenTitle = ({
  children,
  relNumber,
}: {
  children: ReactNode;
  relNumber?: number;
}) => {
  const relNumberString = relNumber && relNumber > 0 ? ` — ${relNumber}` : "";
  return (
    <Typography variant="body2" sx={{ fontWeight: 500 }}>
      {children + relNumberString}
    </Typography>
  );
};

const FriendScreenContainer = ({ children }: { children: ReactNode }) => {
  return <Stack sx={{ p: 2, width: "100%", gap: 2 }}>{children}</Stack>;
};

const OnlineScreen = ({
  friends,
  containerRef,
}: {
  friends: UserFriend[];
  containerRef: RefObject<HTMLDivElement | null>;
}) => {
  const [activeMenu, setActiveMenu] = useState<ActiveFriendMenu | null>(null);

  const handleOpenContextMenu = useCallback(
    (friend: UserFriend, e: MouseEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setActiveMenu({
        friend,
        position: { top: e.clientY, left: e.clientX },
      });
    },
    [],
  );

  const handleCloseMenu = useCallback(() => {
    setActiveMenu(null);
  }, []);

  const renderFriendItem = useCallback(
    (friend: UserFriend, index: number) => (
      <Friend
        key={`online-friend-${friend.user.id}-${index}`}
        friend={friend}
        onOpenContextMenu={handleOpenContextMenu}
      />
    ),
    [handleOpenContextMenu],
  );

  return (
    <FriendScreenContainer>
      <Stack sx={{ gap: 1 }}>
        <ScreenTitle relNumber={friends.length}>{labels.online}</ScreenTitle>
        <VirtualList
          items={friends}
          estimateSize={FRIEND_ROW_ESTIMATE_SIZE}
          containerRef={containerRef}
          renderItem={renderFriendItem}
        />
      </Stack>

      {activeMenu && (
        <FriendMenu
          id="online-friends-context-menu"
          userId={activeMenu.friend.user.id}
          channelPath={`${paths.me}/${activeMenu.friend.channelId}`}
          position={activeMenu.position}
          handleClose={handleCloseMenu}
        />
      )}
    </FriendScreenContainer>
  );
};

const AllScreen = ({
  friends,
  containerRef,
}: {
  friends: UserFriend[];
  containerRef: RefObject<HTMLDivElement | null>;
}) => {
  const [activeMenu, setActiveMenu] = useState<ActiveFriendMenu | null>(null);

  const handleOpenContextMenu = useCallback(
    (friend: UserFriend, e: MouseEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setActiveMenu({
        friend,
        position: { top: e.clientY, left: e.clientX },
      });
    },
    [],
  );

  const handleCloseMenu = useCallback(() => {
    setActiveMenu(null);
  }, []);

  const renderFriendItem = useCallback(
    (friend: UserFriend, index: number) => (
      <Friend
        key={`all-friend-${friend.user.id}-${index}`}
        friend={friend}
        onOpenContextMenu={handleOpenContextMenu}
      />
    ),
    [handleOpenContextMenu],
  );

  return (
    <FriendScreenContainer>
      <Stack sx={{ gap: 1 }}>
        <ScreenTitle relNumber={friends.length}>
          {labels.allFriends}
        </ScreenTitle>
        <VirtualList
          items={friends}
          estimateSize={FRIEND_ROW_ESTIMATE_SIZE}
          containerRef={containerRef}
          renderItem={renderFriendItem}
        />
      </Stack>

      {activeMenu && (
        <FriendMenu
          id="all-friends-context-menu"
          userId={activeMenu.friend.user.id}
          channelPath={`${paths.me}/${activeMenu.friend.channelId}`}
          position={activeMenu.position}
          handleClose={handleCloseMenu}
        />
      )}
    </FriendScreenContainer>
  );
};

const friendUsernameClass = "friend-username";

interface FriendProps {
  friend: UserFriend;
  onOpenContextMenu: (friend: UserFriend, e: MouseEvent<HTMLElement>) => void;
}

const Friend = memo(({ friend, onOpenContextMenu }: FriendProps) => {
  const effectivePresence = resolveEffectivePresence(
    friend.presence,
    friend.user.preferredPresence,
    friend.user.preferredPresenceUntil,
  );

  const finalPresence =
    effectivePresence === presences.invisible
      ? presences.offline
      : effectivePresence;

  const channelPath = `${paths.me}/${friend.channelId}`;

  return (
    <ButtonBase
      component={Link}
      to={channelPath}
      onContextMenu={(e) => onOpenContextMenu(friend, e)}
      sx={{
        p: 1,
        borderRadius: 2,
        borderTop: (theme) => `1px solid ${theme.palette.divider}`,
        [`& .${friendUsernameClass}`]: {
          opacity: 0,
        },
        "&:hover": {
          backgroundColor: "background.paper",
          borderTopColor: "transparent",
          [`& .${friendUsernameClass}`]: {
            opacity: 1,
          },
        },
        width: "100%",
      }}
    >
      <Stack
        direction="row"
        sx={{
          justifyContent: "space-between",
          alignItems: "center",
          width: "100%",
        }}
      >
        <Stack direction="row" sx={{ gap: 1, alignItems: "center" }}>
          <Avatar
            username={friend.user.username}
            bgColor={friend.user.bannerColor}
            presence={finalPresence}
            size="sm"
          />
          <Stack>
            <Stack direction="row" sx={{ gap: 1, alignItems: "flex-end" }}>
              <Typography sx={{ fontWeight: 500 }}>
                {friend.user.displayName}
              </Typography>
              <Typography variant="body2" className={friendUsernameClass}>
                {friend.user.username}
              </Typography>
            </Stack>
            <Typography variant="caption">
              {presenceLabels[finalPresence]}
            </Typography>
          </Stack>
        </Stack>
        <IconButton aria-label={labels.message} size="small">
          <ChatBubbleIcon fontSize="small" />
        </IconButton>
      </Stack>
    </ButtonBase>
  );
});

const FriendMenu = ({
  id,
  userId,
  channelPath,
  position,
  handleClose,
}: {
  id: string;
  userId: string;
  channelPath: string;
  position?: ContextMenuPosition;
  handleClose: () => void;
}) => {
  return (
    <Menu
      id={id}
      open={Boolean(position)}
      onClose={handleClose}
      anchorReference="anchorPosition"
      anchorPosition={position}
    >
      <MenuItem onClick={handleClose}>
        <MenuItemText>{labels.profile}</MenuItemText>
      </MenuItem>
      <MessageUserMenuItem path={channelPath} />
      <MenuDivider />
      <RemoveRelationMenuItem userId={userId} onSuccess={handleClose} />
      <BlockUserMenuItem userId={userId} onSuccess={handleClose} />
      <MenuDivider />
      <CopyIdMenuItem resourceId={userId} onCopy={handleClose} />
    </Menu>
  );
};

export const MessageUserMenuItem = ({ path }: { path: string }) => {
  return (
    <MenuItem component={Link} to={path}>
      <MenuItemText>{labels.message}</MenuItemText>
    </MenuItem>
  );
};

interface UserMenuItemProps {
  userId: string;
  onSuccess?: () => void;
}

export const AddFriendMenuItem = ({
  username,
  onSuccess,
}: {
  username: string;
  onSuccess?: () => void;
}) => {
  const send = useSendFriendRequest();

  const handleClick = () => {
    send.mutate(
      { username },
      {
        onSuccess,
      },
    );
  };

  return (
    <MenuItem onClick={handleClick} disabled={send.isPending}>
      <MenuItemText>{labels.addFriend}</MenuItemText>
    </MenuItem>
  );
};

export const BlockUserMenuItem = ({ userId, onSuccess }: UserMenuItemProps) => {
  const block = useBlockUser();

  const handleClick = () => {
    block.mutate(userId, {
      onSuccess,
    });
  };

  return (
    <MenuItem onClick={handleClick} disabled={block.isPending}>
      <MenuItemText color="error">{labels.block}</MenuItemText>
    </MenuItem>
  );
};

export const RemoveRelationMenuItem = ({
  userId,
  label = labels.removeFriend,
  onSuccess,
}: UserMenuItemProps & { label?: string }) => {
  const remove = useDeleteRelation();

  const handleClick = () => {
    remove.mutate(userId, {
      onSuccess,
    });
  };

  return (
    <MenuItem onClick={handleClick} disabled={remove.isPending}>
      <MenuItemText>{label}</MenuItemText>
    </MenuItem>
  );
};

export const CopyIdMenuItem = ({
  resourceId,
  label = labels.copyUserId,
  onCopy,
  onError,
}: {
  resourceId: string;
  label?: string;
  onCopy?: () => void;
  onError?: (error: unknown) => void;
}) => {
  const handleCopy = async () => {
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(resourceId);
      onCopy?.();
    } catch (error) {
      onError?.(error);
    }
  };

  return (
    <MenuItem onClick={handleCopy}>
      <Stack direction="row" sx={{ gap: 1, alignItems: "center" }}>
        <ContentCopyIcon fontSize="small" />
        <MenuItemText>{label}</MenuItemText>
      </Stack>
    </MenuItem>
  );
};

export const MenuDivider = () => {
  return <Divider sx={{ my: 1 }} />;
};

export interface MenuItemTextProps extends TypographyProps {
  children: React.ReactNode;
}

export const MenuItemText = ({ children, sx, ...props }: MenuItemTextProps) => {
  return (
    <Typography
      variant="body2"
      {...props}
      sx={[{ fontWeight: 500 }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      {children}
    </Typography>
  );
};

interface FriendRequestSectionProps {
  title: string;
  menuId: string;
  users: User[];
  isIncoming?: boolean;
  containerRef: RefObject<HTMLDivElement | null>;
  scrollMarginDeps?: unknown[];
  onAccept: (userId: string) => void;
  onDelete: (userId: string) => void;
  isMutating: boolean;
  onOpenContextMenu: (user: User, e: MouseEvent<HTMLElement>) => void;
}

const FriendRequestSection = memo(
  ({
    title,
    menuId,
    users,
    isIncoming,
    containerRef,
    scrollMarginDeps = [],
    onAccept,
    onDelete,
    isMutating,
    onOpenContextMenu,
  }: FriendRequestSectionProps) => {
    const listWrapRef = useRef<HTMLDivElement>(null);
    const scrollMargin = useSectionScrollMargin(listWrapRef, containerRef, [
      users.length,
      ...scrollMarginDeps,
    ]);

    const renderRequestItem = useCallback(
      (user: User, index: number) => (
        <FriendRequest
          key={`${menuId}-${user.id}-${index}`}
          user={user}
          isIncoming={isIncoming}
          onAccept={onAccept}
          onDelete={onDelete}
          isMutating={isMutating}
          onOpenContextMenu={onOpenContextMenu}
        />
      ),
      [menuId, isIncoming, onAccept, onDelete, isMutating, onOpenContextMenu],
    );

    if (users.length === 0) return null;

    return (
      <Stack sx={{ gap: 1 }}>
        <ScreenTitle relNumber={users.length}>{title}</ScreenTitle>
        <Box ref={listWrapRef}>
          <VirtualList
            items={users}
            estimateSize={FRIEND_ROW_ESTIMATE_SIZE}
            scrollMargin={scrollMargin}
            containerRef={containerRef}
            renderItem={renderRequestItem}
          />
        </Box>
      </Stack>
    );
  },
);

const PendingScreen = ({
  incoming,
  outgoing,
  containerRef,
}: {
  incoming: User[];
  outgoing: User[];
  containerRef: RefObject<HTMLDivElement | null>;
}) => {
  const navigate = useNavigate();
  const [activeMenu, setActiveMenu] = useState<ActiveFriendRequestMenu | null>(
    null,
  );

  const { mutate: mutateAccept, isPending: acceptIsPending } =
    useAcceptFriendRequest();
  const { mutate: mutateDelete, isPending: deleteIsPending } =
    useDeleteRelation();

  const isMutating = acceptIsPending || deleteIsPending;

  const handleAccept = useCallback(
    (userId: string) => {
      mutateAccept(userId, {
        onSuccess: (response) => {
          if (!response.channel?.id) return;

          navigate({
            to: `${paths.me}/${response.channel.id}`,
          });
        },
      });
    },
    [navigate, mutateAccept],
  );

  const handleDelete = useCallback(
    (userId: string) => {
      mutateDelete(userId);
    },
    [mutateDelete],
  );

  const handleOpenContextMenu = useCallback(
    (user: User, e: MouseEvent<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setActiveMenu({
        user,
        position: { top: e.clientY, left: e.clientX },
      });
    },
    [],
  );

  const handleCloseMenu = useCallback(() => {
    setActiveMenu(null);
  }, []);

  return (
    <FriendScreenContainer>
      <FriendRequestSection
        title={labels.received}
        menuId="incoming-friend-requests"
        users={incoming}
        isIncoming
        containerRef={containerRef}
        scrollMarginDeps={[outgoing.length]}
        onAccept={handleAccept}
        onDelete={handleDelete}
        isMutating={isMutating}
        onOpenContextMenu={handleOpenContextMenu}
      />
      <FriendRequestSection
        title={labels.sent}
        menuId="outgoing-friend-requests"
        users={outgoing}
        containerRef={containerRef}
        scrollMarginDeps={[incoming.length]}
        onAccept={handleAccept}
        onDelete={handleDelete}
        isMutating={isMutating}
        onOpenContextMenu={handleOpenContextMenu}
      />

      {activeMenu && (
        <FriendRequestMenu
          id="friend-request-context-menu"
          userId={activeMenu.user.id}
          position={activeMenu.position}
          handleClose={handleCloseMenu}
        />
      )}
    </FriendScreenContainer>
  );
};

interface FriendRequestProps {
  user: User;
  isIncoming?: boolean;
  onAccept: (userId: string) => void;
  onDelete: (userId: string) => void;
  isMutating: boolean;
  onOpenContextMenu: (user: User, e: MouseEvent<HTMLElement>) => void;
}

const FriendRequest = memo(
  ({
    user,
    isIncoming,
    onAccept,
    onDelete,
    isMutating,
    onOpenContextMenu,
  }: FriendRequestProps) => {
    const deleteLabel = isIncoming ? labels.ignore : labels.cancel;

    return (
      <Stack
        direction="row"
        onContextMenu={(e) => onOpenContextMenu(user, e)}
        sx={{
          p: 1,
          borderRadius: 2,
          borderTop: (theme) => `1px solid ${theme.palette.divider}`,
          justifyContent: "space-between",
          alignItems: "center",
          "&:hover": {
            backgroundColor: "background.paper",
            borderTopColor: "transparent",
          },
        }}
      >
        <Stack direction="row" sx={{ gap: 1, alignItems: "center" }}>
          <Avatar
            username={user.username}
            bgColor={user.bannerColor}
            size="sm"
          />
          <Stack>
            <Typography sx={{ fontWeight: 500 }}>{user.displayName}</Typography>
            <Typography variant="caption">{user.username}</Typography>
          </Stack>
        </Stack>
        <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
          {isIncoming && (
            <Tooltip arrow placement="top" title={labels.accept}>
              <IconButton
                onClick={() => onAccept(user.id)}
                disabled={isMutating}
                sx={{
                  "&:hover *": {
                    color: "success.main",
                  },
                }}
              >
                <CheckIcon aria-label={labels.accept} />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip arrow placement="top" title={deleteLabel}>
            <IconButton
              onClick={() => onDelete(user.id)}
              disabled={isMutating}
              sx={{
                "&:hover *": {
                  color: "error.main",
                },
              }}
            >
              <CloseIcon aria-label={deleteLabel} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Stack>
    );
  },
);

const FriendRequestMenu = ({
  id,
  userId,
  position,
  handleClose,
}: {
  id: string;
  userId: string;
  position?: ContextMenuPosition;
  handleClose: () => void;
}) => {
  return (
    <Menu
      id={id}
      open={Boolean(position)}
      onClose={handleClose}
      anchorReference="anchorPosition"
      anchorPosition={position}
      autoFocus={false}
    >
      <MenuItem onClick={handleClose}>
        <MenuItemText>{labels.profile}</MenuItemText>
      </MenuItem>
      <MenuDivider />
      <RemoveRelationMenuItem
        userId={userId}
        onSuccess={handleClose}
        label={labels.ignore}
      />
      <BlockUserMenuItem userId={userId} onSuccess={handleClose} />
      <MenuDivider />
      <CopyIdMenuItem resourceId={userId} onCopy={handleClose} />
    </Menu>
  );
};

const AddScreen = ({ onRequestSent }: { onRequestSent: () => void }) => {
  const { methods, onSubmit, isPending } =
    useSendFriendRequestForm(onRequestSent);

  return (
    <Stack sx={{ p: 2, gap: 2 }}>
      <Stack>
        <Typography variant="h6">{labels.addFriend}</Typography>
        <Typography sx={{ fontWeight: 500 }}>{labels.youCanAdd}</Typography>
      </Stack>
      <Form methods={methods} onSubmit={onSubmit} disabled={isPending}>
        <Form.TextField {...formFields.username} />
        <Form.SubmitButton sx={{ alignSelf: "flex-start" }}>
          {labels.sendRequest}
        </Form.SubmitButton>
      </Form>
    </Stack>
  );
};

const useSendFriendRequestForm = (onRequestSent: () => void) => {
  const navigate = useNavigate();

  const methods = useForm<SendFriendRequest>({
    resolver: zodResolver(sendFriendRequestSchema),
    defaultValues: {
      username: "",
    },
  });

  const { mutate, isPending } = useSendFriendRequest();

  const onSubmit = (data: SendFriendRequest) => {
    mutate(data, {
      onSuccess: (response, variables) => {
        onRequestSent();
        methods.reset();

        const { channel, membership } = response;
        const isNewFriend = Boolean(channel && membership);
        const label = isNewFriend
          ? labels.acceptedIncomingRequest
          : labels.sentRequest;

        toast.success(label(response.peerUser?.username ?? variables.username));

        if (isNewFriend && response.channel) {
          navigate({
            to: `${paths.me}/${response.channel.id}`,
          });
        }
      },
      onError: (err) => {
        handleAipFieldViolations(err, methods);
      },
    });
  };

  return {
    methods,
    onSubmit,
    isPending,
  };
};
