"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  MessageCircle,
  Play,
  Pause,
  Trash2,
  Eye,
  EyeOff,
  Printer,
  DollarSign,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  FileText,
  Plus,
} from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import type {
  Customer,
  Obd2TelemetryRecord,
  ServiceKit,
  TenantUser,
  Vehicle,
  WorkOrder,
  WorkOrderPart,
  WorkOrderService,
  WorkOrderStatus,
} from "@/types/torqueos";

interface OsEditorModuleProps {
  osId: string | null;
  onBackToPatio: () => void;
  onGoToCheckout: (osId: string) => void;
}

export function OsEditorModule({
  osId,
  onBackToPatio,
  onGoToCheckout,
}: OsEditorModuleProps) {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [order, setOrder] = useState<WorkOrder | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [mechanics, setMechanics] = useState<TenantUser[]>([]);
  const [kits, setKits] = useState<ServiceKit[]>([]);
  const [telemetry, setTelemetry] = useState<Obd2TelemetryRecord[]>([]);

  // Zona 1
  const [deliveryDate, setDeliveryDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [advisorName, setAdvisorName] = useState("Carlos Eduardo");

  // Zona 2 — Lançamento Rápido 1-Linha
  const [quickInput, setQuickInput] = useState("");
  const [quickType, setQuickType] = useState<"part" | "service">("part");
  const [quickPrice, setQuickPrice] = useState(150);
  const [pendingFutureItems, setPendingFutureItems] = useState<string[]>([]);

  // Zona 3 — Abas Secundárias
  const [bottomTab, setBottomTab] = useState<"checklist" | "obd2" | "notes">(
    "checklist"
  );
  const [fuelLevel, setFuelLevel] = useState(50);
  const [techNotes, setTechNotes] = useState("");

  // Zona 4 — Privacidade de Margem
  const [showMargin, setShowMargin] = useState(false);
  const [discountTotal, setDiscountTotal] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!activeTenant) return;
      let targetOs: WorkOrder | undefined;
      if (osId) {
        targetOs = await db.workOrders.get(osId);
      } else {
        targetOs = await db.workOrders
          .where("tenantId")
          .equals(activeTenant.id)
          .first();
      }
      if (!targetOs) return;
      setOrder(targetOs);
      setTechNotes(targetOs.complaint);

      const [veh, cust, users, kitList, obdList] = await Promise.all([
        db.vehicles.get(targetOs.vehicleId),
        db.customers.get(targetOs.customerId),
        db.tenantUsers.where("tenantId").equals(activeTenant.id).toArray(),
        db.serviceKits.where("tenantId").equals(activeTenant.id).toArray(),
        db.obd2Telemetry.where("workOrderId").equals(targetOs.id).toArray(),
      ]);
      setVehicle(veh ?? null);
      setCustomer(cust ?? null);
      setMechanics(users.filter((u) => u.role === "mechanic" || u.role === "owner"));
      setKits(kitList);
      setTelemetry(obdList);
    })();
  }, [osId, activeTenant]);

  // Cronômetro embutido na linha do serviço
  useEffect(() => {
    const timer = setInterval(() => {
      setOrder((prev) => {
        if (!prev) return null;
        if (!prev.services.some((s) => s.isTimerRunning)) return prev;
        return {
          ...prev,
          services: prev.services.map((s) =>
            s.isTimerRunning ? { ...s, trackedSeconds: s.trackedSeconds + 1 } : s
          ),
        };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  if (!order) {
    return (
      <div className="p-8 text-center text-sm text-[var(--muted-foreground)]">
        Nenhuma Ordem de Serviço selecionada. Volte ao Pátio para abrir ou criar uma O.S.
      </div>
    );
  }

  const saveOrder = async (updated: WorkOrder) => {
    if (!activeTenant) return;
    const totalParts = updated.parts
      .filter((p) => p.approved)
      .reduce((acc, p) => acc + p.totalPrice, 0);
    const totalServices = updated.services
      .filter((s) => s.approved)
      .reduce((acc, s) => acc + s.totalPrice, 0);
    const grandTotal = Math.max(0, totalParts + totalServices - discountTotal);

    const finalOs: WorkOrder = {
      ...updated,
      totalParts,
      totalServices,
      grandTotal,
      updatedAt: new Date().toISOString(),
    };
    setOrder(finalOs);
    await db.workOrders.put(finalOs);
    await enqueueSync("work_orders", finalOs.id, activeTenant.id, "update", finalOs);
    await refreshContext();
  };

  const handleQuickInsert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;

    // Verifica se digitou nome de Kit
    const matchedKit = kits.find((k) =>
      k.name.toLowerCase().includes(quickInput.toLowerCase())
    );
    if (matchedKit) {
      const newParts: WorkOrderPart[] = matchedKit.parts.map((p) => ({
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
      const newSvcs: WorkOrderService[] = matchedKit.services.map((s) => ({
        id: crypto.randomUUID(),
        description: s.description,
        estimatedMinutes: s.estimatedMinutes,
        trackedSeconds: 0,
        isTimerRunning: false,
        hourlyRate: s.hourlyRate,
        totalPrice: s.totalPrice,
        approved: true,
      }));
      await saveOrder({
        ...order,
        parts: [...order.parts, ...newParts],
        services: [...order.services, ...newSvcs],
      });
      setQuickInput("");
      return;
    }

    if (quickType === "part") {
      const newPart: WorkOrderPart = {
        id: crypto.randomUUID(),
        oemCode: "PDV-" + Math.floor(100 + Math.random() * 900),
        name: quickInput.trim(),
        quantity: 1,
        costPrice: Number((quickPrice * 0.65).toFixed(2)),
        marginPercent: 53,
        unitPrice: quickPrice,
        totalPrice: quickPrice,
        approved: true,
      };
      await saveOrder({ ...order, parts: [...order.parts, newPart] });
    } else {
      const newSvc: WorkOrderService = {
        id: crypto.randomUUID(),
        description: quickInput.trim(),
        mechanicId: mechanics[0]?.id,
        estimatedMinutes: 60,
        trackedSeconds: 0,
        isTimerRunning: false,
        hourlyRate: quickPrice,
        totalPrice: quickPrice,
        approved: true,
      };
      await saveOrder({ ...order, services: [...order.services, newSvc] });
    }
    setQuickInput("");
  };

  // Regra de Aprovação Parcial (OnMotor)
  const handlePartialApproval = async () => {
    if (!activeTenant || !vehicle) return;
    const declinedParts = order.parts.filter((p) => !p.approved).map((p) => p.name);
    const declinedSvcs = order.services
      .filter((s) => !s.approved)
      .map((s) => s.description);
    const declined = [...declinedParts, ...declinedSvcs];

    if (declined.length > 0) {
      setPendingFutureItems((prev) => [...prev, ...declined]);
      await db.crmReminders.put({
        id: crypto.randomUUID(),
        tenantId: activeTenant.id,
        customerId: order.customerId,
        vehicleId: order.vehicleId,
        reason: `Itens pendentes da O.S. #${order.osNumber}: ${declined.join(", ")}`,
        predictedServiceDate: new Date(Date.now() + 30 * 86400000)
          .toISOString()
          .slice(0, 10),
        status: "pending",
        createdAt: new Date().toISOString(),
      });
    }

    await saveOrder({
      ...order,
      status: "in_progress",
      customerApprovedAt: new Date().toISOString(),
    });
    setFeedback(
      declined.length > 0
        ? `Orçamento aprovado! ${declined.length} item(ns) movido(s) para Serviços Pendentes / Futuros (CRM).`
        : "Orçamento aprovado e O.S. em execução!"
    );
    setTimeout(() => setFeedback(null), 5000);
  };

  const formatTimer = (secs: number) => {
    const h = Math.floor(secs / 3600).toString().padStart(2, "0");
    const m = Math.floor((secs % 3600) / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${h}:${m}:${s}`;
  };

  const totalCostParts = order.parts
    .filter((p) => p.approved)
    .reduce((acc, p) => acc + p.costPrice * p.quantity, 0);
  const totalCommission = order.totalServices * 0.3;
  const realNetProfit = order.grandTotal - totalCostParts - totalCommission;
  const realMarginPct =
    order.grandTotal > 0 ? (realNetProfit / order.grandTotal) * 100 : 0;

  return (
    <div className="space-y-4">
      {/* ZONA 1 — Cabeçalho Compacto do Veículo & Cliente */}
      <div className="p-3.5 rounded-lg bg-[var(--card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onBackToPatio}
            className="min-h-[44px] px-3 rounded-lg border border-[var(--border)] hover:bg-[var(--secondary)] text-xs font-semibold flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Pátio
          </button>

          {/* Placa Mercosul */}
          <div className="px-3 py-1 rounded border-2 border-blue-700 bg-white text-slate-900 font-mono font-extrabold text-sm tracking-wider">
            {vehicle?.plate ?? "SEM-PLACA"}
          </div>

          <div className="text-xs">
            <div className="font-bold text-sm">
              O.S. <span className="font-mono tabular-nums">#{order.osNumber}</span> —{" "}
              {vehicle?.brand} {vehicle?.model} ({vehicle?.year})
            </div>
            <div className="text-[var(--muted-foreground)] font-mono">
              Motor: {vehicle?.engineCode} • KM:{" "}
              {vehicle?.currentKm.toLocaleString("pt-BR")} km
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="px-2.5 py-1.5 rounded bg-[var(--background)] border border-[var(--border)]">
            Cliente: <strong>{customer?.name ?? "—"}</strong>
          </div>
          {customer?.whatsapp && (
            <button
              onClick={() => window.open(`https://wa.me/${customer.whatsapp}`, "_blank")}
              className="min-h-[44px] px-3 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" /> WhatsApp
            </button>
          )}
          <select
            value={order.status}
            onChange={(e) =>
              saveOrder({ ...order, status: e.target.value as WorkOrderStatus })
            }
            className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-semibold"
          >
            <option value="checkin">Orçamento</option>
            <option value="awaiting_approval">Aguardando Aprovação</option>
            <option value="in_progress">Aprovada / Em Execução</option>
            <option value="quality_check">Pronta para Entrega</option>
            <option value="ready_delivered">Finalizada</option>
          </select>
          <input
            type="date"
            value={deliveryDate}
            onChange={(e) => setDeliveryDate(e.target.value)}
            className="min-h-[44px] px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
            title="Previsão de Entrega"
          />
          <input
            type="text"
            value={advisorName}
            onChange={(e) => setAdvisorName(e.target.value)}
            className="min-h-[44px] w-32 px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)]"
            placeholder="Consultor"
          />
        </div>
      </div>

      {/* ZONAS 2, 3 e 4 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Área Central (8 colunas) */}
        <div className="xl:col-span-8 space-y-4">
          {/* ZONA 2 — Lançamento Rápido PDV */}
          <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
            <form onSubmit={handleQuickInsert} className="flex flex-wrap gap-2">
              <select
                value={quickType}
                onChange={(e) => setQuickType(e.target.value as "part" | "service")}
                className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-semibold"
              >
                <option value="part">Peça</option>
                <option value="service">Serviço</option>
              </select>
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="Digite código, peça, serviço ou nome do Kit e aperte Enter..."
                className="flex-1 min-w-[200px] min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
              />
              <input
                type="number"
                value={quickPrice}
                onChange={(e) => setQuickPrice(Number(e.target.value))}
                className="w-28 min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm font-mono tabular-nums"
                placeholder="R$"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-lg bg-[#F59E0B] text-[#0F1115] font-bold text-xs flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Inserir
              </button>
            </form>

            {/* Tabela Unificada de Itens */}
            <div className="overflow-x-auto border border-[var(--border)] rounded-lg">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--background)]/60 text-[var(--muted-foreground)]">
                    <th className="py-2 px-2.5">Aprov.</th>
                    <th className="py-2 px-2.5">Tipo</th>
                    <th className="py-2 px-2.5">Código</th>
                    <th className="py-2 px-2.5">Descrição</th>
                    <th className="py-2 px-2.5">Mecânico / Tempo</th>
                    <th className="py-2 px-2.5 text-right">Qtd</th>
                    <th className="py-2 px-2.5 text-right">Subtotal</th>
                    <th className="py-2 px-2.5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {order.parts.map((p) => (
                    <tr
                      key={p.id}
                      className="border-b border-[var(--border)]/60 last:border-0"
                    >
                      <td className="py-2 px-2.5">
                        <input
                          type="checkbox"
                          checked={p.approved}
                          onChange={() =>
                            saveOrder({
                              ...order,
                              parts: order.parts.map((item) =>
                                item.id === p.id
                                  ? { ...item, approved: !item.approved }
                                  : item
                              ),
                            })
                          }
                          className="w-4 h-4 accent-[#F59E0B]"
                        />
                      </td>
                      <td className="py-2 px-2.5 font-semibold">Peça</td>
                      <td className="py-2 px-2.5 font-mono">{p.oemCode}</td>
                      <td className="py-2 px-2.5 font-medium">{p.name}</td>
                      <td className="py-2 px-2.5 text-[var(--muted-foreground)]">—</td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                        {p.quantity}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold">
                        {formatCurrencyBRL(p.totalPrice)}
                      </td>
                      <td className="py-2 px-2.5 text-right">
                        <button
                          onClick={() =>
                            saveOrder({
                              ...order,
                              parts: order.parts.filter((i) => i.id !== p.id),
                            })
                          }
                          className="text-red-500 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {order.services.map((s) => (
                    <tr
                      key={s.id}
                      className="border-b border-[var(--border)]/60 last:border-0"
                    >
                      <td className="py-2 px-2.5">
                        <input
                          type="checkbox"
                          checked={s.approved}
                          onChange={() =>
                            saveOrder({
                              ...order,
                              services: order.services.map((item) =>
                                item.id === s.id
                                  ? { ...item, approved: !item.approved }
                                  : item
                              ),
                            })
                          }
                          className="w-4 h-4 accent-[#F59E0B]"
                        />
                      </td>
                      <td className="py-2 px-2.5 font-semibold text-blue-500">
                        Serviço
                      </td>
                      <td className="py-2 px-2.5 font-mono">MO-01</td>
                      <td className="py-2 px-2.5 font-medium">{s.description}</td>
                      <td className="py-2 px-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono tabular-nums">
                            {formatTimer(s.trackedSeconds)}
                          </span>
                          <button
                            onClick={() =>
                              saveOrder({
                                ...order,
                                services: order.services.map((item) =>
                                  item.id === s.id
                                    ? { ...item, isTimerRunning: !item.isTimerRunning }
                                    : item
                                ),
                              })
                            }
                            className="px-1.5 py-0.5 rounded border border-[var(--border)]"
                          >
                            {s.isTimerRunning ? (
                              <Pause className="w-3 h-3 text-red-500" />
                            ) : (
                              <Play className="w-3 h-3 text-emerald-500" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono">1</td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold">
                        {formatCurrencyBRL(s.totalPrice)}
                      </td>
                      <td className="py-2 px-2.5 text-right">
                        <button
                          onClick={() =>
                            saveOrder({
                              ...order,
                              services: order.services.filter((i) => i.id !== s.id),
                            })
                          }
                          className="text-red-500 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                onClick={handlePartialApproval}
                className="min-h-[44px] px-4 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                Aprovar Orçamento (Itens Marcados)
              </button>
              {pendingFutureItems.length > 0 && (
                <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                  Serviços Pendentes / Futuros: {pendingFutureItems.join(", ")}
                </span>
              )}
            </div>
          </div>

          {/* ZONA 3 — Abas Secundárias Integradas */}
          <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
            <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-2">
              {[
                { id: "checklist", label: "Checklist de Entrada", icon: ClipboardCheck },
                { id: "obd2", label: "Diagnósticos OBD2 / IA", icon: Cpu },
                { id: "notes", label: "Observações Técnicas / Laudo", icon: FileText },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() =>
                      setBottomTab(t.id as "checklist" | "obd2" | "notes")
                    }
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                      bottomTab === t.id
                        ? "bg-[#F59E0B] text-[#0F1115]"
                        : "hover:bg-[var(--secondary)]"
                    }`}
                  >
                    <Icon className="w-4 h-4" /> {t.label}
                  </button>
                );
              })}
            </div>

            {bottomTab === "checklist" && (
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <div>
                  Combustível: <strong>{fuelLevel}%</strong>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={fuelLevel}
                    onChange={(e) => setFuelLevel(Number(e.target.value))}
                    className="ml-2 accent-[#F59E0B]"
                  />
                </div>
                <span className="text-[var(--muted-foreground)]">
                  KM Entrada: {vehicle?.currentKm.toLocaleString("pt-BR")} km
                </span>
              </div>
            )}

            {bottomTab === "obd2" && (
              <div className="text-xs space-y-1">
                {telemetry.length === 0 ? (
                  <p className="text-[var(--muted-foreground)]">
                    Nenhum diagnóstico OBD2 anexado a esta O.S. ainda.
                  </p>
                ) : (
                  telemetry.map((t) => (
                    <div
                      key={t.id}
                      className="p-2 rounded bg-[var(--background)] border border-[var(--border)] font-mono"
                    >
                      {t.protocol} • DTCs:{" "}
                      {t.dtcs.map((d) => d.code).join(", ") || "Sem falhas"}
                    </div>
                  ))
                )}
              </div>
            )}

            {bottomTab === "notes" && (
              <textarea
                rows={3}
                value={techNotes}
                onChange={(e) => setTechNotes(e.target.value)}
                onBlur={() => saveOrder({ ...order, complaint: techNotes })}
                className="w-full p-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
                placeholder="Laudo técnico e observações..."
              />
            )}
          </div>
        </div>

        {/* ZONA 4 — Painel Lateral Direito Fixo */}
        <div className="xl:col-span-4 p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
            <h3 className="font-bold text-sm">Resumo Financeiro</h3>
            <button
              onClick={() => setShowMargin((v) => !v)}
              title="Privacidade de Margem do Dono"
              className="p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--secondary)]"
            >
              {showMargin ? (
                <EyeOff className="w-4 h-4 text-[#F59E0B]" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[var(--muted-foreground)]">Total de Peças</span>
              <span className="font-mono tabular-nums">
                {formatCurrencyBRL(order.totalParts)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--muted-foreground)]">Total de Serviços</span>
              <span className="font-mono tabular-nums">
                {formatCurrencyBRL(order.totalServices)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[var(--muted-foreground)]">Descontos (R$)</span>
              <input
                type="number"
                value={discountTotal}
                onChange={(e) => setDiscountTotal(Number(e.target.value))}
                onBlur={() => saveOrder(order)}
                className="w-24 px-2 py-1 rounded bg-[var(--background)] border border-[var(--border)] text-right font-mono text-xs"
              />
            </div>
            <div className="flex justify-between text-lg font-bold pt-2 border-t border-[var(--border)]">
              <span>Total Geral</span>
              <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatCurrencyBRL(order.grandTotal)}
              </span>
            </div>
          </div>

          {showMargin && (
            <div className="p-3 rounded-lg bg-[var(--background)] border border-amber-500/40 space-y-1 text-xs">
              <div className="font-bold text-[#F59E0B]">
                Margem Real do Dono (Privado)
              </div>
              <div className="flex justify-between">
                <span>Custo Total Peças:</span>
                <span className="font-mono tabular-nums">
                  {formatCurrencyBRL(totalCostParts)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Comissão Mecânicos (30%):</span>
                <span className="font-mono tabular-nums">
                  {formatCurrencyBRL(totalCommission)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-emerald-500">
                <span>Lucro Líquido Real:</span>
                <span className="font-mono tabular-nums">
                  {formatCurrencyBRL(realNetProfit)} ({realMarginPct.toFixed(1)}%)
                </span>
              </div>
            </div>
          )}

          <div className="space-y-2 pt-2">
            <button
              onClick={() => {
                const link = `${window.location.origin}/orcamento/${order.publicApprovalToken}`;
                const msg = `Olá ${customer?.name ?? ""}! Segue o orçamento da O.S. #${order.osNumber} (${vehicle?.plate} - ${vehicle?.model}) no valor de ${formatCurrencyBRL(order.grandTotal)}. Acesse para aprovar: ${link}`;
                window.open(
                  `https://wa.me/${customer?.whatsapp ?? ""}?text=${encodeURIComponent(
                    msg
                  )}`,
                  "_blank"
                );
              }}
              className="w-full min-h-[44px] rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" /> Enviar Orçamento WhatsApp
            </button>

            <button
              onClick={() => window.print()}
              className="w-full min-h-[44px] rounded-lg border border-[var(--border)] hover:bg-[var(--secondary)] font-semibold text-xs flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" /> Imprimir O.S. (A4 / Térmica 80mm)
            </button>

            <button
              onClick={() => onGoToCheckout(order.id)}
              className="w-full min-h-[44px] rounded-lg bg-[#F59E0B] text-[#0F1115] font-bold text-sm flex items-center justify-center gap-2"
            >
              <DollarSign className="w-4 h-4" /> Faturar / Fechar Caixa
            </button>
          </div>

          {feedback && (
            <div className="p-2.5 rounded-lg bg-emerald-500/15 text-emerald-500 text-xs">
              {feedback}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
