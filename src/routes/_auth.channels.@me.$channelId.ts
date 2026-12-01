import { createFileRoute } from "@tanstack/react-router";
import { ChannelPage } from "@/features";

export const Route = createFileRoute("/_auth/channels/@me/$channelId")({
  component: ChannelPage,
});
