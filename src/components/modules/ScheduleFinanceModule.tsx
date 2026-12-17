"use client";

import React, { useEffect, useState } from "react";
import { Calendar, DollarSign, Plus, Trash2 } from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import type { CrmReminder, FinancialTransaction, Vehicle } from "@/types/torqueos";

export function ScheduleFinanceModule() {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [tab, setTab] = useState<"schedule" | "finance">("schedule");
  const [reminders, setReminders] = useState<CrmReminder[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);

  // Novo Agendamento
  const [agVehicleId, setAgVehicleId] = useState("");
  const [agDate, setAgDate] = useState(new Date().toISOString().slice(0, 10));
  const [agReason, setAgReason] = useState("");

  // Novo Lançamento Financeiro
  const [txType, setTxType] = useState<"income" | "expense">("income");
  const [txDesc, setTxDesc] = useState("");
  const [txAmount, setTxAmount] = useState(0);

  const loadAll = async () => {
    if (!activeTenant) return;
    const [rList, vList, tList] = await Promise.all([
      db.crmReminders.where("tenantId").equals(activeTenant.id).toArray(),
      db.vehicles.where("tenantId").equals(activeTenant.id).toArray(),
      db.financialTransactions
        .where("tenantId")
        .equals(activeTenant.id)
        .toArray(),
    ]);
    setReminders(rList);
    setVehicles(vList);
    setTransactions(tList);
    if (vList.length > 0 && !agVehicleId) setAgVehicleId(vList[0].id);
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTenant]);

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant || !agReason.trim() || !agVehicleId) return;
    const veh = vehicles.find((v) => v.id === agVehicleId);
    const rem: CrmReminder = {
      id: crypto.randomUUID(),
      tenantId: activeTenant.id,
      customerId: veh?.customerId ?? "",
      vehicleId: agVehicleId,
      reason: agReason.trim(),
      predictedServiceDate: agDate,
      status: "scheduled",
      createdAt: new Date().toISOString(),
    };
    await db.crmReminders.put(rem);
    await enqueueSync("crm_reminders", rem.id, activeTenant.id, "create", rem);
    setAgReason("");
    await refreshContext();
    await loadAll();
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant || !txDesc.trim() || txAmount <= 0) return;
    const tx: FinancialTransaction = {
      id: crypto.randomUUID(),
      tenantId: activeTenant.id,
      type: txType,
      category: txType === "income" ? "Entrada" : "Despesa",
      description: txDesc.trim(),
      amount: txAmount,
      dueDate: new Date().toISOString().slice(0, 10),
      paidAt: new Date().toISOString(),
      status: "paid",
      createdAt: new Date().toISOString(),
    };
    await db.financialTransactions.put(tx);
    await enqueueSync(
      "financial_transactions",
      tx.id,
      activeTenant.id,
      "create",
      tx
    );
    setTxDesc("");
    setTxAmount(0);
    await refreshContext();
    await loadAll();
  };

  const totalIn = transactions
    .filter((t) => t.type === "income")
    .reduce((a, b) => a + b.amount, 0);
  const totalOut = transactions
    .filter((t) => t.type === "expense")
    .reduce((a, b) => a + b.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          onClick={() => setTab("schedule")}
          className={`min-h-[44px] px-4 rounded-lg text-xs font-bold flex items-center gap-1.5 border ${
            tab === "schedule"
              ? "bg-[#F59E0B] text-[#0F1115] border-[#F59E0B]"
              : "bg-[var(--card)] border-[var(--border)]"
          }`}
        >
          <Calendar className="w-4 h-4" /> Agenda ({reminders.length})
        </button>
        <button
          onClick={() => setTab("finance")}
          className={`min-h-[44px] px-4 rounded-lg text-xs font-bold flex items-center gap-1.5 border ${
            tab === "finance"
              ? "bg-[#F59E0B] text-[#0F1115] border-[#F59E0B]"
              : "bg-[var(--card)] border-[var(--border)]"
          }`}
        >
          <DollarSign className="w-4 h-4" /> Financeiro
        </button>
      </div>

      {tab === "schedule" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddSchedule}
            className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs"
          >
            <select
              value={agVehicleId}
              onChange={(e) => setAgVehicleId(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.plate} — {v.model}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={agDate}
              onChange={(e) => setAgDate(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
            />
            <input
              type="text"
              placeholder="Serviço agendado"
              value={agReason}
              onChange={(e) => setAgReason(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
              required
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" /> Agendar
            </button>
          </form>

          <div className="rounded-xl bg-[var(--card)] border border-[var(--border)] divide-y divide-[var(--border)]">
            {reminders.map((r) => {
              const veh = vehicles.find((v) => v.id === r.vehicleId);
              return (
                <div
                  key={r.id}
                  className="p-3.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-[#F59E0B] mr-2">
                      {r.predictedServiceDate}
                    </span>
                    <strong>{veh?.plate ?? "—"}</strong> — {r.reason}
                  </div>
                  <button
                    onClick={async () => {
                      await db.crmReminders.delete(r.id);
                      await loadAll();
                    }}
                    className="p-2 text-red-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "finance" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)]">
              <span className="text-[var(--muted-foreground)]">Entradas</span>
              <div className="text-lg font-bold font-mono text-emerald-500">
                {formatCurrencyBRL(totalIn)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)]">
              <span className="text-[var(--muted-foreground)]">Saídas</span>
              <div className="text-lg font-bold font-mono text-red-500">
                {formatCurrencyBRL(totalOut)}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)]">
              <span className="text-[var(--muted-foreground)]">Saldo</span>
              <div className="text-lg font-bold font-mono">
                {formatCurrencyBRL(totalIn - totalOut)}
              </div>
            </div>
          </div>

          <form
            onSubmit={handleAddTransaction}
            className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs"
          >
            <select
              value={txType}
              onChange={(e) =>
                setTxType(e.target.value as "income" | "expense")
              }
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-semibold"
            >
              <option value="income">Entrada</option>
              <option value="expense">Saída</option>
            </select>
            <input
              type="text"
              placeholder="Descrição"
              value={txDesc}
              onChange={(e) => setTxDesc(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
              required
            />
            <input
              type="number"
              step="0.01"
              placeholder="Valor R$"
              value={txAmount}
              onChange={(e) => setTxAmount(Number(e.target.value))}
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
              required
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" /> Lançar
            </button>
          </form>

          <div className="rounded-xl bg-[var(--card)] border border-[var(--border)] divide-y divide-[var(--border)]">
            {transactions.map((t) => (
              <div
                key={t.id}
                className="p-3.5 flex items-center justify-between text-xs"
              >
                <span>{t.description}</span>
                <span
                  className={`font-mono font-bold ${
                    t.type === "income" ? "text-emerald-500" : "text-red-500"
                  }`}
                >
                  {t.type === "income" ? "+" : "-"}{" "}
                  {formatCurrencyBRL(t.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
