"use client";

import React, { useEffect, useState } from "react";
import {
  DollarSign,
  Users,
  FileSpreadsheet,
  Package,
  Bell,
  FileUp,
  Download,
  MessageCircle,
  Plus,
  CheckCircle2,
} from "lucide-react";
import { XMLParser } from "fast-xml-parser";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import { emitFiscalDocumentsForOrder } from "@/services/fiscalService";
import type {
  CrmReminder,
  FinancialTransaction,
  FiscalDocument,
  InventoryItem,
  ServiceKit,
  TenantUser,
  WorkOrder,
} from "@/types/torqueos";

type RetaguardaTab = "caixa" | "comissoes" | "fiscal" | "estoque" | "crm";

export function RetaguardaModule({
  initialTab = "caixa",
}: {
  initialTab?: RetaguardaTab;
}) {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [tab, setTab] = useState<RetaguardaTab>(initialTab);
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [kits, setKits] = useState<ServiceKit[]>([]);
  const [mechanics, setMechanics] = useState<TenantUser[]>([]);
  const [fiscalDocs, setFiscalDocs] = useState<FiscalDocument[]>([]);
  const [reminders, setReminders] = useState<CrmReminder[]>([]);

  // Caixa Multi-Pagamento
  const [selectedOsId, setSelectedOsId] = useState("");
  const [pixVal, setPixVal] = useState(0);
  const [cardVal, setCardVal] = useState(0);
  const [sangriaVal, setSangriaVal] = useState(0);
  const [sangriaDesc, setSangriaDesc] = useState("Sangria de Caixa");

  // Fiscal Oficina
  const [ie, setIe] = useState("110.042.490.114");
  const [im, setIm] = useState("9.876.543-2");
  const [regime, setRegime] = useState<"MEI" | "Simples Nacional">(
    "Simples Nacional"
  );

  // Novo Kit
  const [kitName, setKitName] = useState("");
  const [kitPrice, setKitPrice] = useState(350);

  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = async () => {
    if (!activeTenant) return;
    const [osList, txList, invList, kitList, userList, fList, remList] =
      await Promise.all([
        db.workOrders.where("tenantId").equals(activeTenant.id).toArray(),
        db.financialTransactions
          .where("tenantId")
          .equals(activeTenant.id)
          .toArray(),
        db.inventory.where("tenantId").equals(activeTenant.id).toArray(),
        db.serviceKits.where("tenantId").equals(activeTenant.id).toArray(),
        db.tenantUsers.where("tenantId").equals(activeTenant.id).toArray(),
        db.fiscalDocuments.where("tenantId").equals(activeTenant.id).toArray(),
        db.crmReminders.where("tenantId").equals(activeTenant.id).toArray(),
      ]);
    setOrders(osList);
    setTransactions(txList);
    setInventory(invList);
    setKits(kitList);
    setMechanics(userList.filter((u) => u.role === "mechanic" || u.role === "owner"));
    setFiscalDocs(fList);
    setReminders(remList);
    if (osList.length > 0 && !selectedOsId) {
      setSelectedOsId(osList[0].id);
      setPixVal(osList[0].grandTotal);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTenant]);

  const notify = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(null), 4000);
  };

  const handleCloseOsCaixa = async () => {
    if (!activeTenant || !selectedOsId) return;
    const os = orders.find((o) => o.id === selectedOsId);
    if (!os) return;
    const updated: WorkOrder = {
      ...os,
      status: "ready_delivered",
      updatedAt: new Date().toISOString(),
    };
    await db.workOrders.put(updated);
    await db.financialTransactions.put({
      id: crypto.randomUUID(),
      tenantId: activeTenant.id,
      workOrderId: os.id,
      type: "income",
      category: "Faturamento O.S.",
      description: `O.S. #${os.osNumber} (Pix: ${formatCurrencyBRL(
        pixVal
      )} | Cartão: ${formatCurrencyBRL(cardVal)})`,
      amount: pixVal + cardVal,
      dueDate: new Date().toISOString().slice(0, 10),
      paidAt: new Date().toISOString(),
      status: "paid",
      createdAt: new Date().toISOString(),
    });
    await emitFiscalDocumentsForOrder(updated);
    await refreshContext();
    await loadAll();
    notify(`O.S. #${os.osNumber} faturada e documentos fiscais gerados!`);
  };

  const handleSangria = async () => {
    if (!activeTenant || sangriaVal <= 0) return;
    await db.financialTransactions.put({
      id: crypto.randomUUID(),
      tenantId: activeTenant.id,
      type: "expense",
      category: "Sangria",
      description: sangriaDesc,
      amount: sangriaVal,
      dueDate: new Date().toISOString().slice(0, 10),
      paidAt: new Date().toISOString(),
      status: "paid",
      createdAt: new Date().toISOString(),
    });
    setSangriaVal(0);
    await loadAll();
    notify("Sangria registrada no Fluxo de Caixa.");
  };

  const handleImportXml = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeTenant) return;
    const text = await file.text();
    const parser = new XMLParser({ ignoreAttributes: false });
    const parsed = parser.parse(text);
    const infNFe = (parsed.nfeProc || parsed)?.NFe?.infNFe;
    if (!infNFe) {
      notify("XML inválido.");
      return;
    }
    const detList = Array.isArray(infNFe.det)
      ? infNFe.det
      : infNFe.det
        ? [infNFe.det]
        : [];
    for (const det of detList) {
      const prod = det.prod || {};
      const item: InventoryItem = {
        id: crypto.randomUUID(),
        tenantId: activeTenant.id,
        oemCode: String(prod.cProd || "NFE"),
        name: String(prod.xProd || "Peça"),
        brand: "NF-e",
        quantity: Number(prod.qCom || 1),
        minQuantity: 2,
        averageCost: Number(prod.vUnCom || 0),
        salePrice: Number((Number(prod.vUnCom || 0) * 1.45).toFixed(2)),
        updatedAt: new Date().toISOString(),
      };
      await db.inventory.put(item);
      await enqueueSync("inventory_items", item.id, activeTenant.id, "create", item);
    }
    await loadAll();
    notify(`${detList.length} item(ns) importado(s) da NF-e.`);
  };

  const handleCreateKit = async () => {
    if (!activeTenant || !kitName.trim()) return;
    const kit: ServiceKit = {
      id: crypto.randomUUID(),
      tenantId: activeTenant.id,
      name: kitName.trim(),
      description: "Kit personalizado da oficina",
      parts: [],
      services: [
        {
          description: kitName.trim(),
          estimatedMinutes: 60,
          hourlyRate: kitPrice,
          totalPrice: kitPrice,
        },
      ],
      createdAt: new Date().toISOString(),
    };
    await db.serviceKits.put(kit);
    setKitName("");
    await loadAll();
    notify("Kit de Revisão criado!");
  };

  const totalEntradas = transactions
    .filter((t) => t.type === "income")
    .reduce((acc, t) => acc + t.amount, 0);
  const totalSaidas = transactions
    .filter((t) => t.type === "expense")
    .reduce((acc, t) => acc + t.amount, 0);

  return (
    <div className="space-y-4">
      {/* Sub-abas */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-3">
        {[
          { id: "caixa", label: "Faturamento & Caixa", icon: DollarSign },
          { id: "comissoes", label: "Comissões & Produtividade", icon: Users },
          { id: "fiscal", label: "Fiscal (MEI / Simples)", icon: FileSpreadsheet },
          { id: "estoque", label: "Estoque & Kits de Revisão", icon: Package },
          { id: "crm", label: "CRM Pós-Venda & Revisões", icon: Bell },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as RetaguardaTab)}
              className={`min-h-[44px] px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${
                tab === t.id
                  ? "bg-[#F59E0B] text-[#0F1115] border-[#F59E0B]"
                  : "bg-[var(--card)] border-[var(--border)] hover:bg-[var(--secondary)]"
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-500 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {msg}
        </div>
      )}

      {/* 1. CAIXA MULTI-PAGAMENTO */}
      {tab === "caixa" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
            <h3 className="font-bold text-sm">Fechamento Multi-Pagamento de O.S.</h3>
            <select
              value={selectedOsId}
              onChange={(e) => {
                setSelectedOsId(e.target.value);
                const o = orders.find((x) => x.id === e.target.value);
                if (o) setPixVal(o.grandTotal);
              }}
              className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
            >
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  O.S. #{o.osNumber} — {formatCurrencyBRL(o.grandTotal)}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="block text-[var(--muted-foreground)] mb-1">
                  Pix / Dinheiro (R$)
                </label>
                <input
                  type="number"
                  value={pixVal}
                  onChange={(e) => setPixVal(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
                />
              </div>
              <div>
                <label className="block text-[var(--muted-foreground)] mb-1">
                  Cartão Crédito/Débito (R$)
                </label>
                <input
                  type="number"
                  value={cardVal}
                  onChange={(e) => setCardVal(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
                />
              </div>
            </div>
            <button
              onClick={handleCloseOsCaixa}
              className="w-full min-h-[44px] rounded-lg bg-emerald-600 text-white font-bold text-xs"
            >
              Confirmar Recebimento & Faturar O.S.
            </button>
          </div>

          <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
            <h3 className="font-bold text-sm">Fluxo de Caixa Diário & Sangria</h3>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded bg-[var(--background)] border border-[var(--border)]">
                <span className="text-[var(--muted-foreground)]">Entradas</span>
                <div className="font-mono font-bold text-emerald-500 text-sm">
                  {formatCurrencyBRL(totalEntradas)}
                </div>
              </div>
              <div className="p-2.5 rounded bg-[var(--background)] border border-[var(--border)]">
                <span className="text-[var(--muted-foreground)]">Saídas/Sangria</span>
                <div className="font-mono font-bold text-red-500 text-sm">
                  {formatCurrencyBRL(totalSaidas)}
                </div>
              </div>
              <div className="p-2.5 rounded bg-[var(--background)] border border-[var(--border)]">
                <span className="text-[var(--muted-foreground)]">Saldo</span>
                <div className="font-mono font-bold text-sm">
                  {formatCurrencyBRL(totalEntradas - totalSaidas)}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={sangriaDesc}
                onChange={(e) => setSangriaDesc(e.target.value)}
                className="flex-1 min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
              />
              <input
                type="number"
                value={sangriaVal}
                onChange={(e) => setSangriaVal(Number(e.target.value))}
                placeholder="R$"
                className="w-24 min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono"
              />
              <button
                onClick={handleSangria}
                className="min-h-[44px] px-3 rounded-lg bg-red-600 text-white text-xs font-bold"
              >
                Sangria
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. COMISSÕES & PRODUTIVIDADE */}
      {tab === "comissoes" && (
        <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
          <h3 className="font-bold text-sm">
            Comissões & Produtividade por Mecânico
          </h3>
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                <th className="py-2">Mecânico</th>
                <th className="py-2">Comissão (%)</th>
                <th className="py-2">Horas Apontadas</th>
                <th className="py-2 text-right">Comissão Estimada</th>
              </tr>
            </thead>
            <tbody>
              {mechanics.map((m) => {
                const svcs = orders.flatMap((o) =>
                  o.services.filter((s) => s.mechanicId === m.id)
                );
                const totalSvcVal = svcs.reduce((acc, s) => acc + s.totalPrice, 0);
                const totalSecs = svcs.reduce((acc, s) => acc + s.trackedSeconds, 0);
                const comm = totalSvcVal * ((m.commissionRate || 30) / 100);
                return (
                  <tr key={m.id} className="border-b border-[var(--border)]/50">
                    <td className="py-2.5 font-medium">{m.name}</td>
                    <td className="py-2.5 font-mono">{m.commissionRate || 30}%</td>
                    <td className="py-2.5 font-mono">
                      {(totalSecs / 3600).toFixed(2)} h
                    </td>
                    <td className="py-2.5 text-right font-mono font-bold text-emerald-500">
                      {formatCurrencyBRL(comm)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* 3. FISCAL */}
      {tab === "fiscal" && (
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-[var(--muted-foreground)] mb-1">
                Regime Tributário
              </label>
              <select
                value={regime}
                onChange={(e) =>
                  setRegime(e.target.value as "MEI" | "Simples Nacional")
                }
                className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
              >
                <option value="Simples Nacional">Simples Nacional</option>
                <option value="MEI">MEI</option>
              </select>
            </div>
            <div>
              <label className="block text-[var(--muted-foreground)] mb-1">
                Inscrição Estadual (IE)
              </label>
              <input
                type="text"
                value={ie}
                onChange={(e) => setIe(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
              />
            </div>
            <div>
              <label className="block text-[var(--muted-foreground)] mb-1">
                Inscrição Municipal (IM)
              </label>
              <input
                type="text"
                value={im}
                onChange={(e) => setIm(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
              />
            </div>
            <div className="flex items-end">
              <button
                onClick={() => {
                  const blob = new Blob(
                    [JSON.stringify(fiscalDocs, null, 2)],
                    { type: "application/json" }
                  );
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "lote-fiscal-contador.json";
                  a.click();
                }}
                className="w-full min-h-[44px] rounded-lg bg-[#F59E0B] text-[#0F1115] font-bold flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Exportar Lote Contador
              </button>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-2 text-xs">
            <h3 className="font-bold text-sm">
              Documentos Fiscais Gerados ({fiscalDocs.length})
            </h3>
            {fiscalDocs.map((d) => (
              <div
                key={d.id}
                className="p-2.5 rounded bg-[var(--background)] border border-[var(--border)] flex justify-between font-mono"
              >
                <span>
                  {d.docType === "NFE_55" ? "NF-e Modelo 55 (Peças)" : "NFS-e (Serviços 14.01)"}
                </span>
                <span className="text-emerald-500 font-bold">
                  {formatCurrencyBRL(d.totalAmount)} ({d.status})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. ESTOQUE & KITS */}
      {tab === "estoque" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Estoque & Entrada XML NF-e</h3>
              <label className="min-h-[44px] px-3 rounded-lg bg-[#F59E0B] text-[#0F1115] font-bold text-xs flex items-center gap-1.5 cursor-pointer">
                <FileUp className="w-4 h-4" /> Importar XML
                <input
                  type="file"
                  accept=".xml"
                  onChange={handleImportXml}
                  className="hidden"
                />
              </label>
            </div>
            <div className="space-y-1.5 text-xs">
              {inventory.map((i) => (
                <div
                  key={i.id}
                  className="p-2 rounded bg-[var(--background)] border border-[var(--border)] flex justify-between"
                >
                  <span>
                    <strong className="font-mono">{i.oemCode}</strong> — {i.name}
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      i.quantity <= i.minQuantity ? "text-red-500" : "text-emerald-500"
                    }`}
                  >
                    Qtd: {i.quantity}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
            <h3 className="font-bold text-sm">Criador de Kits de Revisão</h3>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Nome do Kit (ex: Kit Correia + Tensor)"
                value={kitName}
                onChange={(e) => setKitName(e.target.value)}
                className="flex-1 min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs"
              />
              <input
                type="number"
                value={kitPrice}
                onChange={(e) => setKitPrice(Number(e.target.value))}
                className="w-24 min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-mono"
              />
              <button
                onClick={handleCreateKit}
                className="min-h-[44px] px-3 rounded-lg bg-[#F59E0B] text-[#0F1115] font-bold text-xs flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Criar
              </button>
            </div>
            <div className="space-y-1.5 text-xs">
              {kits.map((k) => (
                <div
                  key={k.id}
                  className="p-2 rounded bg-[var(--background)] border border-[var(--border)] font-medium"
                >
                  {k.name}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. CRM PÓS-VENDA */}
      {tab === "crm" && (
        <div className="p-4 rounded-lg bg-[var(--card)] border border-[var(--border)] space-y-3">
          <h3 className="font-bold text-sm">
            CRM de Pós-Venda, Revisões & Itens Recusados ({reminders.length})
          </h3>
          {reminders.length === 0 ? (
            <p className="text-xs text-[var(--muted-foreground)]">
              Nenhum lembrete pendente. Itens desmarcados na aprovação parcial da O.S. aparecem aqui automaticamente.
            </p>
          ) : (
            reminders.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded bg-[var(--background)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-semibold">{r.reason}</div>
                  <div className="text-[var(--muted-foreground)]">
                    Previsão: {r.predictedServiceDate}
                  </div>
                </div>
                <button
                  onClick={() =>
                    window.open(
                      `https://wa.me/?text=${encodeURIComponent(
                        `Olá! Lembrando da manutenção pendente: ${r.reason}. Podemos agendar?`
                      )}`,
                      "_blank"
                    )
                  }
                  className="min-h-[44px] px-3 rounded-lg bg-emerald-600 text-white font-semibold flex items-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" /> Lembrar no WhatsApp
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
