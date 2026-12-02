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
import { Link, useLocation, useParams } from "@tanstack/react-router";
import {
  Alert,
  alpha,
  Box,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EmojiPeopleIcon from "@mui/icons-material/EmojiPeople";
import { useShallow } from "zustand/react/shallow";
import { useAuthStore } from "@/features/auth";
import { useChannelStore } from "../store";
import { useUserStore } from "@/features/user";
import { Avatar } from "@/features/components";
import {
  useContextMenu,
  VirtualList,
  type ContextMenuPosition,
} from "@/components";
import {
  presences,
  type Channel,
  type Member,
  type Presence,
  type User,
} from "@/bonfire-sdk";
import { paths } from "@/constants";
import {
  BlockUserMenuItem,
  CopyIdMenuItem,
  MenuDivider,
  MenuItemText,
  RemoveRelationMenuItem,
} from "../@me";
import FmdGoodIcon from "@mui/icons-material/FmdGood";

// Adjust these import paths to match where useContextMenu and the shared menu items live in your codebase:
// import { useContextMenu, type ContextMenuPosition } from "@/hooks";
// import {
//   BlockUserMenuItem,
//   CopyIdMenuItem,
//   MenuDivider,
//   MenuItemText,
//   RemoveRelationMenuItem,
// } from "@/pages/me";

const labels = {
  friends: "Friends",
  noFriends: "No friends? No problem!",
  addFriendsToChat: "No visible channels",
  sendFriendRequest: "Send friend request",
  findOrStart: "Find or start a conversation",
  directMessages: "Direct Messages",
  createMessage: "Create Message",
  profile: "Profile",
  message: "Message",
} as const;

const DM_ROW_ESTIMATE_SIZE = 44;

export interface ChannelMemberEntry {
  user: User;
  presence: Presence;
}

export interface DirectMessageData {
  channel: Channel;
  membership: Member;
  members: ChannelMemberEntry[];
}

interface DirectMessageContextMenuTarget {
  channelId: string;
  userId: string;
  channelPath: string;
}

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

export const SideBar = () => {
  const containerRef = useRef<HTMLDivElement>(null);

  const pathname = useLocation({
    select: (location) => location.pathname,
  });
  const isFriendsActive = pathname === paths.me;

  return (
    <Stack
      sx={{
        height: "100%",
        minHeight: 0,
        borderWidth: "1px",
        borderLeftStyle: "solid",
        borderTopStyle: "solid",
        borderColor: "divider",
        bgcolor: "background.paper",
        width: 350,
      }}
    >
      <Stack
        sx={{
          p: (t) => t.tokens.spacing.group,
          borderWidth: "1px",
          borderBottomStyle: "solid",
          borderColor: "divider",
        }}
      >
        <SearchButton />
      </Stack>
      <Box
        ref={containerRef}
        sx={{
          flex: 1,
          minHeight: 0,
          overflow: "auto",
          // Leave room for the overlaid UserManagement bar in Layout.
          pb: 9,
          "& > :not(:last-of-type)": {
            borderWidth: "1px",
            borderBottomStyle: "solid",
            borderColor: "divider",
          },
        }}
      >
        <SidebarItem>
          <Button
            component={Link}
            to={paths.me}
            startIcon={<EmojiPeopleIcon />}
            disabled={isFriendsActive}
            sx={{ justifyContent: "start" }}
          >
            {labels.friends}
          </Button>
        </SidebarItem>
        <SidebarItem>
          <DirectMessages containerRef={containerRef} />
        </SidebarItem>
      </Box>
    </Stack>
  );
};

interface SidebarItemProps {
  children: ReactNode;
}

const SidebarItem = ({ children }: SidebarItemProps) => {
  return (
    <Stack
      sx={{
        p: (t) => t.tokens.spacing.group,
      }}
    >
      {children}
    </Stack>
  );
};

interface DirectMessagesButtonProps {
  channelId: string;
  onOpenContextMenu: (
    target: DirectMessageContextMenuTarget,
    event: MouseEvent<HTMLElement>,
  ) => void;
}

const DirectMessagesButton = memo(
  ({ channelId, onOpenContextMenu }: DirectMessagesButtonProps) => {
    const { channelId: activeChannelId } = useParams({ strict: false });

    const channel = useChannelStore((state) => state.channels[channelId]);
    const memberIds = useChannelStore(
      (state) => state.channelMemberIds[channelId],
    );
    const membership = useAuthStore(
      (state) => state.channelMemberships[channelId],
    );

    const peerIds = useMemo(() => {
      if (!memberIds || !membership) return [];
      return memberIds.filter((id) => id !== membership.userId);
    }, [memberIds, membership]);

    const users = useUserStore((state) => state.users);
    const userPresences = useUserStore((state) => state.userPresences);

    const members = useMemo<ChannelMemberEntry[]>(() => {
      const result: ChannelMemberEntry[] = [];
      for (const peerId of peerIds) {
        const user = users[peerId];
        if (user) {
          result.push({
            user,
            presence: userPresences[peerId] ?? presences.offline,
          });
        }
      }
      return result;
    }, [peerIds, users, userPresences]);

    if (!channel || !membership) return null;

    const dmMember = members[0];
    if (!dmMember) return null;

    const isActive = activeChannelId === channel.id;
    const channelPath = `${paths.me}/${channel.id}`;

    const handleContextMenu = (event: MouseEvent<HTMLElement>) => {
      onOpenContextMenu(
        {
          channelId: channel.id,
          userId: dmMember.user.id,
          channelPath,
        },
        event,
      );
    };

    return (
      <Box sx={{ position: "relative", width: "100%", py: 0.25 }}>
        {membership.mentionCount > 0 && (
          <Box
            sx={{
              backgroundColor: (t) => t.palette.primary.main,
              width: "6px",
              height: "12px",
              borderRadius: "0 12px 12px 0",
              position: "absolute",
              top: "50%",
              left: -9,
              transform: "translateY(-50%)",
            }}
          />
        )}
        <Button
          component={Link}
          to={channelPath}
          onContextMenu={handleContextMenu}
          sx={(theme) => ({
            justifyContent: "start",
            width: "100%",
            ...(isActive && {
              backgroundColor: alpha(theme.palette.primary.main, 0.14),
              "&:hover": {
                backgroundColor: alpha(theme.palette.primary.main, 0.22),
              },
            }),
          })}
        >
          <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
            <Avatar
              username={dmMember.user.username}
              bgColor={dmMember.user.bannerColor}
              presence={dmMember.presence}
            />
            <Stack>
              <Typography
                sx={{ fontWeight: membership.mentionCount > 0 ? 700 : 500 }}
              >
                {dmMember.user.displayName}
              </Typography>
            </Stack>
          </Stack>
        </Button>
        {/* TODO: Add close button */}
      </Box>
    );
  },
);

const DirectMessageMenu = ({
  id,
  open,
  position,
  target,
  onClose,
}: {
  id: string;
  open: boolean;
  position: ContextMenuPosition | undefined;
  target: DirectMessageContextMenuTarget | null;
  onClose: () => void;
}) => {
  if (!target) return null;

  return (
    <Menu
      id={id}
      open={open}
      onClose={onClose}
      anchorReference="anchorPosition"
      anchorPosition={position}
    >
      <MenuItem>
        <MenuItemText>Mark As Read</MenuItemText>
      </MenuItem>
      <MenuDivider />
      <MenuItem>
        <Stack direction="row" sx={{ gap: 1, alignItems: "center" }}>
          <FmdGoodIcon fontSize="small" />
          <MenuItemText>Pin</MenuItemText>
        </Stack>
      </MenuItem>
      <MenuDivider />
      <MenuItem onClick={onClose}>
        <MenuItemText>{labels.profile}</MenuItemText>
      </MenuItem>
      <MenuItem onClick={onClose}>
        <MenuItemText>Close DM</MenuItemText>
      </MenuItem>
      <MenuDivider />
      <RemoveRelationMenuItem userId={target.userId} onSuccess={onClose} />
      <BlockUserMenuItem userId={target.userId} onSuccess={onClose} />
      <MenuDivider />
      <MenuItem onClick={onClose}>
        <MenuItemText>{"Mute korra >"}</MenuItemText>
      </MenuItem>
      <MenuDivider />
      <CopyIdMenuItem resourceId={target.userId} onCopy={onClose} />
      <CopyIdMenuItem
        resourceId={target.userId}
        onCopy={onClose}
        label="Copy Channel ID"
      />
    </Menu>
  );
};

const SearchButton = () => {
  return (
    <Button variant="contained" size="small">
      {labels.findOrStart}
    </Button>
  );
};

const DirectMessagesHeader = ({
  hasSidebarIds,
}: {
  hasSidebarIds: boolean;
}) => {
  return (
    <Stack
      direction="row"
      sx={{ alignItems: "center", justifyContent: "space-between" }}
    >
      <Typography variant="body2" sx={{ fontWeight: 500 }}>
        {labels.directMessages}
      </Typography>
      {hasSidebarIds && (
        <Tooltip placement="top" title={labels.createMessage}>
          <IconButton>
            <AddIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Stack>
  );
};

const DirectMessages = ({
  containerRef,
}: {
  containerRef: RefObject<HTMLDivElement | null>;
}) => {
  const sidebarIds = useAuthStore((state) => state.sidebarIds);

  const validChannelIds = useChannelStore(
    useShallow((state) =>
      sidebarIds.filter((id) => Boolean(state.channels[id])),
    ),
  );

  const hasSidebarIds = sidebarIds.length > 0;
  const hasMatchingChannels = validChannelIds.length > 0;

  const listWrapRef = useRef<HTMLDivElement>(null);
  const scrollMargin = useSectionScrollMargin(listWrapRef, containerRef, [
    validChannelIds.length,
    hasSidebarIds,
    hasMatchingChannels,
  ]);

  const [activeMenuTarget, setActiveMenuTarget] =
    useState<DirectMessageContextMenuTarget | null>(null);

  const handleCloseMenuCallback = useCallback(() => {
    setActiveMenuTarget(null);
  }, []);

  const { menuId, open, position, handleOpen, handleClose } = useContextMenu({
    onClose: handleCloseMenuCallback,
  });

  const handleOpenContextMenu = useCallback(
    (
      target: DirectMessageContextMenuTarget,
      event: MouseEvent<HTMLElement>,
    ) => {
      setActiveMenuTarget(target);
      handleOpen(event);
    },
    [handleOpen],
  );

  const renderDirectMessageItem = useCallback(
    (channelId: string) => (
      <DirectMessagesButton
        key={channelId}
        channelId={channelId}
        onOpenContextMenu={handleOpenContextMenu}
      />
    ),
    [handleOpenContextMenu],
  );

  return (
    <Stack sx={{ gap: (t) => t.tokens.spacing.tight }}>
      <DirectMessagesHeader hasSidebarIds={hasSidebarIds} />
      {!hasSidebarIds || !hasMatchingChannels ? (
        <Alert severity="info" sx={{ mt: 1 }}>
          {labels.addFriendsToChat}
        </Alert>
      ) : (
        <Box ref={listWrapRef}>
          <VirtualList
            items={validChannelIds}
            estimateSize={DM_ROW_ESTIMATE_SIZE}
            scrollMargin={scrollMargin}
            containerRef={containerRef}
            renderItem={renderDirectMessageItem}
          />
        </Box>
      )}

      <DirectMessageMenu
        id={menuId}
        open={open}
        position={position}
        target={activeMenuTarget}
        onClose={handleClose}
      />
    </Stack>
  );
};
