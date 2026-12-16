"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { db, getPendingSyncCount } from "@/lib/db/dexie";
import { seedDatabaseIfEmpty, DEMO_TENANT_ID } from "@/lib/db/seeds";
import type { Tenant, SaasPlan, FeatureFlags } from "@/types/torqueos";

interface TorqueOSContextValue {
  ready: boolean;
  theme: "dark" | "light";
  toggleTheme: () => void;
  isOnline: boolean;
  pendingSyncCount: number;
  activeTenant: Tenant | null;
  activePlan: SaasPlan | null;
  features: FeatureFlags;
  refreshContext: () => Promise<void>;
}

const DEFAULT_FEATURES: FeatureFlags = {
  kanbanOs: true,
  visualChecklist: true,
  partsCatalog: true,
  nfeXmlImport: true,
  technicalEncyclopedia: true,
  geminiAiCopilot: true,
  obd2Scanner: true,
  udsServiceFunctions: true,
  crmPreventive: true,
  whiteLabel: true,
};

const TorqueOSContext = createContext<TorqueOSContextValue>({
  ready: false,
  theme: "dark",
  toggleTheme: () => {},
  isOnline: true,
  pendingSyncCount: 0,
  activeTenant: null,
  activePlan: null,
  features: DEFAULT_FEATURES,
  refreshContext: async () => {},
});

export function TorqueOSProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [activeTenant, setActiveTenant] = useState<Tenant | null>(null);
  const [activePlan, setActivePlan] = useState<SaasPlan | null>(null);

  const refreshContext = useCallback(async () => {
    await seedDatabaseIfEmpty();
    const tenant = (await db.tenants.get(DEMO_TENANT_ID)) || (await db.tenants.toCollection().first()) || null;
    setActiveTenant(tenant);

    if (tenant) {
      const plan = (await db.saasPlans.get(tenant.planId)) || null;
      setActivePlan(plan);
      const count = await getPendingSyncCount(tenant.id);
      setPendingSyncCount(count);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    refreshContext();
  }, [refreshContext]);

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
      root.classList.remove("light");
    } else {
      root.classList.add("light");
      root.classList.remove("dark");
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const features = activePlan?.features ?? DEFAULT_FEATURES;

  return (
    <TorqueOSContext.Provider
      value={{
        ready,
        theme,
        toggleTheme,
        isOnline,
        pendingSyncCount,
        activeTenant,
        activePlan,
        features,
        refreshContext,
      }}
    >
      {children}
    </TorqueOSContext.Provider>
  );
}

export function useTorqueOS() {
  return useContext(TorqueOSContext);
}
