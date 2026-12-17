"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  KeyRound,
  Hourglass,
  Calendar,
  AlertCircle,
  Search,
  Car,
  Clock,
  ChevronRight,
  Plus,
} from "lucide-react";
import { db } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import type { Customer, Vehicle, WorkOrder } from "@/types/torqueos";

interface VisaoGeralModuleProps {
  onOpenOs: (osId: string) => void;
  onNewOs: () => void;
  onGoToOsList: () => void;
  onGoToPlans: () => void;
}

export function VisaoGeralModule({
  onOpenOs,
  onNewOs,
  onGoToOsList,
  onGoToPlans,
}: VisaoGeralModuleProps) {
  const { activeTenant } = useTorqueOS();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<Record<string, Vehicle>>({});
  const [customers, setCustomers] = useState<Record<string, Customer>>({});
  const [filterText, setFilterText] = useState("");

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

  const approvedCount = orders.filter(
    (o) => o.status === "in_progress" || o.status === "quality_check"
  ).length;
  const deliveredCount = orders.filter(
    (o) => o.status === "ready_delivered"
  ).length;
  const waitingCount = orders.filter(
    (o) =>
      o.status === "checkin" ||
      o.status === "awaiting_approval" ||
      o.status === "awaiting_parts"
  ).length;

  const openOrders = orders.filter((o) => {
    if (o.status === "ready_delivered") return false;
    const q = filterText.toLowerCase().trim();
    if (!q) return true;
    const veh = vehicles[o.vehicleId];
    const cust = customers[o.customerId];
    return (
      String(o.osNumber).includes(q) ||
      (veh?.plate.toLowerCase().includes(q) ?? false) ||
      (cust?.name.toLowerCase().includes(q) ?? false)
    );
  });

  const getDaysInShop = (createdAt: string) => {
    return Math.max(
      0,
      Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000)
    );
  };

  const monthName = new Date().toLocaleDateString("pt-BR", { month: "long" });

  return (
    <div className="space-y-4 pb-20 lg:pb-6">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold capitalize">
          Visão geral • {monthName}
        </h2>
        <button
          onClick={onNewOs}
          className="min-h-[44px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Nova O.S.
        </button>
      </div>

      {/* Banner Versão de Teste */}
      {activeTenant?.subscriptionStatus === "trialing" && (
        <button
          onClick={onGoToPlans}
          className="w-full p-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-between text-left transition-colors"
        >
          <div>
            <div className="text-xs opacity-90">
              (Você está usando uma versão de teste)
            </div>
            <div className="font-bold text-sm">
              Adquirir licença definitiva
            </div>
          </div>
          <ChevronRight className="w-5 h-5" />
        </button>
      )}

      {/* Cards KPI Coloridos */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-4 rounded-xl bg-emerald-600 text-white space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase">
            <CheckCircle2 className="w-4 h-4" /> Aprovados
          </div>
          <div className="text-3xl font-extrabold font-mono tabular-nums">
            {approvedCount}
          </div>
          <div className="text-[11px] opacity-85">em {monthName}</div>
        </div>

        <div className="p-4 rounded-xl bg-blue-600 text-white space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase">
            <KeyRound className="w-4 h-4" /> Entregues
          </div>
          <div className="text-3xl font-extrabold font-mono tabular-nums">
            {deliveredCount}
          </div>
          <div className="text-[11px] opacity-85">em {monthName}</div>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-amber-500 text-white space-y-1">
        <div className="flex items-center gap-2 text-xs font-bold uppercase">
          <Hourglass className="w-4 h-4" /> Aguardando
        </div>
        <div className="text-3xl font-extrabold font-mono tabular-nums">
          {waitingCount}
        </div>
        <div className="text-[11px] opacity-85">em {monthName}</div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="p-4 rounded-xl bg-slate-700 text-white space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase">
            <Calendar className="w-4 h-4" /> Para Hoje
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums">
            {openOrders.length}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-amber-600 text-white space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold uppercase">
            <AlertCircle className="w-4 h-4" /> Atrasados
          </div>
          <div className="text-2xl font-extrabold font-mono tabular-nums">
            0
          </div>
        </div>
      </div>

      {/* OS em aberto */}
      <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-sm">
            <span>OS em aberto</span>
            <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-xs font-mono">
              {openOrders.length}
            </span>
          </div>
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filtrar..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-full bg-[var(--background)] border border-[var(--border)] text-xs"
            />
          </div>
        </div>

        <div className="space-y-2">
          {openOrders.map((os) => {
            const veh = vehicles[os.vehicleId];
            const cust = customers[os.customerId];
            const days = getDaysInShop(os.createdAt);
            return (
              <div
                key={os.id}
                onClick={() => onOpenOs(os.id)}
                className="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)] hover:border-blue-500 cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[var(--card)] border border-[var(--border)] flex items-center justify-center shrink-0">
                    <Car className="w-5 h-5 text-[var(--muted-foreground)]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs truncate">
                      <span className="text-blue-500 font-mono mr-1">
                        #{os.osNumber}
                      </span>
                      {cust?.name ?? "Cliente"}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-semibold">
                        {os.status === "checkin" ? "Orçamento" : "Em Execução"}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-blue-500/15 text-blue-500 font-mono font-semibold">
                        {veh?.plate ?? "—"} • {veh?.model ?? ""}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 text-right">
                  <div>
                    <div className="font-mono font-bold text-sm tabular-nums">
                      {days}
                    </div>
                    <div className="text-[10px] text-[var(--muted-foreground)] uppercase">
                      Dias
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--muted-foreground)]" />
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={onGoToOsList}
          className="min-h-[44px] px-4 rounded-lg border border-[var(--border)] text-xs font-semibold hover:bg-[var(--secondary)]"
        >
          Ver todas em aberto
        </button>
      </div>

      {/* Tempo de Permanência na Oficina */}
      <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="flex items-center gap-2 font-bold text-sm">
          <Clock className="w-4 h-4 text-blue-500" />
          <span>Tempo de Permanência na Oficina</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center space-y-1">
            <div className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase">
              Na oficina agora
            </div>
            <div className="text-xl font-bold text-emerald-500 font-mono">
              {openOrders.length} veículos
            </div>
          </div>
          <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 text-center space-y-1">
            <div className="text-[11px] font-semibold text-[var(--muted-foreground)] uppercase">
              Entregues em {monthName}
            </div>
            <div className="text-xl font-bold text-blue-500 font-mono">
              {deliveredCount} veículos
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
