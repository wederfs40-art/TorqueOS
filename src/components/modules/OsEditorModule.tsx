"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Play,
  Pause,
  Save,
  BookOpen,
} from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import type {
  CatalogPart,
  Customer,
  TenantUser,
  Vehicle,
  WorkOrder,
  WorkOrderPart,
  WorkOrderService,
  WorkOrderStatus,
} from "@/types/torqueos";

interface OsEditorModuleProps {
  osId: string | null; // null = Nova O.S.
  onBackToList: () => void;
}

export function OsEditorModule({ osId, onBackToList }: OsEditorModuleProps) {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [existingOs, setExistingOs] = useState<WorkOrder | null>(null);
  const [mechanics, setMechanics] = useState<TenantUser[]>([]);
  const [catalogParts, setCatalogParts] = useState<CatalogPart[]>([]);
  const [showCatalogPicker, setShowCatalogPicker] = useState(false);

  // Cabeçalho Editável
  const [plate, setPlate] = useState("");
  const [brandModel, setBrandModel] = useState("");
  const [year, setYear] = useState<number>(2022);
  const [engineCode, setEngineCode] = useState("");
  const [currentKm, setCurrentKm] = useState<number>(0);
  const [customerName, setCustomerName] = useState("");
  const [customerWhatsapp, setCustomerWhatsapp] = useState("");
  const [status, setStatus] = useState<WorkOrderStatus>("checkin");
  const [mechanicId, setMechanicId] = useState("");

  // Itens da O.S.
  const [parts, setParts] = useState<WorkOrderPart[]>([]);
  const [services, setServices] = useState<WorkOrderService[]>([]);

  // Formulário em linha única
  const [itemType, setItemType] = useState<"part" | "service">("part");
  const [itemCode, setItemCode] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemQty, setItemQty] = useState<number>(1);
  const [itemPrice, setItemPrice] = useState<number>(0);

  useEffect(() => {
    (async () => {
      if (!activeTenant) return;
      const [users, cat] = await Promise.all([
        db.tenantUsers.where("tenantId").equals(activeTenant.id).toArray(),
        db.catalogParts.toArray(),
      ]);
      const mechs = users.filter(
        (u) => u.role === "mechanic" || u.role === "owner"
      );
      setMechanics(mechs);
      if (mechs.length > 0) setMechanicId(mechs[0].id);
      setCatalogParts(cat);

      if (osId) {
        const os = await db.workOrders.get(osId);
        if (os) {
          setExistingOs(os);
          setStatus(os.status);
          setParts(os.parts);
          setServices(os.services);
          if (os.services[0]?.mechanicId) {
            setMechanicId(os.services[0].mechanicId);
          }

          const [veh, cust] = await Promise.all([
            db.vehicles.get(os.vehicleId),
            db.customers.get(os.customerId),
          ]);
          if (veh) {
            setPlate(veh.plate);
            setBrandModel(`${veh.brand} ${veh.model}`.trim());
            setYear(veh.year);
            setEngineCode(veh.engineCode);
            setCurrentKm(veh.currentKm);
          }
          if (cust) {
            setCustomerName(cust.name);
            setCustomerWhatsapp(cust.whatsapp || cust.phone);
          }
        }
      }
    })();
  }, [osId, activeTenant]);

  // Cronômetro embutido para serviços
  useEffect(() => {
    const timer = setInterval(() => {
      setServices((prev) => {
        if (!prev.some((s) => s.isTimerRunning)) return prev;
        return prev.map((s) =>
          s.isTimerRunning ? { ...s, trackedSeconds: s.trackedSeconds + 1 } : s
        );
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemDesc.trim()) return;

    if (itemType === "part") {
      const total = Number((itemQty * itemPrice).toFixed(2));
      setParts((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          oemCode: itemCode.trim() || "PECA",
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
      const total = Number((itemQty * itemPrice).toFixed(2));
      setServices((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          description: itemDesc.trim(),
          mechanicId,
          estimatedMinutes: 60,
          trackedSeconds: 0,
          isTimerRunning: false,
          hourlyRate: itemPrice,
          totalPrice: total,
          approved: true,
        },
      ]);
    }

    setItemCode("");
    setItemDesc("");
    setItemQty(1);
    setItemPrice(0);
  };

  const totalParts = parts.reduce((acc, p) => acc + p.totalPrice, 0);
  const totalServices = services.reduce((acc, s) => acc + s.totalPrice, 0);
  const grandTotal = totalParts + totalServices;

  const handleSave = async () => {
    if (!activeTenant) return;
    const now = new Date().toISOString();

    const custId = existingOs?.customerId ?? crypto.randomUUID();
    const cust: Customer = {
      id: custId,
      tenantId: activeTenant.id,
      name: customerName.trim() || "Cliente Avulso",
      cpfCnpj: "000.000.000-00",
      phone: customerWhatsapp.trim(),
      whatsapp: customerWhatsapp.replace(/\D/g, ""),
      createdAt: now,
      updatedAt: now,
    };
    await db.customers.put(cust);

    const vehId = existingOs?.vehicleId ?? crypto.randomUUID();
    const [brand, ...modelRest] = brandModel.trim().split(" ");
    const veh: Vehicle = {
      id: vehId,
      tenantId: activeTenant.id,
      customerId: custId,
      plate: plate.toUpperCase().trim() || "SEM-PLACA",
      brand: brand || "Veículo",
      model: modelRest.join(" ") || brandModel.trim() || "Modelo",
      year: year || 2022,
      engineCode: engineCode.trim() || "—",
      fuelType: "flex",
      bodyType: "hatch",
      currentKm: currentKm || 0,
      avgMonthlyKm: 1000,
      createdAt: now,
      updatedAt: now,
    };
    await db.vehicles.put(veh);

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
      customerId: custId,
      vehicleId: vehId,
      status,
      publicApprovalToken:
        existingOs?.publicApprovalToken ?? `os-${nextNum}-${Date.now()}`,
      complaint: existingOs?.complaint ?? "Orçamento / O.S.",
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
    await refreshContext();
    onBackToList();
  };

  const handleDeleteOs = async () => {
    if (!existingOs || !activeTenant) return;
    if (!window.confirm(`Excluir a O.S. #${existingOs.osNumber}?`)) return;
    await db.workOrders.delete(existingOs.id);
    await enqueueSync("work_orders", existingOs.id, activeTenant.id, "delete", {
      id: existingOs.id,
    });
    await refreshContext();
    onBackToList();
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Cabeçalho de Cadastro/Edição */}
      <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
          <h2 className="font-bold text-base">
            {existingOs
              ? `Editando O.S. #${existingOs.osNumber}`
              : "Novo Orçamento / Ordem de Serviço"}
          </h2>
          <button
            onClick={onBackToList}
            className="min-h-[44px] px-3 rounded-lg border border-[var(--border)] text-xs font-semibold flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Voltar para a Lista
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block text-[var(--muted-foreground)] mb-1">
              Placa
            </label>
            <input
              type="text"
              value={plate}
              onChange={(e) => setPlate(e.target.value.toUpperCase())}
              placeholder="ABC1D23"
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono font-bold uppercase"
            />
          </div>
          <div className="col-span-2 sm:col-span-2">
            <label className="block text-[var(--muted-foreground)] mb-1">
              Marca / Modelo
            </label>
            <input
              type="text"
              value={brandModel}
              onChange={(e) => setBrandModel(e.target.value)}
              placeholder="Ex: Chevrolet Onix 1.0 Turbo"
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
            />
          </div>
          <div>
            <label className="block text-[var(--muted-foreground)] mb-1">
              Ano
            </label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
            />
          </div>
          <div>
            <label className="block text-[var(--muted-foreground)] mb-1">
              Motor
            </label>
            <input
              type="text"
              value={engineCode}
              onChange={(e) => setEngineCode(e.target.value)}
              placeholder="Ex: EA211 1.6"
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
            />
          </div>

          <div>
            <label className="block text-[var(--muted-foreground)] mb-1">
              KM Atual
            </label>
            <input
              type="number"
              value={currentKm}
              onChange={(e) => setCurrentKm(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <label className="block text-[var(--muted-foreground)] mb-1">
              Nome do Cliente
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Nome completo"
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
            />
          </div>
          <div>
            <label className="block text-[var(--muted-foreground)] mb-1">
              Telefone WhatsApp
            </label>
            <input
              type="text"
              value={customerWhatsapp}
              onChange={(e) => setCustomerWhatsapp(e.target.value)}
              placeholder="(11) 99999-9999"
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
            />
          </div>
          <div>
            <label className="block text-[var(--muted-foreground)] mb-1">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as WorkOrderStatus)}
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-semibold"
            >
              <option value="checkin">Orçamento</option>
              <option value="in_progress">Aprovado / Em Execução</option>
              <option value="awaiting_parts">Aguardando Peças</option>
              <option value="ready_delivered">Finalizado</option>
            </select>
          </div>
          <div>
            <label className="block text-[var(--muted-foreground)] mb-1">
              Mecânico Responsável
            </label>
            <select
              value={mechanicId}
              onChange={(e) => setMechanicId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
            >
              {mechanics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Bloco de Inclusão de Peças e Serviços (CRUD Real) */}
      <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
        <form
          onSubmit={handleAddItem}
          className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center"
        >
          <select
            value={itemType}
            onChange={(e) => setItemType(e.target.value as "part" | "service")}
            className="col-span-2 sm:col-span-2 min-h-[44px] px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-semibold"
          >
            <option value="part">Peça</option>
            <option value="service">Serviço</option>
          </select>

          <div className="col-span-2 sm:col-span-2 flex gap-1">
            <input
              type="text"
              value={itemCode}
              onChange={(e) => setItemCode(e.target.value)}
              placeholder="Código"
              className="w-full min-h-[44px] px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => setShowCatalogPicker((v) => !v)}
              title="Puxar do Catálogo"
              className="min-h-[44px] px-2.5 rounded-lg border border-[var(--border)] hover:bg-[var(--secondary)]"
            >
              <BookOpen className="w-4 h-4" />
            </button>
          </div>

          <input
            type="text"
            value={itemDesc}
            onChange={(e) => setItemDesc(e.target.value)}
            placeholder="Descrição do item"
            className="col-span-2 sm:col-span-4 min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
            required
          />

          <input
            type="number"
            min={1}
            value={itemQty}
            onChange={(e) => setItemQty(Number(e.target.value))}
            placeholder="Qtd"
            className="col-span-1 sm:col-span-1 min-h-[44px] px-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono"
          />

          <input
            type="number"
            step="0.01"
            value={itemPrice}
            onChange={(e) => setItemPrice(Number(e.target.value))}
            placeholder="Valor R$"
            className="col-span-1 sm:col-span-1 min-h-[44px] px-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono"
          />

          <button
            type="submit"
            className="col-span-2 sm:col-span-2 min-h-[44px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1"
          >
            <Plus className="w-4 h-4" /> Adicionar Item
          </button>
        </form>

        {showCatalogPicker && (
          <div className="p-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] flex flex-wrap gap-1.5">
            {catalogParts.map((cp) => (
              <button
                key={cp.id}
                type="button"
                onClick={() => {
                  setItemType("part");
                  setItemCode(cp.oemCode);
                  setItemDesc(cp.name);
                  setItemPrice(cp.referencePriceBrl);
                  setShowCatalogPicker(false);
                }}
                className="px-2.5 py-1.5 rounded border border-[var(--border)] hover:border-blue-500 text-xs"
              >
                <span className="font-mono text-blue-500 mr-1">{cp.oemCode}</span>
                {cp.name}
              </button>
            ))}
          </div>
        )}

        {/* Tabela de Itens da O.S. */}
        <div className="overflow-x-auto border border-[var(--border)] rounded-lg">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--background)]/60 text-[var(--muted-foreground)]">
                <th className="py-2 px-3">Tipo</th>
                <th className="py-2 px-3">Código</th>
                <th className="py-2 px-3">Descrição</th>
                <th className="py-2 px-3">Qtd</th>
                <th className="py-2 px-3">Valor Unit. (R$)</th>
                <th className="py-2 px-3 text-right">Subtotal</th>
                <th className="py-2 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {parts.map((p) => (
                <tr key={p.id} className="border-b border-[var(--border)]/60">
                  <td className="py-2 px-3 font-semibold">Peça</td>
                  <td className="py-2 px-3 font-mono">{p.oemCode}</td>
                  <td className="py-2 px-3 font-medium">{p.name}</td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      min={1}
                      value={p.quantity}
                      onChange={(e) => {
                        const q = Math.max(1, Number(e.target.value));
                        setParts((prev) =>
                          prev.map((x) =>
                            x.id === p.id
                              ? {
                                  ...x,
                                  quantity: q,
                                  totalPrice: Number((q * x.unitPrice).toFixed(2)),
                                }
                              : x
                          )
                        );
                      }}
                      className="w-16 px-2 py-1 rounded bg-[var(--background)] border border-[var(--border)] font-mono"
                    />
                  </td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      step="0.01"
                      value={p.unitPrice}
                      onChange={(e) => {
                        const u = Number(e.target.value);
                        setParts((prev) =>
                          prev.map((x) =>
                            x.id === p.id
                              ? {
                                  ...x,
                                  unitPrice: u,
                                  totalPrice: Number((x.quantity * u).toFixed(2)),
                                }
                              : x
                          )
                        );
                      }}
                      className="w-24 px-2 py-1 rounded bg-[var(--background)] border border-[var(--border)] font-mono"
                    />
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                    {formatCurrencyBRL(p.totalPrice)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      onClick={() =>
                        setParts((prev) => prev.filter((x) => x.id !== p.id))
                      }
                      className="p-1.5 text-red-600 hover:bg-red-600/10 rounded"
                      title="Excluir Item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}

              {services.map((s) => (
                <tr key={s.id} className="border-b border-[var(--border)]/60">
                  <td className="py-2 px-3 font-semibold text-blue-500">
                    Serviço
                  </td>
                  <td className="py-2 px-3 font-mono">MO</td>
                  <td className="py-2 px-3 font-medium">
                    <div className="flex items-center gap-2">
                      <span>{s.description}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setServices((prev) =>
                            prev.map((x) =>
                              x.id === s.id
                                ? { ...x, isTimerRunning: !x.isTimerRunning }
                                : x
                            )
                          )
                        }
                        className="px-2 py-0.5 rounded border border-[var(--border)] inline-flex items-center gap-1 font-mono text-[11px]"
                      >
                        {s.isTimerRunning ? (
                          <Pause className="w-3 h-3 text-red-500" />
                        ) : (
                          <Play className="w-3 h-3 text-emerald-500" />
                        )}
                        {formatTimer(s.trackedSeconds)}
                      </button>
                    </div>
                  </td>
                  <td className="py-2 px-3 font-mono">1</td>
                  <td className="py-2 px-3">
                    <input
                      type="number"
                      step="0.01"
                      value={s.totalPrice}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setServices((prev) =>
                          prev.map((x) =>
                            x.id === s.id ? { ...x, totalPrice: v } : x
                          )
                        );
                      }}
                      className="w-24 px-2 py-1 rounded bg-[var(--background)] border border-[var(--border)] font-mono"
                    />
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                    {formatCurrencyBRL(s.totalPrice)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      onClick={() =>
                        setServices((prev) => prev.filter((x) => x.id !== s.id))
                      }
                      className="p-1.5 text-red-600 hover:bg-red-600/10 rounded"
                      title="Excluir Item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Rodapé Fixo */}
      <div className="fixed bottom-0 left-0 right-0 lg:left-64 z-30 bg-[var(--card)] border-t border-[var(--border)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            Peças:{" "}
            <strong className="font-mono tabular-nums">
              {formatCurrencyBRL(totalParts)}
            </strong>
          </div>
          <div>
            Serviços:{" "}
            <strong className="font-mono tabular-nums">
              {formatCurrencyBRL(totalServices)}
            </strong>
          </div>
          <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">
            Total Geral:{" "}
            <span className="font-mono tabular-nums">
              {formatCurrencyBRL(grandTotal)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onBackToList}
            className="min-h-[44px] px-4 rounded-lg border border-[var(--border)] text-xs font-semibold"
          >
            Voltar para a Lista
          </button>
          {existingOs && (
            <button
              onClick={handleDeleteOs}
              className="min-h-[44px] px-4 rounded-lg bg-red-600 text-white text-xs font-bold"
            >
              Excluir O.S.
            </button>
          )}
          <button
            onClick={handleSave}
            className="min-h-[44px] px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" /> Salvar Orçamento / O.S.
          </button>
        </div>
      </div>
    </div>
  );
}
