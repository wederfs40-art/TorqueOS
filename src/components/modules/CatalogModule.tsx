"use client";

import React, { useEffect, useState } from "react";
import {
  Package,
  Search,
  MessageCircle,
  Lock,
  Plus,
  ExternalLink,
} from "lucide-react";
import { db } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import type { CatalogPart } from "@/types/torqueos";

export function CatalogModule() {
  const { features } = useTorqueOS();
  const [parts, setParts] = useState<CatalogPart[]>([]);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Todas");
  const [quoteList, setQuoteList] = useState<CatalogPart[]>([]);

  useEffect(() => {
    db.catalogParts.toArray().then(setParts);
  }, []);

  if (!features.partsCatalog) {
    return (
      <div className="p-8 rounded-xl bg-[var(--card)] border border-[var(--border)] text-center space-y-2">
        <Lock className="w-8 h-8 text-[#F59E0B] mx-auto" />
        <h2 className="text-lg font-bold">
          Catálogo de Peças & Cotação (Plano Profissional/Master)
        </h2>
        <p className="text-sm text-[var(--muted-foreground)]">
          Ative o plano <strong>TorqueOS Pro</strong> ou{" "}
          <strong>Master</strong> em Planos e Administração para liberar este
          módulo.
        </p>
      </div>
    );
  }

  const categories = ["Todas", ...Array.from(new Set(parts.map((p) => p.category)))];

  const filtered = parts.filter((p) => {
    if (categoryFilter !== "Todas" && p.category !== categoryFilter) return false;
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.oemCode.toLowerCase().includes(q) ||
      p.engineCode.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.equivalents.some(
        (eq) =>
          eq.code.toLowerCase().includes(q) || eq.brand.toLowerCase().includes(q)
      )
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
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por montadora, modelo, marca, código OEM ou descrição..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full min-h-[44px] pl-9 pr-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs font-semibold"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                Tipo: {c}
              </option>
            ))}
          </select>

          <button
            onClick={handleSendWhatsApp}
            disabled={quoteList.length === 0}
            className="min-h-[44px] px-4 rounded-lg bg-emerald-600 text-white font-semibold text-xs flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <MessageCircle className="w-4 h-4" />
            Cotar WhatsApp ({quoteList.length})
          </button>
        </div>

        {query.trim() && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() =>
                window.open(
                  `https://lista.mercadolivre.com.br/${encodeURIComponent(query.trim())}`,
                  "_blank"
                )
              }
              className="px-3 py-1.5 rounded-lg bg-[#F59E0B] text-[#0F1115] text-xs font-bold flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Buscar &quot;{query}&quot; no Mercado Livre
            </button>
            <button
              onClick={() =>
                window.open(
                  `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(query.trim())}`,
                  "_blank"
                )
              }
              className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-semibold flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Comparar Preços (Google Shopping)
            </button>
          </div>
        )}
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

            <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
              <span className="font-bold text-sm text-emerald-500 font-mono">
                {formatCurrencyBRL(part.referencePriceBrl)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() =>
                    window.open(
                      `https://lista.mercadolivre.com.br/${encodeURIComponent(
                        `${part.name} ${part.oemCode}`
                      )}`,
                      "_blank"
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] text-xs font-semibold flex items-center gap-1 hover:border-[#F59E0B]"
                  title="Ver menor preço no Mercado Livre"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Loja / ML
                </button>
                <button
                  onClick={() => addToQuote(part)}
                  className="px-3 py-1.5 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] text-xs font-semibold flex items-center gap-1 hover:bg-[#F59E0B]/25"
                >
                  <Plus className="w-3.5 h-3.5" /> Cotar
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
