export const labels = {
  loggedInDevices: "Logged-in Devices",
  block: "Block",
} as const;

export const screenLabels = {
  devices: labels.loggedInDevices,
  block: labels.block,
} as const;

export type ScreenLabelKey = keyof typeof screenLabels;
