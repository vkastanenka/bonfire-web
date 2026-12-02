import { Box, Stack } from "@mui/material";
import { Dashboard, Nav, SideBar } from ".";
import { UserManagement } from "@/features/user";
import type { ReactNode } from "react";

export const Layout = ({ children }: { children: ReactNode }) => {
  return (
    <Stack sx={{ height: "100dvh", overflow: "hidden" }}>
      <Nav />
      <Stack direction="row" sx={{ flex: 1, minHeight: 0 }}>
        <Stack
          direction="row"
          sx={{
            height: "100%",
            boxShadow: 1,
            position: "relative",
          }}
        >
          <SideBar />
          <Box sx={{ position: "absolute", bottom: 8, left: 16, right: 16 }}>
            <UserManagement />
          </Box>
        </Stack>
        <Dashboard>{children}</Dashboard>
      </Stack>
    </Stack>
  );
};
