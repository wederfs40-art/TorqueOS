"use client";

import React, { useEffect, useState } from "react";
import { Play, Pause, Plus, Clock, Car, ExternalLink } from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import { WorkOrderModal } from "./WorkOrderModal";
import type {
  Vehicle,
  WorkOrder,
  WorkOrderStatus,
} from "@/types/torqueos";

const COLUMNS: { id: WorkOrderStatus; title: string; accent: string }[] = [
  { id: "checkin", title: "Check-in / Diagnóstico", accent: "#94A3B8" },
  { id: "awaiting_approval", title: "Aguardando Aprovação", accent: "#F59E0B" },
  { id: "awaiting_parts", title: "Aguardando Peças", accent: "#A855F7" },
  { id: "in_progress", title: "Em Execução", accent: "#3B82F6" },
  { id: "quality_check", title: "Controle de Qualidade", accent: "#06B6D4" },
  { id: "ready_delivered", title: "Pronto / Entregue", accent: "#10B981" },
];

export function KanbanModule() {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<Record<string, Vehicle>>({});
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<WorkOrder | null>(null);
  const [newComplaint, setNewComplaint] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);

  const loadOrders = async () => {
    if (!activeTenant) return;
    const list = await db.workOrders
      .where("tenantId")
      .equals(activeTenant.id)
      .toArray();
    setOrders(list);

    const vehList = await db.vehicles
      .where("tenantId")
      .equals(activeTenant.id)
      .toArray();
    const map: Record<string, Vehicle> = {};
    for (const v of vehList) map[v.id] = v;
    setVehicles(map);
  };

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTenant]);

  // Live timer tick every second for running services
  useEffect(() => {
    const interval = setInterval(() => {
      setOrders((prev) =>
        prev.map((os) => {
          const hasRunning = os.services.some((s) => s.isTimerRunning);
          if (!hasRunning) return os;
          return {
            ...os,
            services: os.services.map((s) =>
              s.isTimerRunning
                ? { ...s, trackedSeconds: s.trackedSeconds + 1 }
                : s
            ),
          };
        })
      );
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleDrop = async (targetStatus: WorkOrderStatus) => {
    if (!draggedId || !activeTenant) return;
    const os = orders.find((o) => o.id === draggedId);
    if (!os || os.status === targetStatus) return;

    const updated: WorkOrder = {
      ...os,
      status: targetStatus,
      updatedAt: new Date().toISOString(),
    };
    await db.workOrders.put(updated);
    await enqueueSync(
      "work_orders",
      updated.id,
      activeTenant.id,
      "update",
      updated
    );
    setDraggedId(null);
    await refreshContext();
    await loadOrders();
  };

  const toggleServiceTimer = async (osId: string, serviceId: string) => {
    if (!activeTenant) return;
    const os = orders.find((o) => o.id === osId);
    if (!os) return;

    const updated: WorkOrder = {
      ...os,
      services: os.services.map((s) =>
        s.id === serviceId ? { ...s, isTimerRunning: !s.isTimerRunning } : s
      ),
      updatedAt: new Date().toISOString(),
    };
    await db.workOrders.put(updated);
    await enqueueSync(
      "work_orders",
      updated.id,
      activeTenant.id,
      "update",
      updated
    );
    await loadOrders();
  };

  const handleCreateQuickOs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant || !newComplaint.trim()) return;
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
      publicApprovalToken: `token-${nextNum}-${Date.now()}`,
      complaint: newComplaint.trim(),
      parts: [],
      services: [
        {
          id: crypto.randomUUID(),
          description: "Diagnóstico Inicial",
          estimatedMinutes: 45,
          trackedSeconds: 0,
          isTimerRunning: false,
          hourlyRate: 180,
          totalPrice: 135,
          approved: false,
        },
      ],
      totalParts: 0,
      totalServices: 135,
      grandTotal: 135,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.workOrders.put(newOs);
    await enqueueSync(
      "work_orders",
      newOs.id,
      activeTenant.id,
      "create",
      newOs
    );
    setNewComplaint("");
    setShowNewForm(false);
    await refreshContext();
    await loadOrders();
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Pátio Kanban & Ordens de Serviço</h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            Arraste os cards entre as colunas. Todas as alterações funcionam 100% offline.
          </p>
        </div>
        <button
          onClick={() => setShowNewForm((v) => !v)}
          className="px-4 py-2 rounded-lg bg-[#F59E0B] text-[#0F172A] font-semibold text-sm flex items-center gap-1.5 hover:bg-[#D97706]"
        >
          <Plus className="w-4 h-4" />
          Nova O.S.
        </button>
      </div>

      {showNewForm && (
        <form
          onSubmit={handleCreateQuickOs}
          className="p-4 rounded-xl bg-[var(--card)] border border-[#F59E0B]/40 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            placeholder="Descreva a queixa do cliente (ex: Barulho na suspensão dianteira)"
            value={newComplaint}
            onChange={(e) => setNewComplaint(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
            required
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#10B981] text-[#0F172A] font-semibold text-sm"
          >
            Abrir O.S.
          </button>
        </form>
      )}

      {/* Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-4">
        {COLUMNS.map((col) => {
          const colOrders = orders.filter((o) => o.status === col.id);
          return (
            <div
              key={col.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(col.id)}
              className="rounded-xl bg-[var(--card)]/60 border border-[var(--border)] p-3 min-h-[360px] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: col.accent }}
                  />
                  <span className="text-xs font-semibold">{col.title}</span>
                </div>
                <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--secondary)] font-mono">
                  {colOrders.length}
                </span>
              </div>

              <div className="space-y-2.5 flex-1">
                {colOrders.map((os) => {
                  const veh = vehicles[os.vehicleId];
                  const mainService = os.services[0];
                  return (
                    <div
                      key={os.id}
                      draggable
                      onDragStart={() => setDraggedId(os.id)}
                      onClick={() => setSelectedOrder(os)}
                      className="p-3 rounded-lg bg-[var(--card)] border border-[var(--border)] hover:border-[#F59E0B] cursor-pointer space-y-2 shadow-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#F59E0B] font-mono">
                          O.S. #{os.osNumber}
                        </span>
                        <span className="text-xs font-semibold text-[#10B981]">
                          {formatCurrencyBRL(os.grandTotal)}
                        </span>
                      </div>

                      {veh && (
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          <Car className="w-3.5 h-3.5 text-[var(--muted-foreground)]" />
                          <span>{veh.plate}</span>
                          <span className="text-[var(--muted-foreground)] truncate">
                            • {veh.model}
                          </span>
                        </div>
                      )}

                      <p className="text-xs text-[var(--muted-foreground)] line-clamp-2">
                        {os.complaint}
                      </p>

                      {mainService && (
                        <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between">
                          <div className="flex items-center gap-1 text-xs font-mono">
                            <Clock className="w-3 h-3 text-[var(--muted-foreground)]" />
                            <span>{formatTimer(mainService.trackedSeconds)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              toggleServiceTimer(os.id, mainService.id)
                            }
                            className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 ${
                              mainService.isTimerRunning
                                ? "bg-[#EF4444]/20 text-[#EF4444]"
                                : "bg-[#10B981]/20 text-[#10B981]"
                            }`}
                          >
                            {mainService.isTimerRunning ? (
                              <>
                                <Pause className="w-3 h-3" /> Pausar
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3" /> Iniciar
                              </>
                            )}
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-end">
                        <span className="text-[10px] text-[var(--muted-foreground)] flex items-center gap-1">
                          <ExternalLink className="w-2.5 h-2.5" />
                          /orcamento/{os.publicApprovalToken.slice(0, 10)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {selectedOrder && (
        <WorkOrderModal
          order={selectedOrder}
          vehicle={vehicles[selectedOrder.vehicleId]}
          onClose={() => setSelectedOrder(null)}
          onSave={async (updated) => {
            if (!activeTenant) return;
            await db.workOrders.put(updated);
            await enqueueSync(
              "work_orders",
              updated.id,
              activeTenant.id,
              "update",
              updated
            );
            await refreshContext();
            await loadOrders();
          }}
        />
      )}
    </div>
  );
}
