import { useMemo } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { Avatar, Header } from "@/features/components";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import {
  ButtonBase,
  Stack,
  Tooltip,
  Typography,
  Box,
  useTheme,
  Dialog,
  IconButton,
  Menu,
} from "@mui/material";
import { useChannelStore } from "../store";
import { useUserStore } from "@/features/user";
import { useMe } from "@/features/auth";
import type { Presence, User } from "@/bonfire-sdk";
import { format } from "date-fns";
import { useDialog, useMenu } from "@/components";
import {
  BlockUserMenuItem,
  RemoveRelationMenuItem,
  CopyIdMenuItem,
  MenuDivider,
  AddFriendMenuItem,
} from "./MePage";
import { useRelationStore } from "@/features/relation";

const routeApi = getRouteApi("/_auth/channels/@me/$channelId");

export function ChannelPage() {
  const { channelId } = routeApi.useParams();
  const me = useMe();

  const channelMemberIds = useChannelStore((state) => state.channelMemberIds);
  const users = useUserStore((state) => state.users);
  const userPresences = useUserStore((state) => state.userPresences);

  const peerId = useMemo(() => {
    const memberIds = channelMemberIds[channelId] ?? [];
    return memberIds.find((id) => id !== me?.id) ?? memberIds[0];
  }, [channelMemberIds, channelId, me?.id]);

  const peer = useMemo(() => {
    if (!peerId) {
      return { user: undefined, presence: undefined };
    }

    return {
      user: users[peerId],
      presence: userPresences[peerId],
    };
  }, [peerId, users, userPresences]);

  const userProfile = useDialog();

  return (
    <Stack sx={{ height: "100%", minHeight: 0 }}>
      <Header>
        {peer.user ? (
          <Tooltip arrow placement="bottom" title={peer.user.username}>
            <ButtonBase
              onClick={userProfile.handleOpen}
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 1,
                px: 1,
                py: 0.5,
                borderRadius: 1,
                width: "fit-content",
              }}
            >
              <Avatar
                username={peer.user.username}
                bgColor={peer.user.bannerColor}
                presence={peer.presence}
                size="sm"
              />
              <Typography sx={{ fontWeight: 500 }}>
                {peer.user.displayName}
              </Typography>
            </ButtonBase>
          </Tooltip>
        ) : (
          <Typography variant="body2" color="text.secondary">
            Unknown User
          </Typography>
        )}
      </Header>
      {peer.user && peer.presence && (
        <Dialog
          onClose={userProfile.handleClose}
          open={userProfile.open}
          slotProps={{
            paper: {
              sx: {
                maxWidth: 450,
                width: "100%",
              },
            },
          }}
        >
          <UserProfile user={peer.user} presence={peer.presence} />
        </Dialog>
      )}
    </Stack>
  );
}

const labels = {
  memberSince: "Member Since",
  friendsSince: "Friends Since",
  bio: "Bio",
  more: "More",
  removeFriend: "Remove Friend",
  ignoreFriendRequest: "Ignore Friend Request",
  unblockUser: "Unblock User",
};

const UserProfile = ({
  user,
  presence,
}: {
  user: User;
  presence: Presence;
}) => {
  const menu = useMenu<HTMLButtonElement>();
  const theme = useTheme();
  const bgColor = user.bannerColor ?? theme.palette.primary.main;
  const createdAtString = format(user.createdAt, "MMM d, yyyy");

  return (
    <>
      <Stack sx={{ gap: 2 }}>
        <Box sx={{ px: 2, pt: 5, position: "relative" }}>
          <Box
            sx={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "70%",
              bgcolor: bgColor,
            }}
          ></Box>

          <Avatar
            src={user.avatarUrl}
            username={user.username}
            presence={presence}
            size="xl"
            bgColor={bgColor}
          />
        </Box>

        <Stack sx={{ px: 2, gap: 2, pb: 2 }}>
          <Stack
            direction="row"
            sx={{ alignItems: "center", justifyContent: "space-between" }}
          >
            <Stack>
              <Typography variant="h6" sx={{ fontWeight: 500 }}>
                {user.displayName}
              </Typography>
              <Typography variant="body2">{user.displayName}</Typography>
            </Stack>
            <Box>
              <Tooltip arrow placement="top" title={labels.more}>
                <IconButton onClick={menu.handleOpen}>
                  <MoreHorizIcon aria-label={labels.more} />
                </IconButton>
              </Tooltip>
            </Box>
          </Stack>
          <Stack>
            <Typography variant="body2">{labels.memberSince}</Typography>
            <Typography>{createdAtString}</Typography>
          </Stack>
          {user.bio && (
            <Stack>
              <Typography variant="body2">{labels.bio}</Typography>
              <Typography>{user.bio}</Typography>
            </Stack>
          )}
        </Stack>
      </Stack>

      <MoreMenu
        id={menu.menuId}
        anchorEl={menu.anchorEl}
        open={menu.open}
        userId={user.id}
        username={user.username}
        handleClose={menu.handleClose}
      />
    </>
  );
};

const MoreMenu = ({
  id,
  anchorEl,
  open,
  userId,
  username,
  handleClose,
}: {
  id: string;
  anchorEl: HTMLElement | null;
  open: boolean;
  userId: string;
  username: string;
  handleClose: () => void;
}) => {
  const friendIds = useRelationStore((state) => state.friendIds);
  const outgoingBlockIds = useRelationStore((state) => state.outgoingBlockIds);
  const outgoingPendingIds = useRelationStore(
    (state) => state.outgoingPendingIds,
  );
  const incomingPendingIds = useRelationStore(
    (state) => state.incomingPendingIds,
  );
  const isFriend = useMemo(() => {
    return friendIds.includes(userId);
  }, [friendIds, userId]);
  const isBlocked = useMemo(() => {
    return outgoingBlockIds.includes(userId);
  }, [outgoingBlockIds, userId]);
  const isPending = useMemo(() => {
    return (
      outgoingPendingIds.includes(userId) || incomingPendingIds.includes(userId)
    );
  }, [outgoingPendingIds, incomingPendingIds, userId]);

  const isRelation = isFriend || isPending || isBlocked;
  let removeCopy = labels.removeFriend;

  if (isPending) {
    removeCopy = labels.ignoreFriendRequest;
  } else if (isBlocked) {
    removeCopy = labels.unblockUser;
  }

  return (
    <Menu id={id} anchorEl={anchorEl} open={open} onClose={handleClose}>
      {!isRelation && (
        <AddFriendMenuItem username={username} onSuccess={handleClose} />
      )}
      {isRelation && (
        <RemoveRelationMenuItem
          userId={userId}
          onSuccess={handleClose}
          label={removeCopy}
        />
      )}
      {!isBlocked && (
        <BlockUserMenuItem userId={userId} onSuccess={handleClose} />
      )}
      {(isRelation || !isBlocked) && <MenuDivider />}
      <CopyIdMenuItem resourceId={userId} onCopy={handleClose} />
    </Menu>
  );
};
