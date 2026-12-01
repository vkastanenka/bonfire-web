import { useMemo } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { Avatar, Header } from "@/features/components";
import { ButtonBase, Stack, Tooltip, Typography } from "@mui/material";
import { useChannelStore } from "../store";
import { useUserStore } from "@/features/user";
import { useMe } from "@/features/auth";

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

  return (
    <Stack sx={{ height: "100%", minHeight: 0 }}>
      <Header>
        {peer.user ? (
          <Tooltip arrow placement="bottom" title={peer.user.username}>
            <ButtonBase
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
      Viewing DM channel: {channelId}
    </Stack>
  );
}
