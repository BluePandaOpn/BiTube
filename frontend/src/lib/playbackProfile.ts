export interface PlaybackProfile {
  isMobile: boolean;
  saveData: boolean;
  isSlowNetwork: boolean;
  isLowPowerDevice: boolean;
  canHover: boolean;
  isConstrained: boolean;
  autoQuality: "1080p" | "720p" | "480p";
}

type NetworkInfo = {
  saveData?: boolean;
  effectiveType?: string;
};

export function resolvePlaybackProfile(): PlaybackProfile {
  const nav = navigator as Navigator & {
    connection?: NetworkInfo;
    mozConnection?: NetworkInfo;
    webkitConnection?: NetworkInfo;
    deviceMemory?: number;
  };

  const connection = nav.connection || nav.mozConnection || nav.webkitConnection;
  const effectiveType = String(connection?.effectiveType || "").toLowerCase();
  const saveData = Boolean(connection?.saveData);
  const isSlowNetwork = effectiveType.includes("2g") || effectiveType === "slow-2g" || effectiveType === "3g";
  const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const deviceMemory = Number(nav.deviceMemory || 8);
  const cpuCores = Number(navigator.hardwareConcurrency || 8);
  const isLowPowerDevice = deviceMemory <= 4 || cpuCores <= 4;
  const canHover = typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;
  const isConstrained = saveData || isSlowNetwork || isLowPowerDevice;

  let autoQuality: "1080p" | "720p" | "480p" = "1080p";
  if (saveData || effectiveType.includes("2g")) autoQuality = "480p";
  else if (isSlowNetwork || isLowPowerDevice || isMobile) autoQuality = "720p";

  return {
    isMobile,
    saveData,
    isSlowNetwork,
    isLowPowerDevice,
    canHover,
    isConstrained,
    autoQuality
  };
}
