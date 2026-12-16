"use client";

import React, { useEffect, useState } from "react";
import {
  Search,
  Plus,
  Wrench,
  Package,
  Play,
  Pause,
  Trash2,
  CheckCircle2,
  Clock,
  FileText,
  MessageCircle,
  Copy,
  BookOpen,
  DollarSign,
  ArrowLeft,
  Cpu,
  Layers,
} from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import { emitFiscalDocumentsForOrder } from "@/services/fiscalService";
import type {
  Customer,
  ServiceKit,
  Vehicle,
  WorkOrder,
  WorkOrderPart,
  WorkOrderService,
  WorkOrderStatus,
} from "@/types/torqueos";

const STATUS_TABS: { id: "all" | WorkOrderStatus; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "checkin", label: "Em Diagnóstico" },
  { id: "awaiting_approval", label: "Aguardando Aprovação" },
  { id: "in_progress", label: "Em Execução" },
  { id: "quality_check", label: "Prontas" },
  { id: "ready_delivered", label: "Faturadas" },
];

const STATUS_BADGE: Record<WorkOrderStatus, { label: string; cls: string }> = {
  checkin: { label: "Em Diagnóstico", cls: "bg-[#94A3B8]/15 text-[#94A3B8]" },
  awaiting_approval: {
    label: "Aguardando Aprovação",
    cls: "bg-[#F59E0B]/15 text-[#F59E0B]",
  },
  awaiting_parts: {
    label: "Aguardando Peças",
    cls: "bg-[#F59E0B]/15 text-[#F59E0B]",
  },
  in_progress: { label: "Em Execução", cls: "bg-[#2563EB]/15 text-[#3B82F6]" },
  quality_check: { label: "Pronta", cls: "bg-[#10B981]/15 text-[#10B981]" },
  ready_delivered: {
    label: "Faturada",
    cls: "bg-[#64748B]/15 text-[#94A3B8]",
  },
};

