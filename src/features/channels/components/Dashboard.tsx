import { Stack } from "@mui/material";
import type { ReactNode } from "react";

export const Dashboard = ({ children }: { children: ReactNode }) => {
  return (
    <Stack
      sx={{
        border: "inherit",
        borderWidth: "1px",
        borderTopStyle: "solid",
        borderColor: "divider",
        flex: 1,
        minWidth: 0,
        minHeight: 0,
      }}
    >
      {children}
    </Stack>
  );
};
