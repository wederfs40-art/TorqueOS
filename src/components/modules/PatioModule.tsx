"use client";

import React, { useEffect, useState } from "react";
import {
  Search,
  Plus,
  Clock,
  FileText,
  CheckCircle2,
  Wrench,
  AlertCircle,
} from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import type {
  Customer,
  TenantUser,
  Vehicle,
  WorkOrder,
  WorkOrderStatus,
} from "@/types/torqueos";

interface PatioModuleProps {
  onOpenOs: (osId: string) => void;
}

const STATUS_META: Record<
  WorkOrderStatus,
  { label: string; badge: string }
> = {
  checkin: {
    label: "Em Orçamento",
    badge: "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200",
  },
  awaiting_approval: {
    label: "Aguardando Aprovação",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  },
  awaiting_parts: {
    label: "Aguardando Peças",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  },
  in_progress: {
    label: "No Elevador / Execução",
    badge: "bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300",
  },
  quality_check: {
    label: "Pronto para Entrega",
    badge: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300",
  },
  ready_delivered: {
    label: "Finalizada / Faturada",
    badge: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
  },
};

export function PatioModule({ onOpenOs }: PatioModuleProps) {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<Record<string, Vehicle>>({});
  const [customers, setCustomers] = useState<Record<string, Customer>>({});
  const [mechanics, setMechanics] = useState<Record<string, TenantUser>>({});
  const [statusFilter, setStatusFilter] = useState<"all" | WorkOrderStatus>("all");
  const [search, setSearch] = useState("");

  const loadPatio = async () => {
    if (!activeTenant) return;
    const osList = await db.workOrders
      .where("tenantId")
      .equals(activeTenant.id)
      .reverse()
      .sortBy("osNumber");
    setOrders(osList);

    const [vList, cList, uList] = await Promise.all([
      db.vehicles.where("tenantId").equals(activeTenant.id).toArray(),
      db.customers.where("tenantId").equals(activeTenant.id).toArray(),
      db.tenantUsers.where("tenantId").equals(activeTenant.id).toArray(),
    ]);

    const vMap: Record<string, Vehicle> = {};
    vList.forEach((v) => (vMap[v.id] = v));
    setVehicles(vMap);

    const cMap: Record<string, Customer> = {};
    cList.forEach((c) => (cMap[c.id] = c));
    setCustomers(cMap);

    const uMap: Record<string, TenantUser> = {};
    uList.forEach((u) => (uMap[u.id] = u));
    setMechanics(uMap);
  };

  useEffect(() => {
    loadPatio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTenant]);

  const handleNewOs = async () => {
    if (!activeTenant) return;
    const firstVeh = Object.values(vehicles)[0];
    if (!firstVeh) return;
    const nextNum =
      orders.reduce((max, o) => Math.max(max, o.osNumber), 1000) + 1;
    const newOs: WorkOrder = {
      id: crypto.randomUUID(),
      tenantId: activeTenant.id,
      osNumber: nextNum,
      customerId: firstVeh.customerId,
      vehicleId: firstVeh.id,
      status: "checkin",
      publicApprovalToken: `os-${nextNum}-${Date.now()}`,
      complaint: "Aguardando relato técnico",
      parts: [],
      services: [],
      totalParts: 0,
      totalServices: 0,
      grandTotal: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.workOrders.put(newOs);
    await enqueueSync("work_orders", newOs.id, activeTenant.id, "create", newOs);
    await refreshContext();
    onOpenOs(newOs.id);
  };

  const getTimeInPatio = (createdAt: string) => {
    const diffMs = Date.now() - new Date(createdAt).getTime();
    const hours = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));
    if (hours < 24) return `${hours}h`;
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h`;
  };

  const summaryCards: {
    id: WorkOrderStatus;
    title: string;
    icon: React.ElementType;
    accent: string;
  }[] = [
    {
      id: "checkin",
      title: "Em Orçamento",
      icon: FileText,
      accent: "border-l-slate-500",
    },
    {
      id: "awaiting_approval",
      title: "Aguardando Aprovação",
      icon: AlertCircle,
      accent: "border-l-amber-500",
    },
    {
      id: "in_progress",
      title: "No Elevador / Execução",
      icon: Wrench,
      accent: "border-l-blue-600",
    },
    {
      id: "quality_check",
      title: "Prontos para Entrega",
      icon: CheckCircle2,
      accent: "border-l-emerald-600",
    },
  ];

  const filtered = orders.filter((os) => {
    if (statusFilter !== "all" && os.status !== statusFilter) return false;
    const q = search.toLowerCase().trim();
    if (!q) return true;
    const veh = vehicles[os.vehicleId];
    const cust = customers[os.customerId];
    return (
      String(os.osNumber).includes(q) ||
      (veh?.plate.toLowerCase().includes(q) ?? false) ||
      (veh?.model.toLowerCase().includes(q) ?? false) ||
      (cust?.name.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div className="space-y-4">
      {/* Cards de Resumo Clicáveis */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          const count = orders.filter((o) => o.status === card.id).length;
          const active = statusFilter === card.id;
          return (
            <button
              key={card.id}
              onClick={() =>
                setStatusFilter(active ? "all" : card.id)
              }
              className={`p-3.5 rounded-lg border border-l-4 ${card.accent} text-left transition-colors min-h-[44px] ${
                active
                  ? "bg-amber-500/10 border-amber-500"
                  : "bg-[var(--card)] border-[var(--border)] hover:border-slate-400"
              }`}
            >
              <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                <span className="font-medium">{card.title}</span>
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums mt-1">
                {count}
              </div>
            </button>
          );
        })}
      </div>

      {/* Barra de Busca & Nova O.S. */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por Placa, Veículo, Cliente ou Nº O.S."
            className="w-full min-h-[44px] pl-9 pr-3 rounded-lg bg-[var(--card)] border border-[var(--border)] text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          {statusFilter !== "all" && (
            <button
              onClick={() => setStatusFilter("all")}
              className="min-h-[44px] px-3 rounded-lg border border-[var(--border)] text-xs font-semibold"
            >
              Mostrar Todas
            </button>
          )}
          <button
            onClick={handleNewOs}
            className="min-h-[44px] px-4 rounded-lg bg-[#F59E0B] text-[#0F1115] font-bold text-sm flex items-center justify-center gap-1.5 hover:bg-[#D97706]"
          >
            <Plus className="w-4 h-4" />
            Nova O.S. / Orçamento
          </button>
        </div>
      </div>

      {/* Lista Operacional (Desktop) */}
      <div className="rounded-lg bg-[var(--card)] border border-[var(--border)] overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)] bg-[var(--background)]/50">
              <th className="py-2.5 px-4">O.S.</th>
              <th className="py-2.5 px-4">Placa</th>
              <th className="py-2.5 px-4">Veículo</th>
              <th className="py-2.5 px-4">Cliente</th>
              <th className="py-2.5 px-4">Mecânico</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4">Tempo no Pátio</th>
              <th className="py-2.5 px-4 text-right">Valor</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((os) => {
              const veh = vehicles[os.vehicleId];
              const cust = customers[os.customerId];
              const mechId = os.services[0]?.mechanicId;
              const mech = mechId ? mechanics[mechId] : undefined;
              const meta = STATUS_META[os.status];
              return (
                <tr
                  key={os.id}
                  onClick={() => onOpenOs(os.id)}
                  className="border-b border-[var(--border)]/60 last:border-0 hover:bg-[var(--secondary)]/50 cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono font-bold tabular-nums text-[#F59E0B]">
                    #{os.osNumber}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-mono font-bold px-2 py-0.5 rounded border border-[var(--border)] bg-[var(--background)] text-xs">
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
                  <td className="py-3 px-4 text-xs text-[var(--muted-foreground)]">
                    {mech?.name ?? "Não atribuído"}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs px-2 py-1 rounded font-semibold ${meta.badge}`}
                    >
                      {meta.label}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-[var(--muted-foreground)]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {getTimeInPatio(os.createdAt)}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatCurrencyBRL(os.grandTotal)}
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
                  Nenhuma Ordem de Serviço encontrada para este filtro.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
