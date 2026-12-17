"use client";

import React, { useEffect, useState } from "react";
import { Users, Car, Plus, Trash2 } from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import type { Customer, Vehicle } from "@/types/torqueos";

export function ClientsVehiclesModule() {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [tab, setTab] = useState<"clients" | "vehicles">("clients");
  const [clients, setClients] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);

  // Novo Cliente
  const [cName, setCName] = useState("");
  const [cCpf, setCCpf] = useState("");
  const [cPhone, setCPhone] = useState("");

  // Novo Veículo
  const [vClientId, setVClientId] = useState("");
  const [vPlate, setVPlate] = useState("");
  const [vBrand, setVBrand] = useState("");
  const [vModel, setVModel] = useState("");
  const [vYear, setVYear] = useState(2022);
  const [vEngine, setVEngine] = useState("");

  const loadAll = async () => {
    if (!activeTenant) return;
    const [cList, vList] = await Promise.all([
      db.customers.where("tenantId").equals(activeTenant.id).toArray(),
      db.vehicles.where("tenantId").equals(activeTenant.id).toArray(),
    ]);
    setClients(cList);
    setVehicles(vList);
    if (cList.length > 0 && !vClientId) setVClientId(cList[0].id);
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTenant]);

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant || !cName.trim()) return;
    const now = new Date().toISOString();
    const cust: Customer = {
      id: crypto.randomUUID(),
      tenantId: activeTenant.id,
      name: cName.trim(),
      cpfCnpj: cCpf.trim() || "—",
      phone: cPhone.trim(),
      whatsapp: cPhone.replace(/\D/g, ""),
      createdAt: now,
      updatedAt: now,
    };
    await db.customers.put(cust);
    await enqueueSync("customers", cust.id, activeTenant.id, "create", cust);
    setCName("");
    setCCpf("");
    setCPhone("");
    await refreshContext();
    await loadAll();
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant || !vPlate.trim() || !vClientId) return;
    const now = new Date().toISOString();
    const veh: Vehicle = {
      id: crypto.randomUUID(),
      tenantId: activeTenant.id,
      customerId: vClientId,
      plate: vPlate.toUpperCase().trim(),
      brand: vBrand.trim() || "Marca",
      model: vModel.trim() || "Modelo",
      year: vYear,
      engineCode: vEngine.trim() || "—",
      fuelType: "flex",
      bodyType: "hatch",
      currentKm: 0,
      avgMonthlyKm: 1000,
      createdAt: now,
      updatedAt: now,
    };
    await db.vehicles.put(veh);
    await enqueueSync("vehicles", veh.id, activeTenant.id, "create", veh);
    setVPlate("");
    setVBrand("");
    setVModel("");
    setVEngine("");
    await refreshContext();
    await loadAll();
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          onClick={() => setTab("clients")}
          className={`min-h-[44px] px-4 rounded-lg text-xs font-bold flex items-center gap-1.5 border ${
            tab === "clients"
              ? "bg-[#F59E0B] text-[#0F1115] border-[#F59E0B]"
              : "bg-[var(--card)] border-[var(--border)]"
          }`}
        >
          <Users className="w-4 h-4" /> Cadastro de Clientes ({clients.length})
        </button>
        <button
          onClick={() => setTab("vehicles")}
          className={`min-h-[44px] px-4 rounded-lg text-xs font-bold flex items-center gap-1.5 border ${
            tab === "vehicles"
              ? "bg-[#F59E0B] text-[#0F1115] border-[#F59E0B]"
              : "bg-[var(--card)] border-[var(--border)]"
          }`}
        >
          <Car className="w-4 h-4" /> Cadastro de Veículos ({vehicles.length})
        </button>
      </div>

      {tab === "clients" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddClient}
            className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs"
          >
            <input
              type="text"
              placeholder="Nome completo"
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
              required
            />
            <input
              type="text"
              placeholder="CPF / CNPJ"
              value={cCpf}
              onChange={(e) => setCCpf(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
            />
            <input
              type="text"
              placeholder="Telefone / WhatsApp"
              value={cPhone}
              onChange={(e) => setCPhone(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono"
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" /> Cadastrar Cliente
            </button>
          </form>

          <div className="rounded-xl bg-[var(--card)] border border-[var(--border)] divide-y divide-[var(--border)]">
            {clients.map((c) => (
              <div
                key={c.id}
                className="p-3.5 flex items-center justify-between text-xs"
              >
                <div>
                  <div className="font-bold text-sm">{c.name}</div>
                  <div className="text-[var(--muted-foreground)] font-mono">
                    {c.cpfCnpj} • {c.phone}
                  </div>
                </div>
                <button
                  onClick={async () => {
                    await db.customers.delete(c.id);
                    await loadAll();
                  }}
                  className="p-2 text-red-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "vehicles" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddVehicle}
            className="p-4 rounded-xl bg-[var(--card)] border border-[var(--border)] grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs"
          >
            <select
              value={vClientId}
              onChange={(e) => setVClientId(e.target.value)}
              className="col-span-2 min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Placa"
              value={vPlate}
              onChange={(e) => setVPlate(e.target.value.toUpperCase())}
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)] font-mono uppercase"
              required
            />
            <input
              type="text"
              placeholder="Marca"
              value={vBrand}
              onChange={(e) => setVBrand(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
            />
            <input
              type="text"
              placeholder="Modelo"
              value={vModel}
              onChange={(e) => setVModel(e.target.value)}
              className="min-h-[44px] px-3 rounded-lg bg-[var(--background)] border border-[var(--border)]"
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" /> Veículo
            </button>
          </form>

          <div className="rounded-xl bg-[var(--card)] border border-[var(--border)] divide-y divide-[var(--border)]">
            {vehicles.map((v) => {
              const owner = clients.find((c) => c.id === v.customerId);
              return (
                <div
                  key={v.id}
                  className="p-3.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-[#F59E0B] mr-2">
                      {v.plate}
                    </span>
                    <strong>
                      {v.brand} {v.model}
                    </strong>{" "}
                    ({v.year}) • Proprietário: {owner?.name ?? "—"}
                  </div>
                  <button
                    onClick={async () => {
                      await db.vehicles.delete(v.id);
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
    </div>
  );
}
