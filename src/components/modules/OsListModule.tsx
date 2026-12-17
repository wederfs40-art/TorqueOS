"use client";

import React, { useEffect, useState } from "react";
import { Search, Plus, Pencil, MessageCircle, Trash2 } from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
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

const FILTER_TABS: { id: "all" | WorkOrderStatus; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "checkin", label: "Orçamentos" },
  { id: "in_progress", label: "Em Execução" },
  { id: "awaiting_parts", label: "Aguardando Peças" },
  { id: "ready_delivered", label: "Finalizados" },
];

const STATUS_BADGE: Record<WorkOrderStatus, { label: string; cls: string }> = {
  checkin: {
    label: "Orçamento",
    cls: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200",
  },
  awaiting_approval: {
    label: "Aguardando Aprovação",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  },
  awaiting_parts: {
    label: "Aguardando Peças",
    cls: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  },
  in_progress: {
    label: "Em Execução",
    cls: "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300",
  },
  quality_check: {
    label: "Pronto",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300",
  },
  ready_delivered: {
    label: "Finalizado",
    cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300",
  },
};

export function OsListModule({ onNewOs, onEditOs }: OsListModuleProps) {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<Record<string, Vehicle>>({});
  const [customers, setCustomers] = useState<Record<string, Customer>>({});
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | WorkOrderStatus>("all");

  const loadList = async () => {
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
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTenant]);

  const handleDelete = async (os: WorkOrder) => {
    if (!activeTenant) return;
    const confirmed = window.confirm(
      `Deseja realmente excluir a O.S. #${os.osNumber}?`
    );
    if (!confirmed) return;

    await db.workOrders.delete(os.id);
    await enqueueSync("work_orders", os.id, activeTenant.id, "delete", {
      id: os.id,
    });
    await refreshContext();
    await loadList();
  };

  const handleWhatsApp = (os: WorkOrder) => {
    const veh = vehicles[os.vehicleId];
    const cust = customers[os.customerId];
    const link = `${window.location.origin}/orcamento/${os.publicApprovalToken}`;
    const msg = `Olá ${cust?.name ?? ""}! Segue o orçamento da O.S. #${
      os.osNumber
    } (${veh?.plate ?? ""} - ${veh?.model ?? ""}) no valor de ${formatCurrencyBRL(
      os.grandTotal
    )}. Acesse: ${link}`;
    window.open(
      `https://wa.me/${cust?.whatsapp ?? ""}?text=${encodeURIComponent(msg)}`,
      "_blank"
    );
  };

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
    <div className="space-y-4">
      {/* Topo com Botão Primário Grande */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Ordens de Serviço & Orçamentos</h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            Gerenciamento operacional de atendimentos
          </p>
        </div>
        <button
          onClick={onNewOs}
          className="min-h-[44px] px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm"
        >
          <Plus className="w-5 h-5" />+ NOVO ORÇAMENTO / O.S.
        </button>
      </div>

      {/* Barra de Filtros Rápidos */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por Placa, Cliente ou Nº da O.S."
            className="w-full min-h-[44px] pl-9 pr-3 rounded-lg bg-[var(--card)] border border-[var(--border)] text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_TABS.map((tab) => {
            const count =
              tab.id === "all"
                ? orders.length
                : orders.filter((o) => o.status === tab.id).length;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold border flex items-center gap-1.5 ${
                  activeTab === tab.id
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-[var(--card)] border-[var(--border)] hover:bg-[var(--secondary)]"
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono px-1.5 py-0.5 rounded bg-black/15 text-[11px]">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tabela Operacional */}
      <div className="rounded-lg bg-[var(--card)] border border-[var(--border)] overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)] bg-[var(--background)]/60">
              <th className="py-3 px-4">Nº O.S.</th>
              <th className="py-3 px-4">Data</th>
              <th className="py-3 px-4">Placa</th>
              <th className="py-3 px-4">Veículo / Motor</th>
              <th className="py-3 px-4">Cliente</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Valor Total</th>
              <th className="py-3 px-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((os) => {
              const veh = vehicles[os.vehicleId];
              const cust = customers[os.customerId];
              const badge = STATUS_BADGE[os.status];
              return (
                <tr
                  key={os.id}
                  className="border-b border-[var(--border)]/60 last:border-0 hover:bg-[var(--secondary)]/40"
                >
                  <td className="py-3 px-4 font-mono font-bold tabular-nums text-blue-600 dark:text-blue-400">
                    #{os.osNumber}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[var(--muted-foreground)]">
                    {new Date(os.createdAt).toLocaleDateString("pt-BR")}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono font-bold px-2 py-0.5 rounded border-2 border-blue-700 bg-white text-slate-900 text-xs">
                      {veh?.plate ?? "—"}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium">{veh?.model ?? "—"}</div>
                    <div className="text-xs text-[var(--muted-foreground)]">
                      {veh?.engineCode}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs font-medium">
                    {cust?.name ?? "—"}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs px-2 py-1 rounded font-semibold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatCurrencyBRL(os.grandTotal)}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => onEditOs(os.id)}
                        title="Editar O.S."
                        className="p-2 rounded-lg border border-[var(--border)] hover:bg-blue-600 hover:text-white transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleWhatsApp(os)}
                        title="Enviar no WhatsApp"
                        className="p-2 rounded-lg border border-[var(--border)] text-emerald-600 hover:bg-emerald-600 hover:text-white transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(os)}
                        title="Excluir O.S."
                        className="p-2 rounded-lg border border-[var(--border)] text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="py-8 text-center text-sm text-[var(--muted-foreground)]"
                >
                  Nenhuma O.S. encontrada. Clique em + NOVO ORÇAMENTO / O.S. para
                  iniciar.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
