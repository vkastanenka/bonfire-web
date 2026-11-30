import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import { Box } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { type RouterContext } from "@/app";
import { theme } from "@/theme";
import { restoreSession } from "@/features/auth";
import { useEffect } from "react";

const AppLayout = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      if (shouldBlockContextMenu(e)) {
        e.preventDefault();
      }
    };

    document.addEventListener("contextmenu", handleContextMenu);
    return () => document.removeEventListener("contextmenu", handleContextMenu);
  }, []);

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        width: "100vw",
        overflowX: "hidden",
      }}
    >
      <Box component="main" sx={{ flexGrow: 1 }}>
        {children}
      </Box>
    </Box>
  );
};

export const RootLayout = () => (
  <ThemeProvider theme={theme}>
    <CssBaseline />
    <AppLayout>
      <Outlet />
    </AppLayout>
    {/* <TanStackRouterDevtools /> */}
  </ThemeProvider>
);

let hasRestored = false;

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: async () => {
    if (hasRestored) return;
    hasRestored = true;
    await restoreSession();
  },
  pendingComponent: () => <div>Restoring Session...</div>,
  component: RootLayout,
});

const shouldBlockContextMenu = (e: MouseEvent): boolean => {
  if (import.meta.env.DEV && e.shiftKey) {
    return false;
  }

  return true;
};
