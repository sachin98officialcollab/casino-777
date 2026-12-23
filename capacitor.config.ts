import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.sachin98officialcollab.casino777",
  appName: "Casino 777",
  webDir: "capacitor-www",
  server: {
    url: "https://YOUR-VERCEL-DOMAIN.vercel.app",
    androidScheme: "https",
  },
};

export default config;
