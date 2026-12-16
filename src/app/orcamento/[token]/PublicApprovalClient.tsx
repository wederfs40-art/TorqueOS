"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CheckCircle2, Wrench, ShieldCheck } from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { seedDatabaseIfEmpty } from "@/lib/db/seeds";
import { formatCurrencyBRL } from "@/lib/utils";
import type { WorkOrder } from "@/types/torqueos";

function PublicApprovalContent() {
  const params = useParams<{ token: string }>();
  const [order, setOrder] = useState<WorkOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [approvedNow, setApprovedNow] = useState(false);

  useEffect(() => {
    (async () => {
      await seedDatabaseIfEmpty();
      const found = await db.workOrders
        .where("publicApprovalToken")
        .equals(params.token)
        .first();
      setOrder(found ?? null);
      setLoading(false);
    })();
  }, [params.token]);

  const handleApprove = async () => {
    if (!order) return;
    const updated: WorkOrder = {
      ...order,
      status: "in_progress",
      customerApprovedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await db.workOrders.put(updated);
    await enqueueSync(
      "work_orders",
      updated.id,
      updated.tenantId,
      "update",
      updated
    );
    setOrder(updated);
    setApprovedNow(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0F172A] text-[#F8FAFC]">
        Carregando orçamento...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0F172A] text-[#F8FAFC] p-6">
        <div className="max-w-md text-center space-y-2">
          <h1 className="text-xl font-bold text-[#EF4444]">
            Orçamento não encontrado
          </h1>
          <p className="text-sm text-[#94A3B8]">
            Verifique o link enviado pela oficina.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0F172A] text-[#F8FAFC] p-4 sm:p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="p-5 rounded-xl bg-[#1E293B] border border-[#334155] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#F59E0B] text-[#0F172A] flex items-center justify-center">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-lg">
                Orçamento O.S. #{order.osNumber}
              </h1>
              <p className="text-xs text-[#94A3B8]">
                Aprovação Digital TorqueOS
              </p>
            </div>
          </div>
          <span className="text-lg font-bold text-[#10B981]">
            {formatCurrencyBRL(order.grandTotal)}
          </span>
        </div>

        <div className="p-5 rounded-xl bg-[#1E293B] border border-[#334155] space-y-4">
          <div>
            <h2 className="text-xs uppercase text-[#94A3B8] font-semibold">
              Relato / Diagnóstico
            </h2>
            <p className="text-sm mt-1">{order.complaint}</p>
          </div>

          <div>
            <h2 className="text-xs uppercase text-[#94A3B8] font-semibold mb-2">
              Peças ({formatCurrencyBRL(order.totalParts)})
            </h2>
            <div className="space-y-1.5 text-sm">
              {order.parts.map((p) => (
                <div key={p.id} className="flex justify-between">
                  <span>
                    {p.quantity}x {p.name}
                  </span>
                  <span className="font-mono">
                    {formatCurrencyBRL(p.totalPrice)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs uppercase text-[#94A3B8] font-semibold mb-2">
              Mão de Obra ({formatCurrencyBRL(order.totalServices)})
            </h2>
            <div className="space-y-1.5 text-sm">
              {order.services.map((s) => (
                <div key={s.id} className="flex justify-between">
                  <span>{s.description}</span>
                  <span className="font-mono">
                    {formatCurrencyBRL(s.totalPrice)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {order.customerApprovedAt || approvedNow ? (
            <div className="p-4 rounded-lg bg-[#10B981]/15 border border-[#10B981]/40 text-[#10B981] flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2 className="w-5 h-5" />
              Orçamento aprovado! A oficina já foi notificada.
            </div>
          ) : (
            <button
              onClick={handleApprove}
              className="w-full py-3 rounded-lg bg-[#10B981] text-[#0F172A] font-bold text-sm flex items-center justify-center gap-2 hover:opacity-90"
            >
              <ShieldCheck className="w-5 h-5" />
              Aprovar Orçamento Agora
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PublicApprovalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#0F172A] text-[#F8FAFC]">
          Carregando orçamento...
        </div>
      }
    >
      <PublicApprovalContent />
    </Suspense>
  );
}
