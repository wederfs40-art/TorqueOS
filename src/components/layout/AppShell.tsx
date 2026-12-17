"use client";

import React, { useState } from "react";
import {
  Wrench,
  Kanban,
  ClipboardCheck,
  BookOpen,
  Cpu,
  Package,
  DollarSign,
  Crown,
  Wifi,
  WifiOff,
  Sun,
  Moon,
  Menu,
  X,
  RefreshCw,
} from "lucide-react";
import { useTorqueOS } from "@/components/providers/TorqueOSProvider";
import { cn } from "@/lib/utils";

export type ActiveModule =
  | "visao_geral"
  | "patio"
  | "os_editor"
  | "clients_vehicles"
  | "schedule_finance"
  | "encyclopedia"
  | "obd2"
  | "catalog"
  | "retaguarda"
  | "saas_admin";

interface AppShellProps {
  activeModule: ActiveModule;
  onSelectModule: (mod: ActiveModule) => void;
  children: React.ReactNode;
}

export function AppShell({
  activeModule,
  onSelectModule,
  children,
}: AppShellProps) {
  const {
    theme,
    toggleTheme,
    isOnline,
    pendingSyncCount,
    activeTenant,
    activePlan,
    features,
  } = useTorqueOS();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: {
    id: ActiveModule;
    label: string;
    icon: React.ElementType;
    locked?: boolean;
  }[] = [
    { id: "visao_geral", label: "Dashboard", icon: Wrench },
    { id: "patio", label: "Ordens de Serviço", icon: Kanban },
    { id: "clients_vehicles", label: "Clientes e Veículos", icon: ClipboardCheck },
    { id: "schedule_finance", label: "Agenda e Financeiro", icon: DollarSign },
    {
      id: "encyclopedia",
      label: "Enciclopédia Técnica",
      icon: BookOpen,
      locked: !features.technicalEncyclopedia,
    },
    {
      id: "obd2",
      label: "Scanner OBD2 / UDS",
      icon: Cpu,
      locked: !features.obd2Scanner,
    },
    {
      id: "catalog",
      label: "Catálogo de Peças",
      icon: Package,
      locked: !features.partsCatalog,
    },
    {
      id: "retaguarda",
      label: "Retaguarda e Gestão",
      icon: DollarSign,
    },
    { id: "saas_admin", label: "Planos e Administração", icon: Crown },
  ];

  const handleNav = (id: ActiveModule) => {
    onSelectModule(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[var(--background)] text-[var(--foreground)]">
      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-[var(--card)] border-r border-[var(--border)] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--border)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#F59E0B] text-[#0F172A] flex items-center justify-center font-bold shadow">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-base block leading-none">
                TorqueOS
              </span>
              <span className="text-[11px] text-[var(--muted-foreground)]">
                Offline-First SaaS
              </span>
            </div>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1 rounded hover:bg-[var(--secondary)]"
            aria-label="Fechar menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  active
                    ? "bg-[#F59E0B] text-[#0F172A] font-semibold"
                    : "text-[var(--foreground)] hover:bg-[var(--secondary)]/60"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.locked && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/20">
                    PRO
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border)] text-xs space-y-1">
          <div className="font-semibold truncate">
            {activeTenant?.name ?? "Carregando oficina..."}
          </div>
          <div className="flex items-center justify-between text-[var(--muted-foreground)]">
            <span>{activePlan?.name ?? "Plano"}</span>
            <span className="px-1.5 py-0.5 rounded bg-[#10B981]/20 text-[#10B981] font-medium">
              {activeTenant?.subscriptionStatus === "trialing"
                ? "Teste 14d"
                : "Ativo"}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-4 lg:px-6 border-b border-[var(--border)] bg-[var(--card)]/70 backdrop-blur flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--secondary)]"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-semibold text-sm sm:text-base truncate">
              {navItems.find((n) => n.id === activeModule)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Offline / Sync Status */}
            <div
              className={cn(
                "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border",
                isOnline
                  ? "bg-[#10B981]/10 text-[#10B981] border-[#10B981]/30"
                  : "bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/30"
              )}
            >
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">
                {isOnline ? "Online" : "Offline (Pátio)"}
              </span>
              {pendingSyncCount > 0 && (
                <span className="ml-1 flex items-center gap-1 text-[#F59E0B]">
                  <RefreshCw className="w-3 h-3" />
                  {pendingSyncCount}
                </span>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--secondary)] transition-colors"
              title={
                theme === "dark"
                  ? "Alternar para Light Mode"
                  : "Alternar para Dark Mode"
              }
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-[#F59E0B]" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 overflow-y-auto pb-20 lg:pb-6">
          {children}
        </main>

        {/* Barra de Navegação Inferior (Mobile / Android) */}
        <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[var(--card)] border-t border-[var(--border)] grid grid-cols-5">
          {[
            { id: "visao_geral" as ActiveModule, label: "Visão Geral", icon: Wrench },
            { id: "patio" as ActiveModule, label: "O.S.", icon: Kanban },
            { id: "retaguarda" as ActiveModule, label: "Financeiro", icon: DollarSign },
            { id: "encyclopedia" as ActiveModule, label: "Enciclop.", icon: BookOpen },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium",
                  active ? "text-[#F59E0B]" : "text-[var(--muted-foreground)]"
                )}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            onClick={() => setMobileOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[var(--muted-foreground)]"
          >
            <Menu className="w-5 h-5" />
            <span>Mais</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
