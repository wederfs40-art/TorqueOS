"use client";

import React, { useEffect, useState } from "react";
import { Users, Car, Plus, Trash2, Pencil, Search, X } from "lucide-react";
import { db, enqueueSync } from "@/lib/db/dexie";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import type { Customer, Vehicle } from "@/types/torqueos";

export function ClientsVehiclesModule() {
  const { activeTenant, refreshContext } = useTorqueOS();
  const [tab, setTab] = useState<"clients" | "vehicles">("clients");
  const [clients, setClients] = useState<Customer[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [search, setSearch] = useState("");

  // Cliente Form (Incluir / Editar)
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [cName, setCName] = useState("");
  const [cCpf, setCCpf] = useState("");
  const [cPhone, setCPhone] = useState("");

  // Veículo Form (Incluir / Editar)
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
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

  const resetClientForm = () => {
    setEditingClientId(null);
    setCName("");
    setCCpf("");
    setCPhone("");
  };

  const resetVehicleForm = () => {
    setEditingVehicleId(null);
    setVPlate("");
    setVBrand("");
    setVModel("");
    setVYear(2022);
    setVEngine("");
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant || !cName.trim()) return;
    const now = new Date().toISOString();
    const existing = editingClientId
      ? clients.find((c) => c.id === editingClientId)
      : undefined;

    const cust: Customer = {
      id: existing?.id ?? crypto.randomUUID(),
      tenantId: activeTenant.id,
      name: cName.trim(),
      cpfCnpj: cCpf.trim() || "—",
      phone: cPhone.trim(),
      whatsapp: cPhone.replace(/\D/g, ""),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await db.customers.put(cust);
    await enqueueSync(
      "customers",
      cust.id,
      activeTenant.id,
      existing ? "update" : "create",
      cust
    );
    resetClientForm();
    await refreshContext();
    await loadAll();
  };

  const handleSaveVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant || !vPlate.trim() || !vClientId) return;
    const now = new Date().toISOString();
    const existing = editingVehicleId
      ? vehicles.find((v) => v.id === editingVehicleId)
      : undefined;

    const veh: Vehicle = {
      id: existing?.id ?? crypto.randomUUID(),
      tenantId: activeTenant.id,
      customerId: vClientId,
      plate: vPlate.toUpperCase().trim(),
      brand: vBrand.trim() || "Marca",
      model: vModel.trim() || "Modelo",
      year: vYear,
      engineCode: vEngine.trim() || "—",
      fuelType: "flex",
      bodyType: "hatch",
      currentKm: existing?.currentKm ?? 0,
      avgMonthlyKm: existing?.avgMonthlyKm ?? 1000,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await db.vehicles.put(veh);
    await enqueueSync(
      "vehicles",
      veh.id,
      activeTenant.id,
      existing ? "update" : "create",
      veh
    );
    resetVehicleForm();
    await refreshContext();
    await loadAll();
  };

  const q = search.toLowerCase().trim();
  const filteredClients = clients.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.cpfCnpj.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q)
  );
  const filteredVehicles = vehicles.filter(
    (v) =>
      v.plate.toLowerCase().includes(q) ||
      v.brand.toLowerCase().includes(q) ||
      v.model.toLowerCase().includes(q)
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            onClick={() => setTab("clients")}
            className={`min-h-[44px] px-4 rounded-lg text-xs font-bold flex items-center gap-1.5 border ${
              tab === "clients"
                ? "bg-[#F59E0B] text-[#0F1115] border-[#F59E0B]"
                : "bg-[var(--card)] border-[var(--border)]"
            }`}
          >
            <Users className="w-4 h-4" /> Clientes ({clients.length})
          </button>
          <button
            onClick={() => setTab("vehicles")}
            className={`min-h-[44px] px-4 rounded-lg text-xs font-bold flex items-center gap-1.5 border ${
              tab === "vehicles"
                ? "bg-[#F59E0B] text-[#0F1115] border-[#F59E0B]"
                : "bg-[var(--card)] border-[var(--border)]"
            }`}
          >
            <Car className="w-4 h-4" /> Veículos ({vehicles.length})
          </button>
        </div>

        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Consultar..."
            className="w-full min-h-[44px] pl-9 pr-3 rounded-lg bg-[var(--card)] border border-[var(--border)] text-xs"
          />
        </div>
      </div>

      {tab === "clients" && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveClient}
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
            <div className="flex gap-1.5">
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />{" "}
                {editingClientId ? "Salvar" : "Incluir"}
              </button>
              {editingClientId && (
                <button
                  type="button"
                  onClick={resetClientForm}
                  className="min-h-[44px] px-3 rounded-lg border border-[var(--border)]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>

          <div className="rounded-xl bg-[var(--card)] border border-[var(--border)] divide-y divide-[var(--border)]">
            {filteredClients.map((c) => (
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
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setEditingClientId(c.id);
                      setCName(c.name);
                      setCCpf(c.cpfCnpj);
                      setCPhone(c.phone);
                    }}
                    className="p-2 text-blue-500"
                    title="Editar Cliente"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={async () => {
                      if (!window.confirm(`Excluir ${c.name}?`)) return;
                      await db.customers.delete(c.id);
                      await loadAll();
                    }}
                    className="p-2 text-red-500"
                    title="Excluir Cliente"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "vehicles" && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveVehicle}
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
            <div className="flex gap-1.5">
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center gap-1"
              >
                <Plus className="w-4 h-4" />{" "}
                {editingVehicleId ? "Salvar" : "Incluir"}
              </button>
              {editingVehicleId && (
                <button
                  type="button"
                  onClick={resetVehicleForm}
                  className="min-h-[44px] px-3 rounded-lg border border-[var(--border)]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>

          <div className="rounded-xl bg-[var(--card)] border border-[var(--border)] divide-y divide-[var(--border)]">
            {filteredVehicles.map((v) => {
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
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingVehicleId(v.id);
                        setVClientId(v.customerId);
                        setVPlate(v.plate);
                        setVBrand(v.brand);
                        setVModel(v.model);
                        setVYear(v.year);
                        setVEngine(v.engineCode);
                      }}
                      className="p-2 text-blue-500"
                      title="Editar Veículo"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      onClick={async () => {
                        if (!window.confirm(`Excluir ${v.plate}?`)) return;
                        await db.vehicles.delete(v.id);
                        await loadAll();
                      }}
                      className="p-2 text-red-500"
                      title="Excluir Veículo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
