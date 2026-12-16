"use client";

import React, { useState } from "react";
import { AppShell, type ActiveModule } from "@/components/layout/AppShell";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { KanbanModule } from "@/components/modules/KanbanModule";
import { ChecklistModule } from "@/components/modules/ChecklistModule";
import { SaasAdminModule } from "@/components/modules/SaasAdminModule";
import { EncyclopediaModule } from "@/components/modules/EncyclopediaModule";
import { Obd2ScannerModule } from "@/components/modules/Obd2ScannerModule";

export default function HomePage() {
  const { ready } = useTorqueOS();
  const [activeModule, setActiveModule] = useState<ActiveModule>("kanban");
  const [dtcContext, setDtcContext] = useState<string>("");

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0F172A] text-[#F8FAFC]">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#F59E0B] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-[#94A3B8]">
            Inicializando banco offline-first TorqueOS...
          </p>
        </div>
      </div>
    );
  }

  return (
    <AppShell activeModule={activeModule} onSelectModule={setActiveModule}>
      {activeModule === "kanban" && <KanbanModule />}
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
      {activeModule === "saas_admin" && <SaasAdminModule />}
      {(activeModule === "catalog" || activeModule === "inventory_finance") && (
        <div className="p-8 rounded-xl bg-[var(--card)] border border-[var(--border)] text-center space-y-2">
          <h2 className="text-lg font-bold text-[#F59E0B]">
            Módulo programado para a Etapa 4 (Final)
          </h2>
          <p className="text-sm text-[var(--muted-foreground)]">
            A base de dados Dexie.js e os seeds já estão prontos. Solicite a
            Etapa 4 para ativar Catálogo, Estoque NF-e, Financeiro, CRM e PWA.
          </p>
        </div>
      )}
    </AppShell>
  );
}
