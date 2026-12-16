"use client";

import React, { useEffect, useRef, useState } from "react";
import { Search, Trash2, Save, CheckCircle2, Fuel, Gauge } from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatPlate } from "@/lib/utils";
import type {
  DamagePoint,
  Vehicle,
  VehicleChecklist,
  WorkOrder,
} from "@/types/torqueos";

const DAMAGE_LABELS: Record<DamagePoint["type"], { label: string; color: string }> = {
  scratch: { label: "Risco", color: "#F59E0B" },
  dent: { label: "Amassado", color: "#EF4444" },
  crack: { label: "Trinca", color: "#3B82F6" },
  missing: { label: "Faltando", color: "#A855F7" },
  paint: { label: "Pintura", color: "#10B981" },
};

export function ChecklistModule() {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [plateQuery, setPlateQuery] = useState("BRA2E19");
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [workOrder, setWorkOrder] = useState<WorkOrder | null>(null);
  const [fuelLevel, setFuelLevel] = useState(50);
  const [kmAtEntry, setKmAtEntry] = useState(58400);
  const [selectedDamageType, setSelectedDamageType] =
    useState<DamagePoint["type"]>("scratch");
  const [damagePoints, setDamagePoints] = useState<DamagePoint[]>([]);
  const [observations, setObservations] = useState("");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const searchByPlate = async () => {
    if (!activeTenant) return;
    const clean = formatPlate(plateQuery);
    const found = await db.vehicles
      .where("tenantId")
      .equals(activeTenant.id)
      .filter((v) => v.plate.toUpperCase() === clean)
      .first();
    setVehicle(found ?? null);
    if (found) {
      setKmAtEntry(found.currentKm);
      const os = await db.workOrders
        .where("vehicleId")
        .equals(found.id)
        .first();
      setWorkOrder(os ?? null);
    }
  };

  useEffect(() => {
    if (activeTenant) {
      searchByPlate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTenant]);

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    setDamagePoints((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        x,
        y,
        type: selectedDamageType,
        notes: DAMAGE_LABELS[selectedDamageType].label,
      },
    ]);
  };

  // Digital Signature Canvas
  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    isDrawingRef.current = true;
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
  };

  const endDraw = () => {
    isDrawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleSaveChecklist = async () => {
    if (!activeTenant) return;
    const sigUrl = canvasRef.current?.toDataURL("image/png");
    const checklist: VehicleChecklist = {
      id: crypto.randomUUID(),
      tenantId: activeTenant.id,
      workOrderId: workOrder?.id ?? "avulso",
      fuelLevel,
      kmAtEntry,
      damagePoints,
      mediaUrls: [],
      customerSignatureDataUrl: sigUrl,
      observations,
      createdAt: new Date().toISOString(),
    };
    await db.checklists.put(checklist);
    await enqueueSync(
      "vehicle_checklists",
      checklist.id,
      activeTenant.id,
      "create",
      checklist
    );
    await refreshContext();
    setSavedMsg("Checklist salvo offline e enfileirado para sincronização!");
    setTimeout(() => setSavedMsg(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Busca por Placa */}
      <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <input
            type="text"
            value={plateQuery}
            onChange={(e) => setPlateQuery(e.target.value.toUpperCase())}
            placeholder="Placa (ex: BRA2E19)"
            className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm font-mono uppercase w-44"
          />
          <button
            onClick={searchByPlate}
            className="px-4 py-2 rounded-lg bg-[#F59E0B] text-[#0F172A] font-semibold text-sm flex items-center gap-1.5"
          >
            <Search className="w-4 h-4" />
            Buscar
          </button>
        </div>

        {vehicle ? (
          <div className="text-sm">
            <span className="font-bold text-[#F59E0B]">{vehicle.plate}</span> —{" "}
            {vehicle.brand} {vehicle.model} ({vehicle.year}) •{" "}
            <span className="text-[var(--muted-foreground)]">
              Motor {vehicle.engineCode}
            </span>
          </div>
        ) : (
          <div className="text-xs text-[var(--muted-foreground)]">
            Veículo não encontrado localmente.
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Mapa Interativo de Avarias SVG */}
        <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Mapa Interativo de Avarias (SVG)</h2>
            <button
              onClick={() => setDamagePoints([])}
              className="text-xs text-[#EF4444] flex items-center gap-1 hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" /> Limpar pontos
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {(Object.keys(DAMAGE_LABELS) as DamagePoint["type"][]).map(
              (type) => (
                <button
                  key={type}
                  onClick={() => setSelectedDamageType(type)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                    selectedDamageType === type
                      ? "border-[#F59E0B] bg-[#F59E0B]/20 text-[#F59E0B]"
                      : "border-[var(--border)] hover:bg-[var(--secondary)]"
                  }`}
                >
                  {DAMAGE_LABELS[type].label}
                </button>
              )
            )}
          </div>

          <div className="relative rounded-xl bg-[var(--background)] border border-[var(--border)] p-4">
            <svg
              viewBox="0 0 400 200"
              onClick={handleSvgClick}
              className="w-full h-56 cursor-crosshair select-none"
            >
              {/* Silhueta superior simplificada do veículo */}
              <rect
                x="45"
                y="35"
                width="310"
                height="130"
                rx="32"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                opacity="0.5"
              />
              {/* Para-brisa */}
              <path
                d="M115 45 L140 55 L140 145 L115 155 Z"
                fill="currentColor"
                opacity="0.15"
              />
              {/* Vidro traseiro */}
              <path
                d="M285 48 L260 58 L260 142 L285 152 Z"
                fill="currentColor"
                opacity="0.15"
              />
              {/* Teto */}
              <rect
                x="145"
                y="55"
                width="110"
                height="90"
                rx="8"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                opacity="0.3"
              />
              <text
                x="200"
                y="105"
                textAnchor="middle"
                fill="currentColor"
                opacity="0.35"
                fontSize="11"
              >
                CLIQUE PARA MARCAR AVARIA
              </text>

              {damagePoints.map((pt, idx) => (
                <g key={pt.id}>
                  <circle
                    cx={(pt.x / 100) * 400}
                    cy={(pt.y / 100) * 200}
                    r="9"
                    fill={DAMAGE_LABELS[pt.type].color}
                    opacity="0.85"
                  />
                  <text
                    x={(pt.x / 100) * 400}
                    y={(pt.y / 100) * 200 + 3.5}
                    textAnchor="middle"
                    fill="#0F172A"
                    fontSize="10"
                    fontWeight="bold"
                  >
                    {idx + 1}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </div>

        {/* Nível de Combustível, KM & Assinatura Digital */}
        <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-4">
          <h2 className="font-semibold">Dados de Entrada & Assinatura</h2>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-[var(--muted-foreground)] flex items-center gap-1 mb-1">
                <Fuel className="w-3.5 h-3.5 text-[#F59E0B]" />
                Combustível ({fuelLevel}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={fuelLevel}
                onChange={(e) => setFuelLevel(Number(e.target.value))}
                className="w-full accent-[#F59E0B]"
              />
            </div>
            <div>
              <label className="text-xs text-[var(--muted-foreground)] flex items-center gap-1 mb-1">
                <Gauge className="w-3.5 h-3.5 text-[#F59E0B]" />
                KM na Entrada
              </label>
              <input
                type="number"
                value={kmAtEntry}
                onChange={(e) => setKmAtEntry(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
              />
            </div>
          </div>

          <textarea
            rows={2}
            placeholder="Observações gerais do check-in..."
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
          />

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-[var(--muted-foreground)]">
                Assinatura Digital do Cliente
              </span>
              <button
                type="button"
                onClick={clearSignature}
                className="text-xs text-[var(--muted-foreground)] hover:underline"
              >
                Limpar assinatura
              </button>
            </div>
            <canvas
              ref={canvasRef}
              width={460}
              height={130}
              onPointerDown={startDraw}
              onPointerMove={draw}
              onPointerUp={endDraw}
              onPointerLeave={endDraw}
              className="w-full h-32 rounded-lg bg-[var(--background)] border border-dashed border-[var(--border)] touch-none cursor-crosshair"
            />
          </div>

          <button
            onClick={handleSaveChecklist}
            className="w-full py-2.5 rounded-lg bg-[#10B981] text-[#0F172A] font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90"
          >
            <Save className="w-4 h-4" />
            Salvar Termo de Entrada (Offline-First)
          </button>

          {savedMsg && (
            <div className="p-2.5 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {savedMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