export function ServiceOrdersModule({
  onOpenEncyclopedia,
  onOpenScanner,
}: {
  onOpenEncyclopedia?: (engineOrModel: string) => void;
  onOpenScanner?: () => void;
}) {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [vehicles, setVehicles] = useState<Record<string, Vehicle>>({});
  const [customers, setCustomers] = useState<Record<string, Customer>>({});
  const [kits, setKits] = useState<ServiceKit[]>([]);
  const [activeTab, setActiveTab] = useState<"all" | WorkOrderStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<WorkOrder | null>(null);
  const [mobileEditorTab, setMobileEditorTab] = useState<"items" | "summary">(
    "items"
  );

  // Editor state
  const [discountBrl, setDiscountBrl] = useState(0);
  const [partName, setPartName] = useState("");
  const [partOem, setPartOem] = useState("");
  const [partCost, setPartCost] = useState(120);
  const [partMargin, setPartMargin] = useState(45);
  const [svcDesc, setSvcDesc] = useState("");
  const [svcPrice, setSvcPrice] = useState(180);

  // Checkout Multi-Pagamento
  const [showCheckout, setShowCheckout] = useState(false);
  const [pixAmount, setPixAmount] = useState(0);
  const [cardAmount, setCardAmount] = useState(0);
  const [cardFeePct, setCardFeePct] = useState(3.5);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const loadAll = async () => {
    if (!activeTenant) return;
    const osList = await db.workOrders
      .where("tenantId")
      .equals(activeTenant.id)
      .reverse()
      .sortBy("osNumber");
    setOrders(osList);

    const vehList = await db.vehicles
      .where("tenantId")
      .equals(activeTenant.id)
      .toArray();
    const vMap: Record<string, Vehicle> = {};
    for (const v of vehList) vMap[v.id] = v;
    setVehicles(vMap);

    const custList = await db.customers
      .where("tenantId")
      .equals(activeTenant.id)
      .toArray();
    const cMap: Record<string, Customer> = {};
    for (const c of custList) cMap[c.id] = c;
    setCustomers(cMap);

    setKits(
      await db.serviceKits.where("tenantId").equals(activeTenant.id).toArray()
    );
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTenant]);

  // Cronômetro em tempo real
  useEffect(() => {
    const timer = setInterval(() => {
      setSelectedOrder((prev) => {
        if (!prev) return null;
        const hasRunning = prev.services.some((s) => s.isTimerRunning);
        if (!hasRunning) return prev;
        return {
          ...prev,
          services: prev.services.map((s) =>
            s.isTimerRunning
              ? { ...s, trackedSeconds: s.trackedSeconds + 1 }
              : s
          ),
        };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const filteredOrders = orders.filter((os) => {
    if (activeTab !== "all" && os.status !== activeTab) return false;
    const q = searchQuery.toLowerCase().trim();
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

  const handleCreateNewOs = async () => {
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
      complaint: "Diagnóstico de entrada no pátio",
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
    await loadAll();
    setSelectedOrder(newOs);
  };

  const persistSelectedOrder = async (updated: WorkOrder) => {
    if (!activeTenant) return;
    const totalParts = updated.parts
      .filter((p) => p.approved)
      .reduce((acc, p) => acc + p.totalPrice, 0);
    const totalServices = updated.services
      .filter((s) => s.approved)
      .reduce((acc, s) => acc + s.totalPrice, 0);
    const grandTotal = Math.max(0, totalParts + totalServices - discountBrl);

    const finalOs: WorkOrder = {
      ...updated,
      totalParts,
      totalServices,
      grandTotal,
      updatedAt: new Date().toISOString(),
    };
    setSelectedOrder(finalOs);
    await db.workOrders.put(finalOs);
    await enqueueSync("work_orders", finalOs.id, activeTenant.id, "update", finalOs);
    await refreshContext();
    await loadAll();
  };

  const handleApplyKit = async (kit: ServiceKit) => {
    if (!selectedOrder) return;
    const newParts: WorkOrderPart[] = kit.parts.map((p) => ({
      id: crypto.randomUUID(),
      oemCode: p.oemCode,
      name: p.name,
      quantity: p.quantity,
      costPrice: p.costPrice,
      marginPercent: p.marginPercent,
      unitPrice: p.unitPrice,
      totalPrice: Number((p.unitPrice * p.quantity).toFixed(2)),
      approved: true,
    }));
    const newSvcs: WorkOrderService[] = kit.services.map((s) => ({
      id: crypto.randomUUID(),
      description: s.description,
      estimatedMinutes: s.estimatedMinutes,
      trackedSeconds: 0,
      isTimerRunning: false,
      hourlyRate: s.hourlyRate,
      totalPrice: s.totalPrice,
      approved: true,
    }));
    await persistSelectedOrder({
      ...selectedOrder,
      parts: [...selectedOrder.parts, ...newParts],
      services: [...selectedOrder.services, ...newSvcs],
    });
  };

  const handleFinalizeAndBill = async () => {
    if (!selectedOrder || !activeTenant) return;
    const finalOrder: WorkOrder = {
      ...selectedOrder,
      status: "ready_delivered",
      updatedAt: new Date().toISOString(),
    };
    await persistSelectedOrder(finalOrder);
    await emitFiscalDocumentsForOrder(finalOrder);

    const netCard = cardAmount * (1 - cardFeePct / 100);
    await db.financialTransactions.put({
      id: crypto.randomUUID(),
      tenantId: activeTenant.id,
      workOrderId: finalOrder.id,
      type: "income",
      category: "Ordem de Serviço",
      description: `Faturamento O.S. #${finalOrder.osNumber} (Pix: ${formatCurrencyBRL(
        pixAmount
      )} | Cartão Líq: ${formatCurrencyBRL(netCard)})`,
      amount: pixAmount + netCard,
      dueDate: new Date().toISOString().slice(0, 10),
      paidAt: new Date().toISOString(),
      status: "paid",
      createdAt: new Date().toISOString(),
    });

    setShowCheckout(false);
    setFeedbackMsg(
      `O.S. #${finalOrder.osNumber} faturada! NF-e/NFS-e enfileiradas para emissão.`
    );
    setTimeout(() => setFeedbackMsg(null), 5000);
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  // ============================================================================
  // VISÃO SPLIT-VIEW DA O.S. (/os/[id])
  // ============================================================================
  if (selectedOrder) {
    const veh = vehicles[selectedOrder.vehicleId];
    const cust = customers[selectedOrder.customerId];
    const totalCostParts = selectedOrder.parts
      .filter((p) => p.approved)
      .reduce((acc, p) => acc + p.costPrice * p.quantity, 0);
    const estTaxes = selectedOrder.grandTotal * 0.06;
    const netProfit = selectedOrder.grandTotal - totalCostParts - estTaxes;
    const netMarginPct =
      selectedOrder.grandTotal > 0
        ? (netProfit / selectedOrder.grandTotal) * 100
        : 0;

    return (
      <div className="space-y-4">
        {/* Barra Superior do Editor */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSelectedOrder(null)}
              className="min-h-[44px] px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--secondary)] flex items-center gap-1.5 text-sm font-medium"
            >
              <ArrowLeft className="w-4 h-4" /> Voltar ao Pátio
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-lg text-[#F59E0B] tabular-nums">
                  O.S. #{selectedOrder.osNumber}
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded font-semibold ${
                    STATUS_BADGE[selectedOrder.status].cls
                  }`}
                >
                  {STATUS_BADGE[selectedOrder.status].label}
                </span>
              </div>
              {veh && (
                <p className="text-xs text-[var(--muted-foreground)] font-mono">
                  {veh.plate} • {veh.brand} {veh.model} ({veh.engineCode})
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenEncyclopedia && veh && (
              <button
                onClick={() => onOpenEncyclopedia(veh.model)}
                className="min-h-[44px] px-3 rounded-lg border border-[var(--border)] hover:border-[#F59E0B] text-xs font-semibold flex items-center gap-1.5"
              >
                <BookOpen className="w-4 h-4 text-[#F59E0B]" />
                Ficha Técnica
              </button>
            )}
            {onOpenScanner && (
              <button
                onClick={onOpenScanner}
                className="min-h-[44px] px-3 rounded-lg border border-[var(--border)] hover:border-[#F59E0B] text-xs font-semibold flex items-center gap-1.5"
              >
                <Cpu className="w-4 h-4 text-[#F59E0B]" />
                Scanner
              </button>
            )}
          </div>
        </div>

        {/* Abas Mobile */}
        <div className="grid grid-cols-2 gap-2 lg:hidden">
          <button
            onClick={() => setMobileEditorTab("items")}
            className={`min-h-[44px] rounded-lg text-xs font-semibold border ${
              mobileEditorTab === "items"
                ? "bg-[#F59E0B] text-[#0F1115] border-[#F59E0B]"
                : "border-[var(--border)]"
            }`}
          >
            Peças e Serviços
          </button>
          <button
            onClick={() => setMobileEditorTab("summary")}
            className={`min-h-[44px] rounded-lg text-xs font-semibold border ${
              mobileEditorTab === "summary"
                ? "bg-[#F59E0B] text-[#0F1115] border-[#F59E0B]"
                : "border-[var(--border)]"
            }`}
          >
            Resumo e Cliente
          </button>
        </div>

        {/* Split-View 2 Colunas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Coluna Esquerda (7 cols) */}
          <div
            className={`lg:col-span-7 space-y-4 ${
              mobileEditorTab === "summary" ? "hidden lg:block" : ""
            }`}
          >
            {/* Kits Rápidos */}
            <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-2">
              <div className="text-xs font-semibold text-[var(--muted-foreground)] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#F59E0B]" />
                Kits de Revisão (Inserção em 1 Clique)
              </div>
              <div className="flex flex-wrap gap-2">
                {kits.map((kit) => (
                  <button
                    key={kit.id}
                    onClick={() => handleApplyKit(kit)}
                    className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] hover:border-[#F59E0B] text-xs font-medium"
                  >
                    + {kit.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Peças */}
            <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <Package className="w-4 h-4 text-[#F59E0B]" /> Peças e Insumos
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                <input
                  type="text"
                  placeholder="Descrição da peça"
                  value={partName}
                  onChange={(e) => setPartName(e.target.value)}
                  className="col-span-2 min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
                />
                <input
                  type="text"
                  placeholder="Cód. OEM"
                  value={partOem}
                  onChange={(e) => setPartOem(e.target.value)}
                  className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono"
                />
                <input
                  type="number"
                  placeholder="Custo R$"
                  value={partCost}
                  onChange={(e) => setPartCost(Number(e.target.value))}
                  className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono"
                />
                <input
                  type="number"
                  placeholder="Margem %"
                  value={partMargin}
                  onChange={(e) => setPartMargin(Number(e.target.value))}
                  className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono"
                />
                <button
                  onClick={() => {
                    if (!partName.trim()) return;
                    const unit = Number(
                      (partCost * (1 + partMargin / 100)).toFixed(2)
                    );
                    persistSelectedOrder({
                      ...selectedOrder,
                      parts: [
                        ...selectedOrder.parts,
                        {
                          id: crypto.randomUUID(),
                          oemCode: partOem.trim() || "AVULSO",
                          name: partName.trim(),
                          quantity: 1,
                          costPrice: partCost,
                          marginPercent: partMargin,
                          unitPrice: unit,
                          totalPrice: unit,
                          approved: true,
                        },
                      ],
                    });
                    setPartName("");
                    setPartOem("");
                  }}
                  className="min-h-[44px] rounded-lg bg-[#F59E0B] text-[#0F1115] font-semibold text-xs flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Peça
                </button>
              </div>

              <div className="space-y-2">
                {selectedOrder.parts.map((p) => (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono text-[#F59E0B] mr-2">
                        {p.oemCode}
                      </span>
                      <strong>{p.name}</strong>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          persistSelectedOrder({
                            ...selectedOrder,
                            parts: selectedOrder.parts.map((item) =>
                              item.id === p.id
                                ? { ...item, approved: !item.approved }
                                : item
                            ),
                          })
                        }
                        className={`px-2 py-1 rounded text-[11px] font-semibold ${
                          p.approved
                            ? "bg-[#10B981]/15 text-[#10B981]"
                            : "bg-[#F59E0B]/15 text-[#F59E0B]"
                        }`}
                      >
                        {p.approved ? "Aprovado" : "Pendente"}
                      </button>
                      <span className="font-mono tabular-nums font-semibold">
                        {formatCurrencyBRL(p.totalPrice)}
                      </span>
                      <button
                        onClick={() =>
                          persistSelectedOrder({
                            ...selectedOrder,
                            parts: selectedOrder.parts.filter(
                              (item) => item.id !== p.id
                            ),
                          })
                        }
                        className="text-[#EF4444] p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Serviços */}
            <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <Wrench className="w-4 h-4 text-[#F59E0B]" /> Mão de Obra
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Descrição do serviço"
                  value={svcDesc}
                  onChange={(e) => setSvcDesc(e.target.value)}
                  className="flex-1 min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
                />
                <input
                  type="number"
                  placeholder="Valor R$"
                  value={svcPrice}
                  onChange={(e) => setSvcPrice(Number(e.target.value))}
                  className="w-28 min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono"
                />
                <button
                  onClick={() => {
                    if (!svcDesc.trim()) return;
                    persistSelectedOrder({
                      ...selectedOrder,
                      services: [
                        ...selectedOrder.services,
                        {
                          id: crypto.randomUUID(),
                          description: svcDesc.trim(),
                          estimatedMinutes: 60,
                          trackedSeconds: 0,
                          isTimerRunning: false,
                          hourlyRate: svcPrice,
                          totalPrice: svcPrice,
                          approved: true,
                        },
                      ],
                    });
                    setSvcDesc("");
                  }}
                  className="min-h-[44px] px-4 rounded-lg bg-[#F59E0B] text-[#0F1115] font-semibold text-xs flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" /> Serviço
                </button>
              </div>

              <div className="space-y-2">
                {selectedOrder.services.map((s) => (
                  <div
                    key={s.id}
                    className="p-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium">{s.description}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[var(--muted-foreground)] flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {formatTimer(s.trackedSeconds)}
                      </span>
                      <button
                        onClick={() =>
                          persistSelectedOrder({
                            ...selectedOrder,
                            services: selectedOrder.services.map((item) =>
                              item.id === s.id
                                ? { ...item, isTimerRunning: !item.isTimerRunning }
                                : item
                            ),
                          })
                        }
                        className="px-2 py-1 rounded border border-[var(--border)] hover:border-[#F59E0B]"
                      >
                        {s.isTimerRunning ? (
                          <Pause className="w-3.5 h-3.5 text-[#EF4444]" />
                        ) : (
                          <Play className="w-3.5 h-3.5 text-[#10B981]" />
                        )}
                      </button>
                      <span className="font-mono tabular-nums font-semibold">
                        {formatCurrencyBRL(s.totalPrice)}
                      </span>
                      <button
                        onClick={() =>
                          persistSelectedOrder({
                            ...selectedOrder,
                            services: selectedOrder.services.filter(
                              (item) => item.id !== s.id
                            ),
                          })
                        }
                        className="text-[#EF4444] p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Coluna Direita (5 cols) — Resumo Financeiro & Painel Privado */}
          <div
            className={`lg:col-span-5 space-y-4 ${
              mobileEditorTab === "items" ? "hidden lg:block" : ""
            }`}
          >
            <div className="p-5 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">Resumo da O.S.</h3>
                {cust && (
                  <span className="text-xs text-[var(--muted-foreground)]">
                    Cliente: <strong>{cust.name}</strong>
                  </span>
                )}
              </div>

              <div className="space-y-2 text-sm border-t border-b border-[var(--border)] py-3">
                <div className="flex justify-between">
                  <span className="text-[var(--muted-foreground)]">
                    Subtotal Peças
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatCurrencyBRL(selectedOrder.totalParts)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted-foreground)]">
                    Subtotal Mão de Obra
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatCurrencyBRL(selectedOrder.totalServices)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--muted-foreground)]">
                    Desconto (R$)
                  </span>
                  <input
                    type="number"
                    value={discountBrl}
                    onChange={(e) => setDiscountBrl(Number(e.target.value))}
                    onBlur={() => persistSelectedOrder(selectedOrder)}
                    className="w-24 px-2 py-1 rounded bg-[var(--background)] border border-[var(--border)] text-right font-mono text-xs"
                  />
                </div>
                <div className="flex justify-between text-base font-bold pt-2 border-t border-[var(--border)]">
                  <span>Total Geral Aprovado</span>
                  <span className="font-mono tabular-nums text-[#10B981]">
                    {formatCurrencyBRL(selectedOrder.grandTotal)}
                  </span>
                </div>
              </div>

              {/* Painel Privado da Oficina */}
              <div className="p-3 rounded-lg bg-[var(--background)] border border-[var(--border)] space-y-1.5 text-xs">
                <div className="font-semibold text-[#F59E0B] uppercase tracking-wider text-[10px]">
                  Painel Privado da Oficina (Oculto para o Cliente)
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted-foreground)]">
                    Custo Total de Peças:
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatCurrencyBRL(totalCostParts)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--muted-foreground)]">
                    Impostos Estimados (6%):
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatCurrencyBRL(estTaxes)}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-[#10B981]">
                  <span>Margem de Lucro Líquida:</span>
                  <span className="font-mono tabular-nums">
                    {formatCurrencyBRL(netProfit)} ({netMarginPct.toFixed(1)}%)
                  </span>
                </div>
              </div>

              {/* Ações */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => window.print()}
                  className="min-h-[44px] px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--secondary)] text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <FileText className="w-4 h-4" /> Imprimir PDF
                </button>
                <button
                  onClick={() => {
                    const url = `${window.location.origin}/orcamento/${selectedOrder.publicApprovalToken}`;
                    navigator.clipboard.writeText(url);
                    setFeedbackMsg("Link de aprovação copiado!");
                    setTimeout(() => setFeedbackMsg(null), 3000);
                  }}
                  className="min-h-[44px] px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--secondary)] text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-4 h-4" /> Copiar Link
                </button>
              </div>

              <button
                onClick={() => {
                  setPixAmount(selectedOrder.grandTotal);
                  setCardAmount(0);
                  setShowCheckout(true);
                }}
                className="w-full min-h-[44px] rounded-lg bg-[#10B981] text-[#0F1115] font-bold text-sm flex items-center justify-center gap-2 hover:opacity-90"
              >
                <DollarSign className="w-4 h-4" />
                Concluir e Faturar O.S.
              </button>

              {feedbackMsg && (
                <div className="p-2.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 text-[#10B981] text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {feedbackMsg}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Faturamento Multi-Pagamento */}
        {showCheckout && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-xl bg-[var(--card)] border border-[var(--border)] p-5 space-y-4">
              <h3 className="font-bold text-base">
                Faturamento Multi-Pagamento — O.S. #{selectedOrder.osNumber}
              </h3>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[var(--muted-foreground)] mb-1">
                    Valor no Pix / Dinheiro (R$)
                  </label>
                  <input
                    type="number"
                    value={pixAmount}
                    onChange={(e) => setPixAmount(Number(e.target.value))}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[var(--muted-foreground)] mb-1">
                      Valor no Cartão (R$)
                    </label>
                    <input
                      type="number"
                      value={cardAmount}
                      onChange={(e) => setCardAmount(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--muted-foreground)] mb-1">
                      Taxa Maquininha (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={cardFeePct}
                      onChange={(e) => setCardFeePct(Number(e.target.value))}
                      className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
                    />
                  </div>
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setShowCheckout(false)}
                  className="flex-1 min-h-[44px] rounded-lg border border-[var(--border)] text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleFinalizeAndBill}
                  className="flex-1 min-h-[44px] rounded-lg bg-[#10B981] text-[#0F1115] text-xs font-bold"
                >
                  Confirmar e Emitir Fiscal
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ============================================================================
  // VISÃO LISTA OPERACIONAL DE O.S. (/os)
  // ============================================================================
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por Placa, Cliente, Modelo ou Nº da O.S."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[44px] pl-9 pr-3 rounded-lg bg-[var(--card)] border border-[var(--border)] text-sm"
          />
        </div>
        <button
          onClick={handleCreateNewOs}
          className="min-h-[44px] px-4 rounded-lg bg-[#F59E0B] text-[#0F1115] font-bold text-sm flex items-center justify-center gap-1.5 hover:bg-[#D97706]"
        >
          <Plus className="w-4 h-4" /> Nova Ordem de Serviço
        </button>
      </div>

      {/* Abas com Contadores */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const count =
            tab.id === "all"
              ? orders.length
              : orders.filter((o) => o.status === tab.id).length;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold border flex items-center gap-2 ${
                activeTab === tab.id
                  ? "bg-[#F59E0B] text-[#0F1115] border-[#F59E0B]"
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

      {/* Tabela Densa (Desktop) */}
      <div className="hidden md:block rounded-lg bg-[var(--card)] border border-[var(--border)] overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)] bg-[var(--background)]/40">
              <th className="py-3 px-4">O.S.</th>
              <th className="py-3 px-4">Placa</th>
              <th className="py-3 px-4">Veículo / Motor</th>
              <th className="py-3 px-4">Cliente</th>
              <th className="py-3 px-4">Etapa</th>
              <th className="py-3 px-4 text-right">Valor Total</th>
              <th className="py-3 px-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {filteredOrders.map((os) => {
              const veh = vehicles[os.vehicleId];
              const cust = customers[os.customerId];
              return (
                <tr
                  key={os.id}
                  className="border-b border-[var(--border)]/60 last:border-0 hover:bg-[var(--secondary)]/30"
                >
                  <td className="py-3 px-4 font-mono font-bold text-[#F59E0B] tabular-nums">
                    #{os.osNumber}
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold">
                    {veh?.plate ?? "—"}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium">{veh?.model ?? "—"}</div>
                    <div className="text-xs text-[var(--muted-foreground)]">
                      {veh?.engineCode}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <span>{cust?.name ?? "—"}</span>
                      {cust?.whatsapp && (
                        <button
                          onClick={() =>
                            window.open(
                              `https://wa.me/${cust.whatsapp}`,
                              "_blank"
                            )
                          }
                          title="Abrir WhatsApp do Cliente"
                          className="text-[#10B981] hover:opacity-80"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs px-2 py-1 rounded font-semibold ${
                        STATUS_BADGE[os.status].cls
                      }`}
                    >
                      {STATUS_BADGE[os.status].label}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#10B981]">
                    {formatCurrencyBRL(os.grandTotal)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => setSelectedOrder(os)}
                      className="px-3 py-1.5 rounded bg-[#F59E0B] text-[#0F1115] font-semibold text-xs hover:bg-[#D97706]"
                    >
                      Abrir O.S.
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Cartões Compactos (Mobile / Android) */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {filteredOrders.map((os) => {
          const veh = vehicles[os.vehicleId];
          const cust = customers[os.customerId];
          return (
            <div
              key={os.id}
              onClick={() => setSelectedOrder(os)}
              className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#F59E0B]">
                  O.S. #{os.osNumber} • {veh?.plate}
                </span>
                <span className="font-mono font-bold text-[#10B981]">
                  {formatCurrencyBRL(os.grandTotal)}
                </span>
              </div>
              <div className="text-xs font-medium">
                {veh?.model} — {cust?.name}
              </div>
              <div className="flex items-center justify-between pt-1">
                <span
                  className={`text-[11px] px-2 py-0.5 rounded font-semibold ${
                    STATUS_BADGE[os.status].cls
                  }`}
                >
                  {STATUS_BADGE[os.status].label}
                </span>
                <span className="text-xs text-[#F59E0B] font-semibold">
                  Abrir O.S. →
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
