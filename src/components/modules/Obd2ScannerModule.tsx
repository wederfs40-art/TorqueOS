"use client";

import React, { useEffect, useState } from "react";
import {
  Cpu,
  Plug,
  AlertTriangle,
  Trash2,
  ShieldAlert,
  Sparkles,
  Lock,
  CheckCircle2,
} from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import type {
  Obd2Dtc,
  Obd2LiveSnapshot,
  Obd2TelemetryRecord,
} from "@/types/torqueos";

const SAMPLE_DTCS: Obd2Dtc[] = [
  {
    code: "P0300",
    status: "stored",
    descriptionPt: "Falha de ignição aleatória / múltiplos cilindros detectada",
  },
  {
    code: "P0171",
    status: "pending",
    descriptionPt: "Sistema muito pobre (Banco 1) — verificar entrada de ar / pressão",
  },
];

export function Obd2ScannerModule({
  onSendToGemini,
}: {
  onSendToGemini?: (dtcSummary: string) => void;
}) {
  const { activeTenant, features, refreshContext } = useTorqueOS();
  const [adapterMode, setAdapterMode] = useState<
    "simulator" | "electron_serial" | "web_serial"
  >("simulator");
  const [connected, setConnected] = useState(false);
  const [engineRunningSim, setEngineRunningSim] = useState(true);
  const [dtcs, setDtcs] = useState<Obd2Dtc[]>([]);
  const [udsLog, setUdsLog] = useState<string[]>([]);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<Obd2LiveSnapshot>({
    rpm: 820,
    coolantTempC: 89,
    batteryVoltage: 13.8,
    throttlePositionPct: 14,
    mapKpa: 34,
    ignitionAdvanceDeg: 11,
    stftPct: 3.1,
    ltftPct: 5.4,
  });

  // Simulador Live Data
  useEffect(() => {
    if (!connected || adapterMode !== "simulator") return;
    const timer = setInterval(() => {
      setSnapshot((prev) => ({
        rpm: engineRunningSim
          ? Math.max(760, Math.min(920, prev.rpm + Math.round((Math.random() - 0.5) * 40)))
          : 0,
        coolantTempC: 89,
        batteryVoltage: engineRunningSim ? 13.8 : 12.5,
        throttlePositionPct: engineRunningSim ? 14 : 0,
        mapKpa: engineRunningSim ? 33 + Math.round(Math.random() * 3) : 99,
        ignitionAdvanceDeg: engineRunningSim ? 10 + Math.round(Math.random() * 3) : 0,
        stftPct: Number((2.5 + Math.random() * 1.5).toFixed(1)),
        ltftPct: 5.4,
      }));
    }, 800);
    return () => clearInterval(timer);
  }, [connected, adapterMode, engineRunningSim]);

  if (!features.obd2Scanner) {
    return (
      <div className="p-8 rounded-xl bg-[var(--card)] border border-[var(--border)] text-center space-y-2">
        <Lock className="w-8 h-8 text-[#F59E0B] mx-auto" />
        <h2 className="text-lg font-bold">
          Scanner OBD2 / UDS (Plano Master)
        </h2>
        <p className="text-sm text-[var(--muted-foreground)]">
          Ative o plano <strong>TorqueOS Master</strong> em Planos & Super
          Admin para liberar a telemetria OBD2 e rotinas UDS.
        </p>
      </div>
    );
  }

  const handleConnect = async () => {
    if (connected) {
      setConnected(false);
      setDtcs([]);
      return;
    }
    if (adapterMode === "web_serial" && "serial" in navigator) {
      try {
        // @ts-expect-error Web Serial API
        await navigator.serial.requestPort();
      } catch {
        return;
      }
    }
    setConnected(true);
    setDtcs(SAMPLE_DTCS);
  };

  // Trava de Segurança Obrigatória: Bateria >= 12.2V e RPM === 0
  const isSafetyLockOk = snapshot.batteryVoltage >= 12.2 && snapshot.rpm === 0;

  const handleClearDtcs = () => {
    if (!isSafetyLockOk) return;
    setDtcs([]);
    setUdsLog((prev) => [
      `[${new Date().toLocaleTimeString()}] Modo 04: Falhas apagadas e luz MIL resetada.`,
      ...prev,
    ]);
  };

  const handleUdsRoutine = (routineName: string) => {
    if (!isSafetyLockOk) return;
    setUdsLog((prev) => [
      `[${new Date().toLocaleTimeString()}] UDS ISO 14229: "${routineName}" executada com sucesso.`,
      ...prev,
    ]);
  };

  const handleAttachToOsAndAi = async () => {
    if (!activeTenant) return;
    const os = await db.workOrders
      .where("tenantId")
      .equals(activeTenant.id)
      .first();

    const record: Obd2TelemetryRecord = {
      id: crypto.randomUUID(),
      tenantId: activeTenant.id,
      workOrderId: os?.id ?? "avulso",
      vehicleId: os?.vehicleId ?? "avulso",
      adapterType: adapterMode,
      protocol: "ISO 15765-4 (CAN 11/500)",
      dtcs,
      snapshot,
      udsActionsExecuted: udsLog,
      capturedAt: new Date().toISOString(),
    };
    await db.obd2Telemetry.put(record);
    await enqueueSync(
      "obd2_telemetry",
      record.id,
      activeTenant.id,
      "create",
      record
    );
    await refreshContext();
    setSavedMsg("Telemetria anexada à O.S.!");

    if (onSendToGemini) {
      const summary = dtcs.length
        ? dtcs.map((d) => `${d.code}: ${d.descriptionPt}`).join("\n")
        : `RPM: ${snapshot.rpm}, Temp: ${snapshot.coolantTempC}°C, Bateria: ${snapshot.batteryVoltage}V`;
      onSendToGemini(summary);
    }
  };

  return (
    <div className="space-y-6">
      {/* Barra de Conexão */}
      <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Cpu className="w-5 h-5 text-[#F59E0B]" />
          <select
            value={adapterMode}
            onChange={(e) =>
              setAdapterMode(
                e.target.value as "simulator" | "electron_serial" | "web_serial"
              )
            }
            disabled={connected}
            className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
          >
            <option value="simulator">Simulador OBD2 Integrado</option>
            <option value="electron_serial">Electron SerialPort (Windows COM)</option>
            <option value="web_serial">Web Serial API (Chrome / Android)</option>
          </select>

          <button
            onClick={handleConnect}
            className={`px-4 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 ${
              connected
                ? "bg-[#EF4444] text-white"
                : "bg-[#10B981] text-[#0F172A]"
            }`}
          >
            <Plug className="w-4 h-4" />
            {connected ? "Desconectar" : "Conectar ELM327"}
          </button>
        </div>

        {connected && adapterMode === "simulator" && (
          <button
            onClick={() => setEngineRunningSim((v) => !v)}
            className="px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium hover:bg-[var(--secondary)]"
          >
            Simular:{" "}
            <strong>
              {engineRunningSim
                ? "Motor Ligado (RPM > 0)"
                : "Chave Ligada / Motor Desligado (RPM = 0)"}
            </strong>
          </button>
        )}
      </div>

      {/* Live Data PIDs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Rotação (01 0C)", value: `${snapshot.rpm} RPM` },
          { label: "Arrefecimento (01 05)", value: `${snapshot.coolantTempC} °C` },
          { label: "Bateria (AT RV)", value: `${snapshot.batteryVoltage.toFixed(1)} V` },
          { label: "Borboleta (01 11)", value: `${snapshot.throttlePositionPct}%` },
          { label: "Pressão MAP (01 0B)", value: `${snapshot.mapKpa} kPa` },
          { label: "Avanço Ignição (01 0E)", value: `${snapshot.ignitionAdvanceDeg}°` },
          { label: "STFT (01 06)", value: `${snapshot.stftPct}%` },
          { label: "LTFT (01 07)", value: `${snapshot.ltftPct}%` },
        ].map((pid) => (
          <div
            key={pid.label}
            className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)]"
          >
            <div className="text-[11px] text-[var(--muted-foreground)]">
              {pid.label}
            </div>
            <div className="text-xl font-bold font-mono mt-1 text-[#F59E0B]">
              {connected ? pid.value : "—"}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Códigos de Falha (DTCs) */}
        <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#EF4444]" />
              Códigos de Falha (DTCs)
            </h3>
            <button
              onClick={handleClearDtcs}
              disabled={!connected || !isSafetyLockOk || dtcs.length === 0}
              className="px-3 py-1.5 rounded-lg bg-[#EF4444]/20 text-[#EF4444] text-xs font-semibold flex items-center gap-1 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Apagar Falhas (Modo 04)
            </button>
          </div>

          {dtcs.length === 0 ? (
            <p className="text-xs text-[var(--muted-foreground)]">
              {connected
                ? "Nenhuma falha gravada ou pendente."
                : "Conecte o scanner para ler os DTCs."}
            </p>
          ) : (
            <div className="space-y-2">
              {dtcs.map((d) => (
                <div
                  key={d.code}
                  className="p-3 rounded-lg bg-[var(--background)] border border-[#EF4444]/30 flex items-start justify-between gap-2"
                >
                  <div>
                    <span className="font-mono font-bold text-sm text-[#EF4444]">
                      {d.code}
                    </span>
                    <p className="text-xs mt-0.5">{d.descriptionPt}</p>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--secondary)] uppercase">
                    {d.status === "stored" ? "Gravado" : "Pendente"}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={handleAttachToOsAndAi}
            disabled={!connected}
            className="w-full py-2.5 rounded-lg bg-[#F59E0B] text-[#0F172A] font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <Sparkles className="w-4 h-4" />
            Anexar Diagnóstico à O.S. & Analisar com IA
          </button>

          {savedMsg && (
            <div className="text-xs text-[#10B981] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> {savedMsg}
            </div>
          )}
        </div>

        {/* Funções de Serviço UDS + Trava de Segurança */}
        <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-4">
          <h3 className="font-semibold">
            Funções de Serviço & Ajustes de ECU (UDS / ISO 14229)
          </h3>

          <div
            className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
              isSafetyLockOk
                ? "bg-[#10B981]/10 border-[#10B981]/40 text-[#10B981]"
                : "bg-[#EF4444]/10 border-[#EF4444]/40 text-[#EF4444]"
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong>Trava de Segurança Obrigatória:</strong>{" "}
              {isSafetyLockOk
                ? "Liberada (Bateria >= 12.2V e Motor Desligado / RPM = 0)."
                : "BLOQUEADA — Desligue o motor (RPM = 0, chave ligada) e garanta bateria >= 12.2V para gravar na ECU."}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              "Reset Parâmetros (KAM)",
              "Aprendizado Borboleta",
              "Reset Aviso Revisão",
            ].map((routine) => (
              <button
                key={routine}
                disabled={!connected || !isSafetyLockOk}
                onClick={() => handleUdsRoutine(routine)}
                className="p-2.5 rounded-lg border border-[var(--border)] bg-[var(--background)] text-xs font-semibold hover:border-[#F59E0B] disabled:opacity-40"
              >
                {routine}
              </button>
            ))}
          </div>

          {udsLog.length > 0 && (
            <div className="p-3 rounded-lg bg-[var(--background)] border border-[var(--border)] text-[11px] font-mono space-y-1 max-h-32 overflow-y-auto">
              {udsLog.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
