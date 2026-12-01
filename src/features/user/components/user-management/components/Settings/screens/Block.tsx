import DoDisturbIcon from "@mui/icons-material/DoDisturb";
import { type User } from "@/bonfire-sdk";
import { Avatar } from "@/features/components";
import { Section, SubSection } from "../components";
import { Button, Typography, Stack } from "@mui/material";
import { useDeleteRelation } from "@/features/relation";
import { useUserStore } from "@/features/user/store";
import { useMemo } from "react";

const labels = {
  block: "Block",
  blockedAccounts: "Blocked accounts",
  account: "account",
  accounts: "accounts",
  unblock: "Unblock",
};

export const Block = ({ blockIds }: { blockIds: string[] }) => {
  const users = useUserStore((state) => state.users);

  const blockedUsers = useMemo(
    () => resolveUsers(blockIds, users),
    [blockIds, users],
  );

  return (
    <Section title={labels.block}>
      <SubSection
        title={labels.blockedAccounts}
        subtitle={formatAccounts(blockIds.length)}
        icon={<DoDisturbIcon />}
      >
        {blockedUsers.map((user) => (
          <BlockedUser key={`blocked-user-${user.username}`} user={user} />
        ))}
      </SubSection>
    </Section>
  );
};

const BlockedUser = ({ user, ...props }: { user: User }) => {
  const remove = useDeleteRelation();

  const handleUnblock = () => {
    remove.mutate(user.id);
  };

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
      {...props}
    >
      <Stack direction="row" sx={{ gap: 1, alignItems: "center" }}>
        <Avatar
          username={user.username}
          bgColor={user.bannerColor}
          size="sm"
        ></Avatar>
        <Stack>
          <Typography sx={{ fontWeight: "500" }}>{user.displayName}</Typography>
          <Typography variant="caption">{user.username}</Typography>
        </Stack>
      </Stack>
      <Button
        variant="outlined"
        onClick={handleUnblock}
        disabled={remove.isPending}
      >
        {labels.unblock}
      </Button>
    </Stack>
  );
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

const formatAccounts = (num: number): string => {
  const label = num === 1 ? labels.account : labels.accounts;
  return `${num} ${label}`;
};
