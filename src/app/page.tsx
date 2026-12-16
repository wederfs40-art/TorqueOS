"use client";

import React, { useState } from "react";
import { AppShell, type ActiveModule } from "@/components/layout/AppShell";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { ServiceOrdersModule } from "@/components/modules/ServiceOrdersModule";
import { ChecklistModule } from "@/components/modules/ChecklistModule";
import { SaasAdminModule } from "@/components/modules/SaasAdminModule";
import { EncyclopediaModule } from "@/components/modules/EncyclopediaModule";
import { Obd2ScannerModule } from "@/components/modules/Obd2ScannerModule";
import { CatalogModule } from "@/components/modules/CatalogModule";
import { InventoryFinanceModule } from "@/components/modules/InventoryFinanceModule";

export default function HomePage() {
  const { ready } = useTorqueOS();
  const [activeModule, setActiveModule] = useState<ActiveModule>("kanban");
  const [dtcContext, setDtcContext] = useState<string>("");

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0F1115] text-[#F1F5F9]">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#F59E0B] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-[#94A3B8]">
            Inicializando banco local do TorqueOS...
          </p>
        </div>
      </div>
    );
  }

  return (
    <AppShell activeModule={activeModule} onSelectModule={setActiveModule}>
      {activeModule === "kanban" && (
        <ServiceOrdersModule
          onOpenEncyclopedia={(model) => {
            setDtcContext(model);
            setActiveModule("encyclopedia");
          }}
          onOpenScanner={() => setActiveModule("obd2")}
        />
      )}
      {activeModule === "checklist" && <ChecklistModule />}
      {activeModule === "encyclopedia" && (
        <EncyclopediaModule initialDtcContext={dtcContext} />
      )}
      {activeModule === "obd2" && (
        <Obd2ScannerModule
          onSendToGemini={(summary) => {
            setDtcContext(summary);
            setActiveModule("encyclopedia");
          }}
        />
      )}
      {activeModule === "catalog" && <CatalogModule />}
      {activeModule === "inventory_finance" && <InventoryFinanceModule />}
      {activeModule === "saas_admin" && <SaasAdminModule />}
    </AppShell>
  );
}
