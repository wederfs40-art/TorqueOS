"use client";

import React, { useEffect, useState } from "react";
import { Package, Search, MessageCircle, Lock, Plus } from "lucide-react";
import { db } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import type { CatalogPart } from "@/types/torqueos";

export function CatalogModule() {
  const { features } = useTorqueOS();
  const [parts, setParts] = useState<CatalogPart[]>([]);
  const [query, setQuery] = useState("");
  const [quoteList, setQuoteList] = useState<CatalogPart[]>([]);

  useEffect(() => {
    db.catalogParts.toArray().then(setParts);
  }, []);

  if (!features.partsCatalog) {
    return (
      <div className="p-8 rounded-xl bg-[var(--card)] border border-[var(--border)] text-center space-y-2">
        <Lock className="w-8 h-8 text-[#F59E0B] mx-auto" />
        <h2 className="text-lg font-bold">
          Catálogo de Peças & Cotação (Plano Pro/Master)
        </h2>
        <p className="text-sm text-[var(--muted-foreground)]">
          Ative o plano <strong>TorqueOS Pro</strong> ou{" "}
          <strong>Master</strong> em Planos & Super Admin para liberar este
          módulo.
        </p>
      </div>
    );
  }

  const filtered = parts.filter((p) => {
    const q = query.toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.oemCode.toLowerCase().includes(q) ||
      p.engineCode.toLowerCase().includes(q) ||
      p.equivalents.some((eq) => eq.code.toLowerCase().includes(q))
    );
  });

  const addToQuote = (part: CatalogPart) => {
    if (!quoteList.some((q) => q.id === part.id)) {
      setQuoteList((prev) => [...prev, part]);
    }
  };

  const handleSendWhatsApp = () => {
    if (quoteList.length === 0) return;
    const lines = quoteList.map(
      (p, i) =>
        `${i + 1}. *${p.name}* (OEM: ${p.oemCode} | Motor: ${p.engineCode})`
    );
    const text = `Olá! Gostaria de cotar as seguintes peças para nossa oficina:\n\n${lines.join(
      "\n"
    )}\n\nAguardo disponibilidade e prazo de entrega.`;
    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex items-center gap-2 w-full sm:w-96">
          <Search className="w-4 h-4 text-[var(--muted-foreground)]" />
          <input
            type="text"
            placeholder="Buscar por peça, código OEM, equivalente ou motor..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
          />
        </div>

        <button
          onClick={handleSendWhatsApp}
          disabled={quoteList.length === 0}
          className="px-4 py-2 rounded-lg bg-[#10B981] text-[#0F172A] font-semibold text-sm flex items-center gap-2 disabled:opacity-40"
        >
          <MessageCircle className="w-4 h-4" />
          Cotar no WhatsApp ({quoteList.length})
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((part) => (
          <div
            key={part.id}
            className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] flex flex-col justify-between space-y-3"
          >
            <div>
              <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
                <span>{part.category}</span>
                <span className="font-mono text-[#F59E0B]">{part.oemCode}</span>
              </div>
              <h3 className="font-bold text-sm mt-1 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-[#F59E0B]" />
                {part.name}
              </h3>
              <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                Motor: {part.engineCode}
              </p>

              <div className="mt-3 space-y-1">
                <span className="text-[11px] font-semibold text-[var(--muted-foreground)]">
                  Equivalentes:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {part.equivalents.map((eq) => (
                    <span
                      key={eq.code}
                      className="text-[11px] px-2 py-0.5 rounded bg-[var(--background)] border border-[var(--border)] font-mono"
                    >
                      {eq.brand}: {eq.code}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between">
              <span className="font-bold text-sm text-[#10B981]">
                {formatCurrencyBRL(part.referencePriceBrl)}
              </span>
              <button
                onClick={() => addToQuote(part)}
                className="px-3 py-1.5 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] text-xs font-semibold flex items-center gap-1 hover:bg-[#F59E0B]/25"
              >
                <Plus className="w-3.5 h-3.5" /> Cotar
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
