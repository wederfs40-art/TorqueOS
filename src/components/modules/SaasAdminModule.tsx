"use client";

import React, { useEffect, useState } from "react";
import { Crown, Check, Building2, PlusCircle, TrendingUp } from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { formatCurrencyBRL } from "@/lib/utils";
import type { SaasPlan, Tenant } from "@/types/torqueos";

export function SaasAdminModule() {
  const { activeTenant, activePlan, refreshContext } = useTorqueOS();
  const [plans, setPlans] = useState<SaasPlan[]>([]);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [newName, setNewName] = useState("");
  const [newCnpj, setNewCnpj] = useState("");
  const [newEmail, setNewEmail] = useState("");

  const loadData = async () => {
    setPlans(await db.saasPlans.toArray());
    setTenants(await db.tenants.toArray());
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleChangePlan = async (planId: string) => {
    if (!activeTenant) return;
    const updated: Tenant = {
      ...activeTenant,
      planId,
      updatedAt: new Date().toISOString(),
    };
    await db.tenants.put(updated);
    await enqueueSync("tenants", updated.id, updated.id, "update", updated);
    await refreshContext();
    await loadData();
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newCnpj.trim()) return;
    const id = crypto.randomUUID();
    const tenant: Tenant = {
      id,
      name: newName.trim(),
      cnpj: newCnpj.trim(),
      phone: "(11) 99999-0000",
      email: newEmail.trim() || "contato@oficina.com.br",
      address: "Endereço a definir",
      primaryColor: "#F59E0B",
      planId: "plan-master",
      subscriptionStatus: "trialing",
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.tenants.put(tenant);
    await enqueueSync("tenants", tenant.id, tenant.id, "create", tenant);
    setNewName("");
    setNewCnpj("");
    setNewEmail("");
    await loadData();
  };

  const estimatedMrr = tenants.reduce((acc, t) => {
    const p = plans.find((pl) => pl.id === t.planId);
    return acc + (p?.monthlyPriceBrl ?? 0);
  }, 0);

  return (
    <div className="space-y-6">
      {/* Super Admin KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)]">
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>MRR Estimado (SaaS)</span>
            <TrendingUp className="w-4 h-4 text-[#10B981]" />
          </div>
          <div className="text-2xl font-bold mt-1">
            {formatCurrencyBRL(estimatedMrr)}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)]">
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>Oficinas Cadastradas</span>
            <Building2 className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="text-2xl font-bold mt-1">{tenants.length}</div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)]">
          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>Plano Atual da Oficina</span>
            <Crown className="w-4 h-4 text-[#F59E0B]" />
          </div>
          <div className="text-lg font-bold mt-1 truncate">
            {activePlan?.name ?? "—"}
          </div>
        </div>
      </div>

      {/* Planos & Feature Flags */}
      <div>
        <h2 className="text-lg font-semibold mb-3">
          Planos SaaS & Feature Flags (Simulação de Upgrade/Downgrade)
        </h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {plans.map((plan) => {
            const isCurrent = activePlan?.id === plan.id;
            return (
              <div
                key={plan.id}
                className={`p-5 rounded-xl border flex flex-col justify-between ${
                  isCurrent
                    ? "bg-[var(--card)] border-[#F59E0B] ring-1 ring-[#F59E0B]"
                    : "bg-[var(--card)] border-[var(--border)]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-base">{plan.name}</h3>
                    {isCurrent && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] font-semibold">
                        Ativo
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)] mt-1">
                    {plan.description}
                  </p>
                  <div className="text-2xl font-bold mt-4">
                    {formatCurrencyBRL(plan.monthlyPriceBrl)}
                    <span className="text-xs font-normal text-[var(--muted-foreground)]">
                      /mês
                    </span>
                  </div>
                  <ul className="mt-4 space-y-1.5 text-xs">
                    <li className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                      Pátio Kanban & Checklist Visual
                    </li>
                    {plan.features.partsCatalog && (
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        Catálogo OEM + XML NF-e
                      </li>
                    )}
                    {plan.features.technicalEncyclopedia && (
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        Enciclopédia Técnica + IA Gemini
                      </li>
                    )}
                    {plan.features.obd2Scanner && (
                      <li className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        Scanner OBD2 + Rotinas UDS
                      </li>
                    )}
                  </ul>
                </div>

                <button
                  onClick={() => handleChangePlan(plan.id)}
                  disabled={isCurrent}
                  className={`mt-5 w-full py-2 rounded-lg text-sm font-semibold transition-colors ${
                    isCurrent
                      ? "bg-[var(--secondary)] text-[var(--muted-foreground)] cursor-default"
                      : "bg-[#F59E0B] text-[#0F172A] hover:bg-[#D97706]"
                  }`}
                >
                  {isCurrent ? "Plano Atual" : "Ativar este Plano"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Onboarding Nova Oficina (Trial 14 dias) */}
      <form
        onSubmit={handleCreateTenant}
        className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-4"
      >
        <div className="flex items-center gap-2 font-semibold">
          <PlusCircle className="w-4 h-4 text-[#F59E0B]" />
          <span>Onboarding Rápido de Nova Oficina (Trial 14 dias)</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            placeholder="Nome da Oficina"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
            required
          />
          <input
            type="text"
            placeholder="CNPJ"
            value={newCnpj}
            onChange={(e) => setNewCnpj(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
            required
          />
          <input
            type="email"
            placeholder="E-mail do Responsável"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[var(--background)] border border-[var(--border)] text-sm"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-[#10B981] text-[#0F172A] font-semibold text-sm hover:opacity-90"
        >
          Criar Ambiente Isolado (Tenant)
        </button>
      </form>
    </div>
  );
}
