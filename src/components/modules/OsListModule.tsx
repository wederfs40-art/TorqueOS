"use client";

import React, { useEffect, useState } from "react";
import { Search, Plus, CheckCircle2 } from "lucide-react";
import { db } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import type {
  Customer,
  Vehicle,
  WorkOrder,
  WorkOrderStatus,
} from "@/types/torqueos";

interface OsListModuleProps {
  onNewOs: () => void;
  onEditOs: (osId: string) => void;
}

const FILTER_PILLS: { id: "all" | WorkOrderStatus; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "checkin", label: "Orçamento" },
  { id: "awaiting_parts", label: "Aguardando Peças" },
  { id: "in_progress", label: "Em Execução" },
  { id: "ready_delivered", label: "Finalizada" },
];

const STATUS_STYLE: Record<WorkOrderStatus, { label: string; cls: string }> = {
  checkin: {
    label: "Orçamento",
    cls: "border-slate-500/40 bg-slate-500/15 text-slate-300",
  },
  awaiting_approval: {
    label: "Aguardando Aprovação",
    cls: "border-amber-500/40 bg-amber-500/15 text-amber-400",
  },
  awaiting_parts: {
    label: "Aguardando Peças",
    cls: "border-amber-500/40 bg-amber-500/15 text-amber-400",
  },
  in_progress: {
    label: "Em Execução",
    cls: "border-amber-500/40 bg-amber-500/15 text-amber-400",
  },
  quality_check: {
    label: "Pronta",
    cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-400",
  },
  ready_delivered: {
    label: "Finalizada",
    cls: "border-emerald-500/40 bg-emerald-500/15 text-emerald-400",
  },
};

export function OsListModule({ onNewOs, onEditOs }: OsListModuleProps) {
  const { activeTenant } = useTorqueOS();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<Record<string, Vehicle>>({});
  const [customers, setCustomers] = useState<Record<string, Customer>>({});
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | WorkOrderStatus>("all");

  useEffect(() => {
    (async () => {
      if (!activeTenant) return;
      const [osList, vList, cList] = await Promise.all([
        db.workOrders
          .where("tenantId")
          .equals(activeTenant.id)
          .reverse()
          .sortBy("osNumber"),
        db.vehicles.where("tenantId").equals(activeTenant.id).toArray(),
        db.customers.where("tenantId").equals(activeTenant.id).toArray(),
      ]);
      setOrders(osList);

      const vMap: Record<string, Vehicle> = {};
      vList.forEach((v) => (vMap[v.id] = v));
      setVehicles(vMap);

      const cMap: Record<string, Customer> = {};
      cList.forEach((c) => (cMap[c.id] = c));
      setCustomers(cMap);
    })();
  }, [activeTenant]);

  const filtered = orders.filter((os) => {
    if (activeTab !== "all" && os.status !== activeTab) return false;
    const q = search.toLowerCase().trim();
    if (!q) return true;
    const veh = vehicles[os.vehicleId];
    const cust = customers[os.customerId];
    return (
      String(os.osNumber).includes(q) ||
      (veh?.plate.toLowerCase().includes(q) ?? false) ||
      (cust?.name.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div className="space-y-4 pb-20">
      <h2 className="text-lg font-bold">Ordens de Serviço</h2>

      {/* Barra de Busca */}
      <div className="relative">
        <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por nº OS, placa ou cliente..."
          className="w-full min-h-[46px] pl-10 pr-4 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm"
        />
      </div>

      {/* Pills de Filtro */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTER_PILLS.map((pill) => {
          const active = activeTab === pill.id;
          return (
            <button
              key={pill.id}
              onClick={() => setActiveTab(pill.id)}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
                active
                  ? "bg-[#F59E0B]/20 text-[#F59E0B] border-[#F59E0B]/40"
                  : "bg-[var(--card)] border-[var(--border)] text-[var(--muted-foreground)]"
              }`}
            >
              {active ? "✓ " : ""}
              {pill.label}
            </button>
          );
        })}
      </div>

      {/* Lista em Cards (Print 2) */}
      <div className="space-y-3">
        {filtered.map((os) => {
          const veh = vehicles[os.vehicleId];
          const cust = customers[os.customerId];
          const st = STATUS_STYLE[os.status];
          return (
            <div
              key={os.id}
              onClick={() => onEditOs(os.id)}
              className="p-4 rounded-2xl bg-[var(--card)] border border-[var(--border)] hover:border-[#F59E0B] cursor-pointer space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm">
                    OS #{os.osNumber}
                  </span>
                  <span
                    className={`text-[11px] px-2.5 py-0.5 rounded-full border font-semibold ${st.cls}`}
                  >
                    {st.label}
                  </span>
                </div>
                {os.status === "ready_delivered" && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                )}
              </div>

              <div className="text-sm font-medium">
                {veh?.brand} {veh?.model} ({veh?.plate ?? "—"}) •{" "}
                {cust?.name ?? "Cliente"}
              </div>

              <p className="text-xs text-[var(--muted-foreground)] line-clamp-2">
                {os.complaint}
              </p>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-[var(--muted-foreground)] font-mono">
                  {new Date(os.createdAt).toLocaleDateString("pt-BR")}
                </span>
                <span className="font-mono font-bold text-sm text-[#F59E0B]">
                  {formatCurrencyBRL(os.grandTotal)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Botão Flutuante + Nova OS */}
      <button
        onClick={onNewOs}
        className="fixed bottom-20 lg:bottom-6 right-5 z-30 h-12 px-5 rounded-2xl bg-[#925818] hover:bg-[#F59E0B] hover:text-[#0F1115] text-white font-bold text-sm flex items-center gap-2 shadow-lg transition-colors"
      >
        <Plus className="w-5 h-5" /> Nova OS
      </button>
    </div>
  );
}
