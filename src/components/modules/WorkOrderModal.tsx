"use client";

import React, { useState } from "react";
import { X, Plus, Trash2, Save, Wrench, Package } from "lucide-react";
import { formatCurrencyBRL } from "@/lib/utils";
import type {
  Vehicle,
  WorkOrder,
  WorkOrderPart,
  WorkOrderService,
  WorkOrderStatus,
} from "@/types/torqueos";

interface WorkOrderModalProps {
  order: WorkOrder;
  vehicle?: Vehicle;
  onClose: () => void;
  onSave: (updated: WorkOrder) => Promise<void>;
}

const STATUS_OPTIONS: { id: WorkOrderStatus; label: string }[] = [
  { id: "checkin", label: "Check-in / Diagnóstico" },
  { id: "awaiting_approval", label: "Aguardando Aprovação" },
  { id: "awaiting_parts", label: "Aguardando Peças" },
  { id: "in_progress", label: "Em Execução" },
  { id: "quality_check", label: "Controle de Qualidade" },
  { id: "ready_delivered", label: "Pronto / Entregue" },
];

export function WorkOrderModal({
  order,
  vehicle,
  onClose,
  onSave,
}: WorkOrderModalProps) {
  const [status, setStatus] = useState<WorkOrderStatus>(order.status);
  const [complaint, setComplaint] = useState(order.complaint);
  const [parts, setParts] = useState<WorkOrderPart[]>(order.parts);
  const [services, setServices] = useState<WorkOrderService[]>(order.services);

  // Quick add part
  const [partName, setPartName] = useState("");
  const [partOem, setPartOem] = useState("");
  const [partQty, setPartQty] = useState(1);
  const [partCost, setPartCost] = useState(100);
  const [partMargin, setPartMargin] = useState(40);

  // Quick add service
  const [svcDesc, setSvcDesc] = useState("");
  const [svcPrice, setSvcPrice] = useState(150);

  const totalParts = parts.reduce((acc, p) => acc + p.totalPrice, 0);
  const totalServices = services.reduce((acc, s) => acc + s.totalPrice, 0);
  const grandTotal = totalParts + totalServices;

  const handleAddPart = () => {
    if (!partName.trim()) return;
    const unitPrice = Number((partCost * (1 + partMargin / 100)).toFixed(2));
    const newPart: WorkOrderPart = {
      id: crypto.randomUUID(),
      oemCode: partOem.trim() || "OEM",
      name: partName.trim(),
      quantity: partQty,
      costPrice: partCost,
      marginPercent: partMargin,
      unitPrice,
      totalPrice: Number((unitPrice * partQty).toFixed(2)),
      approved: true,
    };
    setParts((prev) => [...prev, newPart]);
    setPartName("");
    setPartOem("");
  };

  const handleAddService = () => {
    if (!svcDesc.trim()) return;
    const newSvc: WorkOrderService = {
      id: crypto.randomUUID(),
      description: svcDesc.trim(),
      estimatedMinutes: 60,
      trackedSeconds: 0,
      isTimerRunning: false,
      hourlyRate: svcPrice,
      totalPrice: svcPrice,
      approved: true,
    };
    setServices((prev) => [...prev, newSvc]);
    setSvcDesc("");
  };

  const handleSave = async () => {
    await onSave({
      ...order,
      status,
      complaint,
      parts,
      services,
      totalParts,
      totalServices,
      grandTotal,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between bg-[var(--background)]/50">
          <div>
            <h2 className="font-bold text-lg text-[#F59E0B]">
              Ordem de Serviço #{order.osNumber}
            </h2>
            {vehicle && (
              <p className="text-xs text-[var(--muted-foreground)]">
                {vehicle.plate} • {vehicle.brand} {vehicle.model} ({vehicle.year})
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--secondary)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Status & Queixa */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs text-[var(--muted-foreground)] block mb-1">
                Status no Pátio
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as WorkOrderStatus)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs text-[var(--muted-foreground)] block mb-1">
                Queixa / Diagnóstico
              </label>
              <input
                type="text"
                value={complaint}
                onChange={(e) => setComplaint(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
              />
            </div>
          </div>

          {/* Peças */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <Package className="w-4 h-4 text-[#F59E0B]" /> Peças (
              {formatCurrencyBRL(totalParts)})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              <input
                type="text"
                placeholder="Nome da peça"
                value={partName}
                onChange={(e) => setPartName(e.target.value)}
                className="col-span-2 px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
              />
              <input
                type="text"
                placeholder="Cód OEM"
                value={partOem}
                onChange={(e) => setPartOem(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
              />
              <input
                type="number"
                placeholder="Custo R$"
                value={partCost}
                onChange={(e) => setPartCost(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
              />
              <input
                type="number"
                placeholder="Margem %"
                value={partMargin}
                onChange={(e) => setPartMargin(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
              />
              <button
                type="button"
                onClick={handleAddPart}
                className="px-3 py-1.5 rounded-lg bg-[#F59E0B] text-[#0F172A] font-semibold text-xs flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Peça
              </button>
            </div>
            {parts.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between text-xs p-2 rounded-lg bg-[var(--background)] border border-[var(--border)]"
              >
                <span>
                  {p.quantity}x <strong>{p.name}</strong> ({p.oemCode})
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[#10B981]">
                    {formatCurrencyBRL(p.totalPrice)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setParts((prev) => prev.filter((item) => item.id !== p.id))
                    }
                    className="text-[#EF4444]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Serviços */}
          <div className="space-y-2">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <Wrench className="w-4 h-4 text-[#F59E0B]" /> Mão de Obra (
              {formatCurrencyBRL(totalServices)})
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Descrição do serviço (ex: Troca de correia dentada)"
                value={svcDesc}
                onChange={(e) => setSvcDesc(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
              />
              <input
                type="number"
                placeholder="Valor R$"
                value={svcPrice}
                onChange={(e) => setSvcPrice(Number(e.target.value))}
                className="w-24 px-2.5 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
              />
              <button
                type="button"
                onClick={handleAddService}
                className="px-3 py-1.5 rounded-lg bg-[#F59E0B] text-[#0F172A] font-semibold text-xs flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Serviço
              </button>
            </div>
            {services.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between text-xs p-2 rounded-lg bg-[var(--background)] border border-[var(--border)]"
              >
                <span>{s.description}</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[#10B981]">
                    {formatCurrencyBRL(s.totalPrice)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setServices((prev) =>
                        prev.filter((item) => item.id !== s.id)
                      )
                    }
                    className="text-[#EF4444]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-[var(--border)] flex items-center justify-between bg-[var(--background)]/50">
          <div>
            <span className="text-xs text-[var(--muted-foreground)] block">
              Total Geral da O.S.
            </span>
            <span className="text-xl font-bold text-[#10B981]">
              {formatCurrencyBRL(grandTotal)}
            </span>
          </div>
          <button
            onClick={handleSave}
            className="px-5 py-2.5 rounded-lg bg-[#10B981] text-[#0F172A] font-bold text-sm flex items-center gap-2 hover:opacity-90"
          >
            <Save className="w-4 h-4" />
            Salvar O.S.
          </button>
        </div>
      </div>
    </div>
  );
}
