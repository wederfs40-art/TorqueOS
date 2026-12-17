"use client";

import React, { useEffect, useState } from "react";
import {
  Wrench,
  DollarSign,
  Calendar,
  AlertTriangle,
  ChevronRight,
  Plus,
} from "lucide-react";
import { db } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import type {
  Customer,
  InventoryItem,
  Vehicle,
  WorkOrder,
} from "@/types/torqueos";

interface DashboardGarageModuleProps {
  onGoToOrders: () => void;
  onNewOrder: () => void;
  onGoToInventory: () => void;
}

export function DashboardGarageModule({
  onGoToOrders,
  onNewOrder,
  onGoToInventory,
}: DashboardGarageModuleProps) {
  const { activeTenant } = useTorqueOS();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<Record<string, Vehicle>>({});
  const [customers, setCustomers] = useState<Record<string, Customer>>({});
  const [lowStock, setLowStock] = useState<InventoryItem[]>([]);
  const [cashBalance, setCashBalance] = useState(0);
  const [todayScheduledCount, setTodayScheduledCount] = useState(0);

  useEffect(() => {
    (async () => {
      if (!activeTenant) return;
      const [osList, vList, cList, invList, txList, remList] =
        await Promise.all([
          db.workOrders
            .where("tenantId")
            .equals(activeTenant.id)
            .reverse()
            .sortBy("osNumber"),
          db.vehicles.where("tenantId").equals(activeTenant.id).toArray(),
          db.customers.where("tenantId").equals(activeTenant.id).toArray(),
          db.inventory.where("tenantId").equals(activeTenant.id).toArray(),
          db.financialTransactions
            .where("tenantId")
            .equals(activeTenant.id)
            .toArray(),
          db.crmReminders.where("tenantId").equals(activeTenant.id).toArray(),
        ]);

      setOrders(osList);
      const vMap: Record<string, Vehicle> = {};
      vList.forEach((v) => (vMap[v.id] = v));
      setVehicles(vMap);

      const cMap: Record<string, Customer> = {};
      cList.forEach((c) => (cMap[c.id] = c));
      setCustomers(cMap);

      setLowStock(invList.filter((i) => i.quantity <= i.minQuantity));

      const inc = txList
        .filter((t) => t.type === "income")
        .reduce((a, b) => a + b.amount, 0);
      const exp = txList
        .filter((t) => t.type === "expense")
        .reduce((a, b) => a + b.amount, 0);
      setCashBalance(inc - exp);

      const todayStr = new Date().toISOString().slice(0, 10);
      setTodayScheduledCount(
        remList.filter((r) => r.predictedServiceDate === todayStr).length
      );
    })();
  }, [activeTenant]);

  const activeOrders = orders.filter((o) => o.status !== "ready_delivered");

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Painel da Oficina</h2>
        <button
          onClick={onNewOrder}
          className="min-h-[44px] px-4 rounded-lg bg-[#F59E0B] text-[#0F1115] font-bold text-xs flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Nova O.S.
        </button>
      </div>

      {/* 4 KPIs principais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)]">
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>OS em Aberto</span>
            <Wrench className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1">
            {activeOrders.length}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)]">
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>Saldo em Caixa</span>
            <DollarSign className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-500">
            {formatCurrencyBRL(cashBalance)}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)]">
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>Agendados para Hoje</span>
            <Calendar className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1">
            {todayScheduledCount}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)]">
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>Estoque Baixo</span>
            <AlertTriangle className="w-4 h-4 text-red-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums mt-1 text-red-500">
            {lowStock.length}
          </div>
        </div>
      </div>

      {/* Ordens de Serviço Ativas */}
      <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm">Ordens de Serviço Ativas</h3>
          <button
            onClick={onGoToOrders}
            className="text-xs font-semibold text-[#F59E0B] flex items-center gap-1 hover:underline"
          >
            Ver todas <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {activeOrders.length === 0 ? (
          <p className="text-xs text-[var(--muted-foreground)]">
            Nenhuma O.S. ativa no momento.
          </p>
        ) : (
          <div className="space-y-2.5">
            {activeOrders.slice(0, 5).map((os) => {
              const veh = vehicles[os.vehicleId];
              const cust = customers[os.customerId];
              const statusLabel =
                os.status === "checkin"
                  ? "Orçamento"
                  : os.status === "awaiting_parts"
                    ? "Aguardando Peças"
                    : "Em Execução";
              return (
                <div
                  key={os.id}
                  onClick={() => onGoToOrders()}
                  className="p-3.5 rounded-2xl bg-[var(--background)] border border-[var(--border)] hover:border-[#F59E0B] cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center font-mono font-bold text-xs shrink-0">
                      #{os.osNumber}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">
                        {veh?.brand} {veh?.model} ({veh?.plate ?? "—"})
                      </div>
                      <div className="text-xs text-[var(--muted-foreground)] truncate">
                        {cust?.name ?? "Cliente"} • {statusLabel}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-sm shrink-0">
                    {formatCurrencyBRL(os.grandTotal)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Alerta de Estoque */}
      <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-red-500" /> Alerta de Estoque
          </h3>
          <button
            onClick={onGoToInventory}
            className="text-xs font-semibold text-[#F59E0B] hover:underline"
          >
            Gerenciar Estoque
          </button>
        </div>

        {lowStock.length === 0 ? (
          <p className="text-xs text-[var(--muted-foreground)]">
            Todos os itens estão acima do estoque mínimo.
          </p>
        ) : (
          <div className="space-y-2">
            {lowStock.map((item) => (
              <div
                key={item.id}
                className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center justify-between text-xs"
              >
                <span>
                  <strong className="font-mono">{item.oemCode}</strong> —{" "}
                  {item.name}
                </span>
                <span className="font-mono font-bold text-red-500">
                  Qtd: {item.quantity} (Mín: {item.minQuantity})
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
