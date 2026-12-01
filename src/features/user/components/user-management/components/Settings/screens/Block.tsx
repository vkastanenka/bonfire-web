import { memo, useCallback, useMemo, useRef } from "react";
import DoDisturbIcon from "@mui/icons-material/DoDisturb";
import { Box, Button, Stack, Typography } from "@mui/material";
import { type User } from "@/bonfire-sdk";
import { VirtualList } from "@/components";
import { Avatar } from "@/features/components";
import { useDeleteRelation } from "@/features/relation";
import { useUserStore } from "@/features/user/store";
import { Section, SubSection } from "../components";

const labels = {
  block: "Block",
  blockedAccounts: "Blocked accounts",
  account: "account",
  accounts: "accounts",
  unblock: "Unblock",
} as const;

const BLOCKED_ROW_ESTIMATE_SIZE = 61;
const BLOCKED_LIST_MAX_HEIGHT = 360;

export const Block = ({ blockIds }: { blockIds: string[] }) => {
  const users = useUserStore((state) => state.users);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const { mutate: mutateDelete, isPending } = useDeleteRelation();

  const blockedUsers = useMemo(
    () => resolveUsers(blockIds, users),
    [blockIds, users],
  );

  const handleUnblock = useCallback(
    (userId: string) => {
      mutateDelete(userId);
    },
    [mutateDelete],
  );

  const renderBlockedUser = useCallback(
    (user: User, index: number) => (
      <BlockedUser
        key={`blocked-user-${user.id}-${index}`}
        user={user}
        onUnblock={handleUnblock}
        disabled={isPending}
      />
    ),
    [handleUnblock, isPending],
  );

  return (
    <Section title={labels.block}>
      <SubSection
        title={labels.blockedAccounts}
        subtitle={formatAccounts(blockedUsers.length)}
        icon={<DoDisturbIcon />}
      >
        {blockedUsers.length > 0 && (
          <Box
            ref={scrollContainerRef}
            sx={{
              maxHeight: BLOCKED_LIST_MAX_HEIGHT,
              overflow: "auto",
              width: "100%",
            }}
          >
            <VirtualList
              items={blockedUsers}
              estimateSize={BLOCKED_ROW_ESTIMATE_SIZE}
              containerRef={scrollContainerRef}
              renderItem={renderBlockedUser}
            />
          </Box>
        )}
      </SubSection>
    </Section>
  );
};

interface BlockedUserProps {
  user: User;
  onUnblock: (userId: string) => void;
  disabled: boolean;
}

const BlockedUser = memo(({ user, onUnblock, disabled }: BlockedUserProps) => {
  return (
    <Stack
      direction="row"
      sx={{
        p: 1,
        borderRadius: 2,
        borderTop: (theme) => `1px solid ${theme.palette.divider}`,
        justifyContent: "space-between",
        alignItems: "center",
      }}
    >
      <Stack direction="row" sx={{ gap: 1, alignItems: "center" }}>
        <Avatar username={user.username} bgColor={user.bannerColor} size="sm" />
        <Stack>
          <Typography sx={{ fontWeight: 500 }}>{user.displayName}</Typography>
          <Typography variant="caption">{user.username}</Typography>
        </Stack>
      </Stack>
      <Button
        variant="outlined"
        onClick={() => onUnblock(user.id)}
        disabled={disabled}
      >
        {labels.unblock}
      </Button>
    </Stack>
  );
});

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

const formatAccounts = (num: number): string => {
  const label = num === 1 ? labels.account : labels.accounts;
  return `${num} ${label}`;
};
