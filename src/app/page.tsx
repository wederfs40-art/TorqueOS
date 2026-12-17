"use client";

import React, { useState } from "react";
import { AppShell, type ActiveModule } from "@/components/layout/AppShell";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { DashboardGarageModule } from "@/components/modules/DashboardGarageModule";
import { OsListModule } from "@/components/modules/OsListModule";
import { OsEditorModule } from "@/components/modules/OsEditorModule";
import { ClientsVehiclesModule } from "@/components/modules/ClientsVehiclesModule";
import { ScheduleFinanceModule } from "@/components/modules/ScheduleFinanceModule";
import { RetaguardaModule } from "@/components/modules/RetaguardaModule";
import { SaasAdminModule } from "@/components/modules/SaasAdminModule";
import { EncyclopediaModule } from "@/components/modules/EncyclopediaModule";
import { Obd2ScannerModule } from "@/components/modules/Obd2ScannerModule";
import { CatalogModule } from "@/components/modules/CatalogModule";

export default function HomePage() {
  const { ready } = useTorqueOS();
  const [activeModule, setActiveModule] = useState<ActiveModule>("visao_geral");
  const [editingOsId, setEditingOsId] = useState<string | null>(null);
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
      {activeModule === "visao_geral" && (
        <DashboardGarageModule
          onGoToOrders={() => setActiveModule("patio")}
          onNewOrder={() => {
            setEditingOsId(null);
            setActiveModule("os_editor");
          }}
          onGoToInventory={() => setActiveModule("retaguarda")}
        />
      )}
      {activeModule === "patio" && (
        <OsListModule
          onNewOs={() => {
            setEditingOsId(null);
            setActiveModule("os_editor");
          }}
          onEditOs={(osId) => {
            setEditingOsId(osId);
            setActiveModule("os_editor");
          }}
        />
      )}
      {activeModule === "os_editor" && (
        <OsEditorModule
          osId={editingOsId}
          onBackToList={() => setActiveModule("patio")}
        />
      )}
      {activeModule === "clients_vehicles" && <ClientsVehiclesModule />}
      {activeModule === "schedule_finance" && <ScheduleFinanceModule />}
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
      {activeModule === "retaguarda" && <RetaguardaModule initialTab="estoque" />}
      {activeModule === "saas_admin" && <SaasAdminModule />}
    </AppShell>
  );
}
