export interface PlatformConfig {
  brand: string;
  version: string;
  visualMode: string;
  sections: string[];
  categories: string[];
  featureFlags: Record<string, boolean>;
}
