"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Copy,
  Trash2,
  Plus,
  Package,
  Wrench,
  X,
} from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import type {
  Customer,
  Vehicle,
  WorkOrder,
  WorkOrderPart,
  WorkOrderService,
  WorkOrderStatus,
} from "@/types/torqueos";

interface OsEditorModuleProps {
  osId: string | null;
  onBackToList: () => void;
}

export function OsEditorModule({ osId, onBackToList }: OsEditorModuleProps) {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [existingOs, setExistingOs] = useState<WorkOrder | null>(null);
  const [clients, setClients] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  // Campos Print 3
  const [clientId, setClientId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [status, setStatus] = useState<WorkOrderStatus>("in_progress");
  const [complaint, setComplaint] = useState("");
  const [diagnosis, setDiagnosis] = useState("");

  // Checklist de Entrada (Print 3)
  const [chkDocKey, setChkDocKey] = useState(true);
  const [chkSpareJack, setChkSpareJack] = useState(true);
  const [chkNoDamage, setChkNoDamage] = useState(false);
  const [chkFuelQuarter, setChkFuelQuarter] = useState(true);

  // Peças e Serviços (Print 4)
  const [parts, setParts] = useState<WorkOrderPart[]>([]);
  const [services, setServices] = useState<WorkOrderService[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [itemType, setItemType] = useState<"part" | "service">("part");
  const [itemDesc, setItemDesc] = useState("");
  const [itemQty, setItemQty] = useState(1);
  const [itemPrice, setItemPrice] = useState(0);

  // Pagamento & Desconto (Print 4)
  const [discount, setDiscount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("PIX");
  const [isPaid, setIsPaid] = useState(false);

  useEffect(() => {
    (async () => {
      if (!activeTenant) return;
      const [cList, vList] = await Promise.all([
        db.customers.where("tenantId").equals(activeTenant.id).toArray(),
        db.vehicles.where("tenantId").equals(activeTenant.id).toArray(),
      ]);
      setClients(cList);
      setVehicles(vList);

      if (osId) {
        const os = await db.workOrders.get(osId);
        if (os) {
          setExistingOs(os);
          setClientId(os.customerId);
          setVehicleId(os.vehicleId);
          setStatus(os.status);
          setComplaint(os.complaint);
          setParts(os.parts);
          setServices(os.services);
          setIsPaid(os.status === "ready_delivered");
          return;
        }
      }
      if (cList.length > 0) setClientId(cList[0].id);
      if (vList.length > 0) setVehicleId(vList[0].id);
    })();
  }, [osId, activeTenant]);

  const totalParts = parts.reduce((a, p) => a + p.totalPrice, 0);
  const totalServices = services.reduce((a, s) => a + s.totalPrice, 0);
  const grandTotal = Math.max(0, totalParts + totalServices - discount);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemDesc.trim()) return;
    const total = Number((itemQty * itemPrice).toFixed(2));
    if (itemType === "part") {
      setParts((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          oemCode: "PECA",
          name: itemDesc.trim(),
          quantity: itemQty,
          costPrice: Number((itemPrice * 0.65).toFixed(2)),
          marginPercent: 53,
          unitPrice: itemPrice,
          totalPrice: total,
          approved: true,
        },
      ]);
    } else {
      setServices((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          description: itemDesc.trim(),
          estimatedMinutes: 60,
          trackedSeconds: 0,
          isTimerRunning: false,
          hourlyRate: itemPrice,
          totalPrice: total,
          approved: true,
        },
      ]);
    }
    setItemDesc("");
    setItemQty(1);
    setItemPrice(0);
    setShowAddForm(false);
  };

  const handleSave = async () => {
    if (!activeTenant) return;
    const now = new Date().toISOString();
    const allOs = await db.workOrders
      .where("tenantId")
      .equals(activeTenant.id)
      .toArray();
    const nextNum =
      allOs.reduce((max, o) => Math.max(max, o.osNumber), 1000) + 1;

    const finalOs: WorkOrder = {
      id: existingOs?.id ?? crypto.randomUUID(),
      tenantId: activeTenant.id,
      osNumber: existingOs?.osNumber ?? nextNum,
      customerId: clientId || clients[0]?.id || "",
      vehicleId: vehicleId || vehicles[0]?.id || "",
      status: isPaid ? "ready_delivered" : status,
      publicApprovalToken:
        existingOs?.publicApprovalToken ?? `os-${nextNum}-${Date.now()}`,
      complaint: complaint.trim() || "Ordem de Serviço",
      parts,
      services,
      totalParts,
      totalServices,
      grandTotal,
      createdAt: existingOs?.createdAt ?? now,
      updatedAt: now,
    };

    await db.workOrders.put(finalOs);
    await enqueueSync(
      "work_orders",
      finalOs.id,
      activeTenant.id,
      existingOs ? "update" : "create",
      finalOs
    );

    if (isPaid) {
      await db.financialTransactions.put({
        id: crypto.randomUUID(),
        tenantId: activeTenant.id,
        workOrderId: finalOs.id,
        type: "income",
        category: "Ordem de Serviço",
        description: `OS #${finalOs.osNumber} (${paymentMethod})`,
        amount: finalOs.grandTotal,
        dueDate: now.slice(0, 10),
        paidAt: now,
        status: "paid",
        createdAt: now,
      });
    }

    await refreshContext();
    onBackToList();
  };

  const handleDelete = async () => {
    if (!existingOs || !activeTenant) return;
    if (!window.confirm(`Excluir OS #${existingOs.osNumber}?`)) return;
    await db.workOrders.delete(existingOs.id);
    await enqueueSync("work_orders", existingOs.id, activeTenant.id, "delete", {
      id: existingOs.id,
    });
    await refreshContext();
    onBackToList();
  };

  return (
    <div className="space-y-4 pb-24 max-w-2xl mx-auto">
      {/* Top Bar (Print 3) */}
      <div className="flex items-center justify-between py-2 border-b border-[var(--border)]">
        <div className="flex items-center gap-3">
          <button onClick={onBackToList} className="p-2 rounded-lg hover:bg-[var(--secondary)]">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h2 className="font-bold text-lg font-mono">
            {existingOs ? `OS #${existingOs.osNumber}` : "Nova OS"}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {existingOs && (
            <button
              onClick={() => {
                navigator.clipboard.writeText(
                  `${window.location.origin}/orcamento/${existingOs.publicApprovalToken}`
                );
              }}
              className="p-2 rounded-lg hover:bg-[var(--secondary)]"
              title="Copiar link"
            >
              <Copy className="w-5 h-5" />
            </button>
          )}
          {existingOs && (
            <button
              onClick={handleDelete}
              className="p-2 rounded-lg text-red-500 hover:bg-red-500/10"
              title="Excluir OS"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Campos Principais (Print 3) */}
      <div className="space-y-3 text-sm">
        <div>
          <label className="text-xs text-[var(--muted-foreground)] block mb-1">
            Cliente
          </label>
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="w-full min-h-[48px] px-3 rounded-xl bg-[var(--card)] border border-[var(--border)]"
          >
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs text-[var(--muted-foreground)] block mb-1">
            Veículo
          </label>
          <select
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="w-full min-h-[48px] px-3 rounded-xl bg-[var(--card)] border border-[var(--border)]"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.brand} {v.model} ({v.plate})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs text-[var(--muted-foreground)] block mb-1">
            Status da OS
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as WorkOrderStatus)}
            className="w-full min-h-[48px] px-3 rounded-xl bg-[var(--card)] border border-[var(--border)]"
          >
            <option value="checkin">Orçamento</option>
            <option value="awaiting_parts">Aguardando Peças</option>
            <option value="in_progress">Em Execução</option>
            <option value="ready_delivered">Finalizada</option>
          </select>
        </div>

        <div>
          <label className="text-xs text-[var(--muted-foreground)] block mb-1">
            Queixa / Solicitação do Cliente
          </label>
          <textarea
            rows={2}
            value={complaint}
            onChange={(e) => setComplaint(e.target.value)}
            className="w-full p-3 rounded-xl bg-[var(--card)] border border-[var(--border)]"
          />
        </div>

        <div>
          <label className="text-xs text-[var(--muted-foreground)] block mb-1">
            Diagnóstico Técnico
          </label>
          <textarea
            rows={2}
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
            placeholder="Óleo vencido e pastilhas dianteiras no limite."
            className="w-full p-3 rounded-xl bg-[var(--card)] border border-[var(--border)]"
          />
        </div>
      </div>

      {/* Checklist de Entrada (Print 3) */}
      <div className="space-y-2.5 pt-2">
        <h3 className="font-bold text-sm">Checklist de Entrada</h3>
        {[
          { label: "Documento / Chave", val: chkDocKey, set: setChkDocKey },
          { label: "Estepe / Macaco", val: chkSpareJack, set: setChkSpareJack },
          { label: "Sem avarias externas", val: chkNoDamage, set: setChkNoDamage },
          {
            label: "Combustível acima de 1/4",
            val: chkFuelQuarter,
            set: setChkFuelQuarter,
          },
        ].map((chk) => (
          <label
            key={chk.label}
            className="flex items-center justify-between py-1.5 text-sm cursor-pointer"
          >
            <span>{chk.label}</span>
            <input
              type="checkbox"
              checked={chk.val}
              onChange={(e) => chk.set(e.target.checked)}
              className="w-5 h-5 accent-[#F59E0B] rounded"
            />
          </label>
        ))}
      </div>

      {/* Peças e Serviços (Print 4) */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm">Peças e Serviços</h3>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="px-4 py-2 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> Adicionar Item
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddItem}
            className="p-3 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-2 text-xs"
          >
            <div className="grid grid-cols-3 gap-2">
              <select
                value={itemType}
                onChange={(e) => setItemType(e.target.value as "part" | "service")}
                className="min-h-[42px] px-2 rounded-lg bg-[var(--background)] border border-[var(--border)]"
              >
                <option value="part">Peça</option>
                <option value="service">Serviço</option>
              </select>
              <input
                type="number"
                min={1}
                value={itemQty}
                onChange={(e) => setItemQty(Number(e.target.value))}
                placeholder="Qtd"
                className="min-h-[42px] px-2 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
              />
              <input
                type="number"
                step="0.01"
                value={itemPrice}
                onChange={(e) => setItemPrice(Number(e.target.value))}
                placeholder="Valor R$"
                className="min-h-[42px] px-2 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
              />
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={itemDesc}
                onChange={(e) => setItemDesc(e.target.value)}
                placeholder="Descrição da peça ou serviço"
                className="flex-1 min-h-[42px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
                required
              />
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-lg bg-[#F59E0B] text-[#0F1115] font-bold"
              >
                Inserir
              </button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {parts.map((p) => (
            <div
              key={p.id}
              className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Package className="w-5 h-5 text-[var(--muted-foreground)] shrink-0" />
                <div className="min-w-0">
                  <div className="font-medium text-sm truncate">{p.name}</div>
                  <div className="text-xs text-[var(--muted-foreground)] font-mono">
                    {p.quantity}x {formatCurrencyBRL(p.unitPrice)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono font-bold text-sm">
                  {formatCurrencyBRL(p.totalPrice)}
                </span>
                <button
                  onClick={() =>
                    setParts((prev) => prev.filter((x) => x.id !== p.id))
                  }
                  className="text-[var(--muted-foreground)] hover:text-red-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}

          {services.map((s) => (
            <div
              key={s.id}
              className="p-3.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Wrench className="w-5 h-5 text-[var(--muted-foreground)] shrink-0" />
                <div className="min-w-0">
                  <div className="font-medium text-sm truncate">
                    {s.description}
                  </div>
                  <div className="text-xs text-[var(--muted-foreground)] font-mono">
                    1x {formatCurrencyBRL(s.totalPrice)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono font-bold text-sm">
                  {formatCurrencyBRL(s.totalPrice)}
                </span>
                <button
                  onClick={() =>
                    setServices((prev) => prev.filter((x) => x.id !== s.id))
                  }
                  className="text-[var(--muted-foreground)] hover:text-red-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Desconto, Pagamento e Toggle OS Paga (Print 4) */}
      <div className="grid grid-cols-2 gap-3 pt-2 text-sm">
        <div>
          <label className="text-xs text-[var(--muted-foreground)] block mb-1">
            Desconto (R$)
          </label>
          <input
            type="number"
            step="0.01"
            value={discount}
            onChange={(e) => setDiscount(Number(e.target.value))}
            className="w-full min-h-[48px] px-3 rounded-xl bg-[var(--card)] border border-[var(--border)] font-mono"
          />
        </div>
        <div>
          <label className="text-xs text-[var(--muted-foreground)] block mb-1">
            Pagamento
          </label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="w-full min-h-[48px] px-3 rounded-xl bg-[var(--card)] border border-[var(--border)]"
          >
            <option value="PIX">PIX</option>
            <option value="Dinheiro">Dinheiro</option>
            <option value="Cartão">Cartão</option>
          </select>
        </div>
      </div>

      <label className="flex items-center justify-between py-2 text-sm cursor-pointer">
        <span>OS Paga (lançar no financeiro)</span>
        <input
          type="checkbox"
          checked={isPaid}
          onChange={(e) => setIsPaid(e.target.checked)}
          className="w-5 h-5 accent-[#F59E0B]"
        />
      </label>

      <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
        <span className="font-bold text-sm">TOTAL DA OS</span>
        <span className="font-mono font-extrabold text-xl text-[#F59E0B]">
          {formatCurrencyBRL(grandTotal)}
        </span>
      </div>

      <button
        onClick={handleSave}
        className="w-full min-h-[50px] rounded-full bg-[#F59E0B] hover:bg-[#D97706] text-[#0F1115] font-bold text-sm"
      >
        Salvar Ordem de Serviço
      </button>
    </div>
  );
}
