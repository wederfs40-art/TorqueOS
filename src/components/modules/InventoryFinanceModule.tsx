"use client";

import React, { useEffect, useState } from "react";
import {
  FileUp,
  DollarSign,
  Bell,
  MessageCircle,
  PackageCheck,
} from "lucide-react";
import { XMLParser } from "fast-xml-parser";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import type { InventoryItem, Vehicle } from "@/types/torqueos";

export function InventoryFinanceModule() {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [nfeMsg, setNfeMsg] = useState<string | null>(null);

  const loadData = async () => {
    if (!activeTenant) return;
    setInventory(
      await db.inventory.where("tenantId").equals(activeTenant.id).toArray()
    );
    setVehicles(
      await db.vehicles.where("tenantId").equals(activeTenant.id).toArray()
    );
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTenant]);

  const handleBrowserXmlUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !activeTenant) return;
    const text = await file.text();
    const parser = new XMLParser({ ignoreAttributes: false });
    const parsed = parser.parse(text);
    const infNFe = (parsed.nfeProc || parsed)?.NFe?.infNFe;
    if (!infNFe) {
      setNfeMsg("XML inválido: estrutura infNFe não encontrada.");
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
        oemCode: String(prod.cProd || "SEM-COD"),
        ean: String(prod.cEAN || ""),
        name: String(prod.xProd || "Peça NF-e"),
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

    await refreshContext();
    await loadData();
    setNfeMsg(`${detList.length} item(ns) importado(s) da NF-e com sucesso!`);
  };

  const totalInventoryValue = inventory.reduce(
    (acc, i) => acc + i.quantity * i.averageCost,
    0
  );

  return (
    <div className="space-y-6">
      {/* KPIs Financeiros & Estoque */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)]">
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>Capital em Estoque (Custo)</span>
            <PackageCheck className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="text-2xl font-bold mt-1">
            {formatCurrencyBRL(totalInventoryValue)}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)]">
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>Itens Cadastrados</span>
            <DollarSign className="w-4 h-4 text-[#10B981]" />
          </div>
          <div className="text-2xl font-bold mt-1">{inventory.length}</div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)]">
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>Alertas CRM Preventivo</span>
            <Bell className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="text-2xl font-bold mt-1">{vehicles.length}</div>
        </div>
      </div>

      {/* Estoque + Importação XML NF-e */}
      <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Estoque & Importação XML de NF-e</h2>
          <label className="px-4 py-2 rounded-lg bg-[#F59E0B] text-[#0F172A] font-semibold text-xs flex items-center gap-2 cursor-pointer hover:bg-[#D97706]">
            <FileUp className="w-4 h-4" />
            Importar XML NF-e
            <input
              type="file"
              accept=".xml"
              onChange={handleBrowserXmlUpload}
              className="hidden"
            />
          </label>
        </div>

        {nfeMsg && (
          <div className="p-2.5 rounded-lg bg-[#10B981]/15 text-[#10B981] text-xs">
            {nfeMsg}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)]">
                <th className="py-2 pr-3">Código OEM</th>
                <th className="py-2 pr-3">Peça</th>
                <th className="py-2 pr-3">Qtd</th>
                <th className="py-2 pr-3">Custo Médio</th>
                <th className="py-2">Preço Venda</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-[var(--border)]/50 last:border-0"
                >
                  <td className="py-2.5 pr-3 font-mono text-xs text-[#F59E0B]">
                    {item.oemCode}
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{item.name}</td>
                  <td className="py-2.5 pr-3 font-mono">{item.quantity}</td>
                  <td className="py-2.5 pr-3">
                    {formatCurrencyBRL(item.averageCost)}
                  </td>
                  <td className="py-2.5 font-semibold text-[#10B981]">
                    {formatCurrencyBRL(item.salePrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* CRM Preventivo Pós-Venda */}
      <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <h2 className="font-semibold">CRM Preventivo Automático (Revisões)</h2>
        <div className="space-y-2">
          {vehicles.map((v) => (
            <div
              key={v.id}
              className="p-3 rounded-lg bg-[var(--background)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3"
            >
              <div className="text-xs">
                <span className="font-bold text-[#F59E0B]">{v.plate}</span> —{" "}
                {v.brand} {v.model} • KM Atual:{" "}
                <strong>{v.currentKm.toLocaleString("pt-BR")} km</strong> (Média{" "}
                {v.avgMonthlyKm} km/mês)
              </div>
              <button
                onClick={() =>
                  window.open(
                    `https://wa.me/?text=${encodeURIComponent(
                      `Olá! Aqui é da oficina. Seu ${v.brand} ${v.model} (${v.plate}) está próximo da revisão preventiva. Podemos agendar?`
                    )}`,
                    "_blank"
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-[#10B981] text-[#0F172A] text-xs font-semibold flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Lembrar no WhatsApp
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
