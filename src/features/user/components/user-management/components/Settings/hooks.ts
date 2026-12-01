import { useState } from "react";
import { useListValidSessions } from "@/features/auth";
import { useDialog } from "@/components";
import { type ScreenLabelKey } from "./constants";
import { useRelationStore } from "@/features/relation";

export const useSettings = ({
  sessionQueryEnabled,
}: {
  sessionQueryEnabled: boolean;
}) => {
  const { data: sessions, isPending: sessionsIsPending } = useListValidSessions(
    {
      enabled: sessionQueryEnabled,
    },
  );

  const outgoingBlockIds = useRelationStore((state) => state.outgoingBlockIds);

  const [screen, setScreen] = useState<ScreenLabelKey | undefined>(undefined);

  const navigate = {
    home: () => {
      setScreen(undefined);
    },
    devices: () => {
      setScreen("devices");
    },
    block: () => {
      setScreen("block");
    },
  };

  const username = useDialog();
  const email = useDialog();
  const updatePassword = useDialog();
  const disableAccount = useDialog();
  const deleteAccount = useDialog();

  const dialogs = {
    username,
    email,
    updatePassword,
    disableAccount,
    deleteAccount,
  };

  return {
    screen,
    sessions,
    sessionsIsPending,
    outgoingBlockIds,
    navigate,
    dialogs,
  };
};
