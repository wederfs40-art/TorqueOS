"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Printer,
  MessageCircle,
  CheckCircle2,
  DollarSign,
  BookOpen,
} from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import { emitFiscalDocumentsForOrder } from "@/services/fiscalService";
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
  osId: string | null;
  onBackToList: () => void;
}

export function OsEditorModule({ osId, onBackToList }: OsEditorModuleProps) {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [existingOs, setExistingOs] = useState<WorkOrder | null>(null);
  const [mechanics, setMechanics] = useState<TenantUser[]>([]);
  const [catalogParts, setCatalogParts] = useState<CatalogPart[]>([]);
  const [showCatalogPicker, setShowCatalogPicker] = useState(false);

  // 1. Cliente & Veículo
  const [plate, setPlate] = useState("");
  const [brandModel, setBrandModel] = useState("");
  const [year, setYear] = useState<number>(2022);
  const [engineCode, setEngineCode] = useState("");
  const [currentKm, setCurrentKm] = useState<number>(0);
  const [customerName, setCustomerName] = useState("");
  const [customerWhatsapp, setCustomerWhatsapp] = useState("");
  const [status, setStatus] = useState<WorkOrderStatus>("checkin");
  const [mechanicId, setMechanicId] = useState("");
  const [deliveryDate, setDeliveryDate] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );

  // 2. Produtos/Peças & Serviços
  const [parts, setParts] = useState<WorkOrderPart[]>([]);
  const [services, setServices] = useState<WorkOrderService[]>([]);

  const [itemType, setItemType] = useState<"part" | "service">("part");
  const [itemCode, setItemCode] = useState("");
  const [itemDesc, setItemDesc] = useState("");
  const [itemQty, setItemQty] = useState<number>(1);
  const [itemPrice, setItemPrice] = useState<number>(0);

  // 3. Pagamento & Observações (Padrão Oficina Integrada)
  const [paymentMethod, setPaymentMethod] = useState("Pix");
  const [installments, setInstallments] = useState("1x (À vista)");
  const [discountTotal, setDiscountTotal] = useState<number>(0);
  const [clientNotes, setClientNotes] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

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
          setClientNotes(os.complaint);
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

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemDesc.trim()) return;
    const total = Number((itemQty * itemPrice).toFixed(2));

    if (itemType === "part") {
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
  const grandTotal = Math.max(0, totalParts + totalServices - discountTotal);

  const saveToDb = async (overrideStatus?: WorkOrderStatus) => {
    if (!activeTenant) return null;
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
      status: overrideStatus ?? status,
      publicApprovalToken:
        existingOs?.publicApprovalToken ?? `os-${nextNum}-${Date.now()}`,
      complaint: clientNotes.trim() || "Orçamento / O.S.",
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
    setExistingOs(finalOs);
    return finalOs;
  };

  const handleSave = async () => {
    await saveToDb();
    onBackToList();
  };

  const handleConvertToOs = async () => {
    setStatus("in_progress");
    const saved = await saveToDb("in_progress");
    if (saved) {
      setFeedback(`Orçamento convertido na O.S. #${saved.osNumber} em Execução!`);
      setTimeout(() => setFeedback(null), 4000);
    }
  };

  const handleBillAndFiscal = async () => {
    if (!activeTenant) return;
    setStatus("ready_delivered");
    const saved = await saveToDb("ready_delivered");
    if (saved) {
      await db.financialTransactions.put({
        id: crypto.randomUUID(),
        tenantId: activeTenant.id,
        workOrderId: saved.id,
        type: "income",
        category: "Faturamento O.S.",
        description: `O.S. #${saved.osNumber} (${paymentMethod} - ${installments})`,
        amount: saved.grandTotal,
        dueDate: new Date().toISOString().slice(0, 10),
        paidAt: new Date().toISOString(),
        status: "paid",
        createdAt: new Date().toISOString(),
      });
      await emitFiscalDocumentsForOrder(saved);
      setFeedback(
        `O.S. #${saved.osNumber} faturada (${paymentMethod}) e NF-e/NFS-e enfileiradas!`
      );
      setTimeout(() => setFeedback(null), 5000);
    }
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">
            {existingOs
              ? `Orçamento / O.S. #${existingOs.osNumber}`
              : "Novo Orçamento / Ordem de Serviço"}
          </h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            Padrão operacional Oficina Integrada
          </p>
        </div>
        <div className="flex items-center gap-2">
          {status === "checkin" && (
            <button
              onClick={handleConvertToOs}
              className="min-h-[44px] px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" /> Converter em O.S.
            </button>
          )}
          <button
            onClick={onBackToList}
            className="min-h-[44px] px-3 rounded-lg border border-[var(--border)] text-xs font-semibold flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Voltar
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {feedback}
        </div>
      )}

      {/* Bloco 1: Cliente & Veículo */}
      <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="text-xs font-bold uppercase text-[var(--muted-foreground)]">
          1. Dados do Cliente e Veículo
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
          <div className="col-span-2">
            <label className="block text-[var(--muted-foreground)] mb-1">
              Marca / Modelo
            </label>
            <input
              type="text"
              value={brandModel}
              onChange={(e) => setBrandModel(e.target.value)}
              placeholder="Ex: Chevrolet Captiva 3.6 V6"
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
              Cliente
            </label>
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Nome do cliente"
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
            />
          </div>
          <div>
            <label className="block text-[var(--muted-foreground)] mb-1">
              WhatsApp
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
              <option value="in_progress">Em Execução</option>
              <option value="awaiting_parts">Aguardando Peças</option>
              <option value="ready_delivered">Finalizado</option>
            </select>
          </div>
          <div>
            <label className="block text-[var(--muted-foreground)] mb-1">
              Previsão Entrega
            </label>
            <input
              type="date"
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
            />
          </div>
          <div>
            <label className="block text-[var(--muted-foreground)] mb-1">
              Mecânico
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

      {/* Bloco 2: Produtos/Peças e Serviços */}
      <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="text-xs font-bold uppercase text-[var(--muted-foreground)]">
          2. Produtos / Peças e Serviços
        </div>
        <form
          onSubmit={handleAddItem}
          className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center"
        >
          <select
            value={itemType}
            onChange={(e) => setItemType(e.target.value as "part" | "service")}
            className="col-span-2 sm:col-span-2 min-h-[44px] px-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-semibold"
          >
            <option value="part">Produto / Peça</option>
            <option value="service">Serviço / M.O.</option>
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
            placeholder="Descrição do produto ou serviço"
            className="col-span-2 sm:col-span-4 min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
            required
          />

          <input
            type="number"
            min={1}
            value={itemQty}
            onChange={(e) => setItemQty(Number(e.target.value))}
            className="col-span-1 sm:col-span-1 min-h-[44px] px-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono"
          />

          <input
            type="number"
            step="0.01"
            value={itemPrice}
            onChange={(e) => setItemPrice(Number(e.target.value))}
            placeholder="R$"
            className="col-span-1 sm:col-span-1 min-h-[44px] px-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono"
          />

          <button
            type="submit"
            className="col-span-2 sm:col-span-2 min-h-[44px] px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1"
          >
            <Plus className="w-4 h-4" /> Adicionar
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

        <div className="overflow-x-auto border border-[var(--border)] rounded-lg">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--background)]/60 text-[var(--muted-foreground)]">
                <th className="py-2 px-3">Tipo</th>
                <th className="py-2 px-3">Código</th>
                <th className="py-2 px-3">Descrição</th>
                <th className="py-2 px-3">Qtd</th>
                <th className="py-2 px-3">Valor Unit.</th>
                <th className="py-2 px-3 text-right">Subtotal</th>
                <th className="py-2 px-3 text-right">Excluir</th>
              </tr>
            </thead>
            <tbody>
              {parts.map((p) => (
                <tr key={p.id} className="border-b border-[var(--border)]/60">
                  <td className="py-2 px-3 font-semibold">Peça</td>
                  <td className="py-2 px-3 font-mono">{p.oemCode}</td>
                  <td className="py-2 px-3 font-medium">{p.name}</td>
                  <td className="py-2 px-3 font-mono">{p.quantity}</td>
                  <td className="py-2 px-3 font-mono">
                    {formatCurrencyBRL(p.unitPrice)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                    {formatCurrencyBRL(p.totalPrice)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      onClick={() =>
                        setParts((prev) => prev.filter((x) => x.id !== p.id))
                      }
                      className="p-1.5 text-red-600"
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
                  <td className="py-2 px-3 font-medium">{s.description}</td>
                  <td className="py-2 px-3 font-mono">1</td>
                  <td className="py-2 px-3 font-mono">
                    {formatCurrencyBRL(s.totalPrice)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold tabular-nums">
                    {formatCurrencyBRL(s.totalPrice)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    <button
                      onClick={() =>
                        setServices((prev) => prev.filter((x) => x.id !== s.id))
                      }
                      className="p-1.5 text-red-600"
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

      {/* Bloco 3: Condições de Pagamento & Observações */}
      <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div>
          <label className="block text-[var(--muted-foreground)] mb-1">
            Forma de Pagamento
          </label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-semibold"
          >
            <option value="Pix">Pix</option>
            <option value="Dinheiro">Dinheiro</option>
            <option value="Cartão de Crédito">Cartão de Crédito</option>
            <option value="Cartão de Débito">Cartão de Débito</option>
            <option value="Boleto">Boleto</option>
          </select>
        </div>
        <div>
          <label className="block text-[var(--muted-foreground)] mb-1">
            Parcelamento
          </label>
          <select
            value={installments}
            onChange={(e) => setInstallments(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
          >
            <option value="1x (À vista)">1x (À vista)</option>
            <option value="2x sem juros">2x sem juros</option>
            <option value="3x sem juros">3x sem juros</option>
            <option value="6x">6x</option>
          </select>
        </div>
        <div>
          <label className="block text-[var(--muted-foreground)] mb-1">
            Desconto Geral (R$)
          </label>
          <input
            type="number"
            value={discountTotal}
            onChange={(e) => setDiscountTotal(Number(e.target.value))}
            className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-[var(--muted-foreground)] mb-1">
            Observações para o Cliente / Laudo
          </label>
          <textarea
            rows={2}
            value={clientNotes}
            onChange={(e) => setClientNotes(e.target.value)}
            placeholder="Descreva observações, garantia ou recomendações..."
            className="w-full p-2.5 rounded-lg bg-[var(--background)] border border-[var(--border)]"
          />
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
            Total Líquido:{" "}
            <span className="font-mono tabular-nums">
              {formatCurrencyBRL(grandTotal)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => window.print()}
            className="min-h-[44px] px-3 rounded-lg border border-[var(--border)] text-xs font-semibold flex items-center gap-1"
          >
            <Printer className="w-4 h-4" /> PDF
          </button>
          <button
            onClick={() => {
              const msg = `Olá ${customerName}! Orçamento (${plate} - ${brandModel}): ${formatCurrencyBRL(
                grandTotal
              )}.`;
              window.open(
                `https://wa.me/${customerWhatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
                  msg
                )}`,
                "_blank"
              );
            }}
            className="min-h-[44px] px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"
          >
            <MessageCircle className="w-4 h-4" /> WhatsApp
          </button>
          <button
            onClick={handleBillAndFiscal}
            className="min-h-[44px] px-4 rounded-lg bg-[#F59E0B] text-[#0F1115] text-xs font-bold flex items-center gap-1"
          >
            <DollarSign className="w-4 h-4" /> Faturar / Fiscal
          </button>
          <button
            onClick={handleSave}
            className="min-h-[44px] px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" /> Salvar
          </button>
        </div>
      </div>
    </div>
  );
}
