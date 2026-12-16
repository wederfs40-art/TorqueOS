import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "br.com.torqueos.app",
  appName: "TorqueOS",
  webDir: "out",
  server: {
    androidScheme: "https",
  },
};

export default config;
