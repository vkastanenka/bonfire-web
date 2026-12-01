// features/channels/ChannelPage.tsx
import { getRouteApi } from "@tanstack/react-router";

// Optional: avoids importing Route directly in feature code if you prefer
const routeApi = getRouteApi("/_auth/channels/@me/$channelId");

export function ChannelPage() {
  const { channelId } = routeApi.useParams();

  return <div>Viewing DM channel: {channelId}</div>;
}
