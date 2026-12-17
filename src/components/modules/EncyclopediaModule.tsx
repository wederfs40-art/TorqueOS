"use client";

import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Wrench,
  Droplets,
  Zap,
  Sparkles,
  KeyRound,
  Lock,
} from "lucide-react";
import { db } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import type { TechnicalVehicleSpec, VehicleCatalogNode } from "@/types/torqueos";

export function EncyclopediaModule({
  initialDtcContext,
}: {
  initialDtcContext?: string;
}) {
  const { features } = useTorqueOS();
  const [specs, setSpecs] = useState<TechnicalVehicleSpec[]>([]);
  const [catalogTree, setCatalogTree] = useState<VehicleCatalogNode[]>([]);
  const [selectedBrand, setSelectedBrand] = useState<string>("");
  const [selectedModel, setSelectedModel] = useState<string>("");
  const [selectedEngine, setSelectedEngine] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [generatingSpec, setGeneratingSpec] = useState(false);
  const [tab, setTab] = useState<"torques" | "timing" | "fluids" | "electrical">(
    "torques"
  );

  // Gemini Copilot state
  const [apiKey, setApiKey] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [symptoms, setSymptoms] = useState(initialDtcContext ?? "");
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    db.technicalSpecs.toArray().then((list) => {
      setSpecs(list);
      if (list.length > 0 && !selectedId) setSelectedId(list[0].id);
    });
    db.vehicleCatalogTree.toArray().then(setCatalogTree);
    const savedKey = localStorage.getItem("torqueos_gemini_key");
    if (savedKey) setApiKey(savedKey);
  }, [selectedId]);

  if (!features.technicalEncyclopedia) {
    return (
      <div className="p-8 rounded-xl bg-[var(--card)] border border-[var(--border)] text-center space-y-2">
        <Lock className="w-8 h-8 text-[#F59E0B] mx-auto" />
        <h2 className="text-lg font-bold">
          Enciclopédia Técnica & IA Gemini (Plano Master)
        </h2>
        <p className="text-sm text-[var(--muted-foreground)]">
          Ative o plano <strong>TorqueOS Master</strong> em Planos & Super
          Admin para liberar este módulo.
        </p>
      </div>
    );
  }

  const activeSpec = specs.find((s) => s.id === selectedId);

  const handleSaveKey = () => {
    localStorage.setItem("torqueos_gemini_key", apiKey.trim());
    setShowKeyInput(false);
  };

  const handleAskGemini = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAi(true);
    setAiError(null);
    setAiResult(null);

    try {
      const { GoogleGenAI } = await import("@google/genai");
      const keyToUse = apiKey.trim();
      if (!keyToUse) {
        setAiError(
          "Informe sua GEMINI_API_KEY clicando em 'API Key' acima para usar o Copiloto no modo offline/APK."
        );
        return;
      }
      const ai = new GoogleGenAI({ apiKey: keyToUse });
      const prompt = `Você é um Engenheiro Automotivo Sênior especialista em diagnóstico eletrônico (OBD2/UDS) e mecânica no Brasil.
VEÍCULO: ${activeSpec ? `${activeSpec.brand} ${activeSpec.model} (${activeSpec.engineCode})` : "Não informado"}
SINTOMAS / DTCs: ${symptoms}
Responda em português com: 1) Causas Prováveis, 2) Testes Práticos, 3) Peças Envolvidas.`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });
      setAiResult(response.text ?? "Sem resposta do modelo.");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Falha ao consultar Gemini.");
    } finally {
      setLoadingAi(false);
    }
  };

  const filteredSpecs = specs.filter((s) => {
    const q = searchQuery.toLowerCase();
    return (
      s.brand.toLowerCase().includes(q) ||
      s.model.toLowerCase().includes(q) ||
      s.engineCode.toLowerCase().includes(q)
    );
  });

  const handleGenerateSpecWithAi = async () => {
    const keyToUse = apiKey.trim();
    if (!keyToUse) {
      setShowKeyInput(true);
      setAiError("Informe sua GEMINI_API_KEY para gerar fichas de qualquer veículo.");
      return;
    }
    if (!searchQuery.trim()) return;
    setGeneratingSpec(true);
    setAiError(null);
    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey: keyToUse });
      const prompt = `Gere uma ficha técnica automotiva em JSON válido (sem markdown, apenas JSON puro) para o veículo "${searchQuery.trim()}" seguindo exatamente esta estrutura:
{
  "brand": "Marca",
  "model": "Modelo",
  "years": "Anos",
  "engineCode": "Código do Motor",
  "displacement": "Cilindrada",
  "firingOrder": "Ordem de ignição",
  "torques": [{"component": "Cabeçote", "stage1": "30 Nm", "stage2": "+ 90°", "sequenceNote": "Espiral do centro para fora"}],
  "timingSystem": {"type": "belt", "intervalKm": 60000, "marksSummary": "Resumo", "steps": ["Passo 1"]},
  "fluids": [{"system": "Óleo do Motor", "specification": "5W-30", "capacity": "4,0 L", "intervalKm": 10000}],
  "electricalNotes": ["Nota elétrica 1"]
}`;
      const res = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });
      const raw = (res.text ?? "").replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(raw);
      const newSpec: TechnicalVehicleSpec = {
        id: `spec-ai-${Date.now()}`,
        brand: parsed.brand || searchQuery.trim(),
        model: parsed.model || "",
        years: parsed.years || "—",
        engineCode: parsed.engineCode || "—",
        displacement: parsed.displacement || "—",
        firingOrder: parsed.firingOrder || "—",
        torques: parsed.torques || [],
        timingSystem: parsed.timingSystem || {
          type: "chain",
          intervalKm: 999999,
          marksSummary: "—",
          steps: [],
        },
        fluids: parsed.fluids || [],
        electricalNotes: parsed.electricalNotes || [],
        updatedAt: new Date().toISOString(),
      };
      await db.technicalSpecs.put(newSpec);
      setSpecs((prev) => [newSpec, ...prev]);
      setSelectedId(newSpec.id);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? `Erro ao gerar ficha: ${err.message}`
          : "Erro ao gerar ficha."
      );
    } finally {
      setGeneratingSpec(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
      {/* Enciclopédia Técnica (2/3) */}
      <div className="xl:col-span-2 space-y-4">
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#F59E0B]" />
              <h2 className="font-semibold">
                Enciclopédia Técnica ({specs.length} veículos)
              </h2>
            </div>

            <select
              value={selectedId}
              onChange={(e) => {
                const val = e.target.value;
                const existing = specs.find((s) => s.id === val);
                if (existing) {
                  setSelectedId(val);
                } else {
                  const node = catalogTree.find((n) => n.id === val);
                  if (node) {
                    setSearchQuery(`${node.brand} ${node.model} ${node.engine}`);
                  }
                }
              }}
              className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm font-medium max-w-full"
            >
              <optgroup label="Fichas Técnicas Salvas (Offline)">
                {(filteredSpecs.length > 0 ? filteredSpecs : specs).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.brand} {s.model} ({s.engineCode})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Catálogo Completo de Montadoras (Gerar com IA)">
                {catalogTree.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.brand} {n.model} {n.yearStart}-{n.yearEnd} ({n.engine})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="Buscar veículo (ex: Captiva, Logan, Corolla) ou digite qualquer carro para gerar com IA..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
            />
            {searchQuery.trim() && filteredSpecs.length === 0 && (
              <button
                type="button"
                onClick={handleGenerateSpecWithAi}
                disabled={generatingSpec}
                className="px-4 py-2 rounded-lg bg-[#F59E0B] text-[#0F172A] font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                {generatingSpec
                  ? "Gerando ficha..."
                  : "Gerar Ficha com IA Gemini"}
              </button>
            )}
          </div>
        </div>

        {activeSpec && (
          <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
              <div>
                <h3 className="text-lg font-bold">
                  {activeSpec.brand} {activeSpec.model}
                </h3>
                <p className="text-xs text-[var(--muted-foreground)]">
                  Motor {activeSpec.engineCode} • {activeSpec.displacement} •
                  Ordem de Ignição: {activeSpec.firingOrder}
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-[#F59E0B]/15 text-[#F59E0B] font-semibold">
                {activeSpec.years}
              </span>
            </div>

            {/* Tabs */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: "torques", label: "Torques de Aperto", icon: Wrench },
                { id: "timing", label: "Sincronismo", icon: BookOpen },
                { id: "fluids", label: "Fluidos & Capacidades", icon: Droplets },
                { id: "electrical", label: "Notas Elétricas", icon: Zap },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() =>
                      setTab(t.id as "torques" | "timing" | "fluids" | "electrical")
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 border ${
                      tab === t.id
                        ? "bg-[#F59E0B] text-[#0F172A] border-[#F59E0B]"
                        : "border-[var(--border)] hover:bg-[var(--secondary)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {tab === "torques" && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)]">
                      <th className="py-2 pr-3">Componente</th>
                      <th className="py-2 pr-3">1ª Etapa</th>
                      <th className="py-2 pr-3">2ª Etapa</th>
                      <th className="py-2">3ª Etapa / Obs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeSpec.torques.map((tq, i) => (
                      <tr
                        key={i}
                        className="border-b border-[var(--border)]/50 last:border-0"
                      >
                        <td className="py-2.5 pr-3 font-medium">
                          {tq.component}
                          {tq.sequenceNote && (
                            <span className="block text-[11px] text-[var(--muted-foreground)]">
                              {tq.sequenceNote}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[#F59E0B]">
                          {tq.stage1}
                        </td>
                        <td className="py-2.5 pr-3 font-mono">
                          {tq.stage2 ?? "—"}
                        </td>
                        <td className="py-2.5 font-mono">
                          {tq.stage3 ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === "timing" && (
              <div className="space-y-3 text-sm">
                <div className="p-3 rounded-lg bg-[var(--background)] border border-[var(--border)]">
                  <span className="font-semibold text-[#F59E0B]">
                    Sistema:{" "}
                    {activeSpec.timingSystem.type === "belt"
                      ? "Correia Dentada"
                      : "Corrente de Comando"}
                  </span>{" "}
                  • Troca recomendada:{" "}
                  {activeSpec.timingSystem.intervalKm >= 999999
                    ? "Livre de troca periódica"
                    : `${activeSpec.timingSystem.intervalKm.toLocaleString("pt-BR")} km`}
                </div>
                <p className="text-xs text-[var(--muted-foreground)]">
                  {activeSpec.timingSystem.marksSummary}
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-sm">
                  {activeSpec.timingSystem.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>

                {/* Diagrama SVG de Sincronismo (Polias e Marcas de Ponto) */}
                <div className="p-3 rounded-lg bg-[var(--background)] border border-[var(--border)]">
                  <div className="text-[11px] font-semibold text-[var(--muted-foreground)] mb-2">
                    Diagrama Esquemático de Sincronismo (Polias & Pontos)
                  </div>
                  <svg viewBox="0 0 360 160" className="w-full h-40">
                    {/* Polia Comando Admissão */}
                    <circle cx="110" cy="48" r="28" fill="none" stroke="#F59E0B" strokeWidth="2.5" />
                    <circle cx="110" cy="48" r="6" fill="#F59E0B" />
                    <line x1="110" y1="20" x2="110" y2="12" stroke="#EF4444" strokeWidth="2.5" />
                    <text x="110" y="90" textAnchor="middle" fill="currentColor" fontSize="9">CMP Adm</text>

                    {/* Polia Comando Escape */}
                    <circle cx="250" cy="48" r="28" fill="none" stroke="#F59E0B" strokeWidth="2.5" />
                    <circle cx="250" cy="48" r="6" fill="#F59E0B" />
                    <line x1="250" y1="20" x2="250" y2="12" stroke="#EF4444" strokeWidth="2.5" />
                    <text x="250" y="90" textAnchor="middle" fill="currentColor" fontSize="9">CMP Esc</text>

                    {/* Polia Virabrequim */}
                    <circle cx="180" cy="128" r="20" fill="none" stroke="#10B981" strokeWidth="2.5" />
                    <circle cx="180" cy="128" r="5" fill="#10B981" />
                    <line x1="180" y1="148" x2="180" y2="156" stroke="#EF4444" strokeWidth="2.5" />
                    <text x="180" y="102" textAnchor="middle" fill="currentColor" fontSize="9">CKP (PMS)</text>

                    {/* Correia / Corrente */}
                    <path
                      d="M 82 48 L 160 128 M 278 48 L 200 128 M 110 20 L 250 20"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                      opacity="0.5"
                    />
                  </svg>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      window.open(
                        `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(
                          `diagrama ponto sincronismo ${activeSpec.brand} ${activeSpec.model} ${activeSpec.engineCode}`
                        )}`,
                        "_blank"
                      )
                    }
                    className="px-3 py-2 rounded-lg bg-[#F59E0B] text-[#0F1115] text-xs font-bold"
                  >
                    Buscar Diagrama Real na Internet
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      window.open(
                        `https://www.google.com/search?q=${encodeURIComponent(
                          `manual de reparo oficina ${activeSpec.brand} ${activeSpec.model} ${activeSpec.engineCode} pdf`
                        )}`,
                        "_blank"
                      )
                    }
                    className="px-3 py-2 rounded-lg border border-[var(--border)] text-xs font-semibold"
                  >
                    Buscar Manuais de Reparo (PDF)
                  </button>
                </div>
              </div>
            )}

            {tab === "fluids" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeSpec.fluids.map((fl, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-lg bg-[var(--background)] border border-[var(--border)] space-y-1"
                  >
                    <div className="font-semibold text-sm text-[#F59E0B]">
                      {fl.system}
                    </div>
                    <div className="text-xs">{fl.specification}</div>
                    <div className="text-xs text-[var(--muted-foreground)]">
                      Capacidade: <strong>{fl.capacity}</strong> • Troca:{" "}
                      {fl.intervalKm.toLocaleString("pt-BR")} km
                    </div>
                  </div>
                ))}
              </div>
            )}

            {tab === "electrical" && (
              <div className="space-y-3">
                <ul className="space-y-2 text-sm list-disc list-inside">
                  {activeSpec.electricalNotes.map((note, i) => (
                    <li key={i}>{note}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() =>
                    window.open(
                      `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(
                        `esquema eletrico injeção eletronica ${activeSpec.brand} ${activeSpec.model} ${activeSpec.engineCode}`
                      )}`,
                      "_blank"
                    )
                  }
                  className="px-3 py-2 rounded-lg bg-[#F59E0B] text-[#0F1115] text-xs font-bold"
                >
                  Buscar Esquemas Elétricos Completos
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Copiloto Técnico Google Gemini (1/3) */}
      <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#F59E0B]" />
            <h2 className="font-semibold">Copiloto Técnico Gemini</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowKeyInput((v) => !v)}
            className="text-xs flex items-center gap-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            <KeyRound className="w-3.5 h-3.5" /> API Key
          </button>
        </div>

        {showKeyInput && (
          <div className="p-3 rounded-lg bg-[var(--background)] border border-[var(--border)] space-y-2">
            <input
              type="password"
              placeholder="Cole sua GEMINI_API_KEY"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-[var(--card)] border border-[var(--border)] text-xs"
            />
            <button
              type="button"
              onClick={handleSaveKey}
              className="px-3 py-1 rounded bg-[#10B981] text-[#0F172A] text-xs font-semibold"
            >
              Salvar Localmente
            </button>
          </div>
        )}

        <form onSubmit={handleAskGemini} className="space-y-3">
          <textarea
            rows={4}
            placeholder="Informe códigos OBD2 (ex: P0300, P0171) e sintomas do veículo..."
            value={symptoms}
            onChange={(e) => setSymptoms(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
            required
          />
          <button
            type="submit"
            disabled={loadingAi}
            className="w-full py-2.5 rounded-lg bg-[#F59E0B] text-[#0F172A] font-semibold text-sm hover:bg-[#D97706] disabled:opacity-50"
          >
            {loadingAi ? "Analisando com Gemini..." : "Diagnosticar com IA"}
          </button>
        </form>

        {aiError && (
          <div className="p-3 rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#EF4444] text-xs">
            {aiError}
          </div>
        )}

        {aiResult && (
          <div className="p-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-xs whitespace-pre-wrap max-h-96 overflow-y-auto leading-relaxed">
            {aiResult}
          </div>
        )}
      </div>
    </div>
  );
}
