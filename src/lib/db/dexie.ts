import Dexie, { type Table } from "dexie";
import type {
  SaasPlan,
  Tenant,
  TenantUser,
  Customer,
  Vehicle,
  WorkOrder,
  VehicleChecklist,
  Obd2TelemetryRecord,
  TechnicalVehicleSpec,
  CatalogPart,
  InventoryItem,
  FinancialTransaction,
  CrmReminder,
  SyncQueueItem,
  SyncOperation,
  ServiceKit,
  VehicleCatalogNode,
  FiscalDocument,
  MechanicCommission,
} from "@/types/torqueos";

export class TorqueOSDatabase extends Dexie {
  saasPlans!: Table<SaasPlan, string>;
  tenants!: Table<Tenant, string>;
  tenantUsers!: Table<TenantUser, string>;
  customers!: Table<Customer, string>;
  vehicles!: Table<Vehicle, string>;
  workOrders!: Table<WorkOrder, string>;
  checklists!: Table<VehicleChecklist, string>;
  obd2Telemetry!: Table<Obd2TelemetryRecord, string>;
  technicalSpecs!: Table<TechnicalVehicleSpec, string>;
  catalogParts!: Table<CatalogPart, string>;
  inventory!: Table<InventoryItem, string>;
  financialTransactions!: Table<FinancialTransaction, string>;
  crmReminders!: Table<CrmReminder, string>;
  syncQueue!: Table<SyncQueueItem, number>;
  serviceKits!: Table<ServiceKit, string>;
  vehicleCatalogTree!: Table<VehicleCatalogNode, string>;
  fiscalDocuments!: Table<FiscalDocument, string>;
  mechanicCommissions!: Table<MechanicCommission, string>;

  constructor() {
    super("TorqueOS_OfflineDB");

    this.version(1).stores({
      saasPlans: "id, tier, isActive",
      tenants: "id, cnpj, planId, subscriptionStatus",
      tenantUsers: "id, tenantId, email, role, isActive",
      customers: "id, tenantId, cpfCnpj, phone, name",
      vehicles: "id, tenantId, customerId, plate, engineCode",
      workOrders:
        "id, tenantId, osNumber, customerId, vehicleId, status, publicApprovalToken, createdAt",
      checklists: "id, tenantId, workOrderId",
      obd2Telemetry: "id, tenantId, workOrderId, vehicleId, capturedAt",
      technicalSpecs: "id, brand, model, engineCode",
      catalogParts: "id, engineCode, category, oemCode, name",
      inventory: "id, tenantId, oemCode, ean, name",
      financialTransactions:
        "id, tenantId, workOrderId, type, status, dueDate",
      crmReminders:
        "id, tenantId, customerId, vehicleId, status, predictedServiceDate",
      syncQueue: "++id, table, recordId, tenantId, status, createdAt",
    });

    this.version(2).stores({
      serviceKits: "id, tenantId, name",
      vehicleCatalogTree: "id, brand, model, engine",
      fiscalDocuments: "id, tenantId, workOrderId, docType, status",
      mechanicCommissions: "id, tenantId, workOrderId, mechanicId",
    });
  }
}

export const db = new TorqueOSDatabase();

export async function enqueueSync(
  table: string,
  recordId: string,
  tenantId: string,
  operation: SyncOperation,
  payload: unknown
): Promise<number> {
  return db.syncQueue.add({
    table,
    recordId,
    tenantId,
    operation,
    payload,
    status: "pending",
    retryCount: 0,
    createdAt: new Date().toISOString(),
  });
}

export async function getPendingSyncCount(tenantId?: string): Promise<number> {
  if (tenantId) {
    return db.syncQueue
      .where("tenantId")
      .equals(tenantId)
      .filter((item) => item.status === "pending" || item.status === "failed")
      .count();
  }
  return db.syncQueue
    .where("status")
    .anyOf(["pending", "failed"])
    .count();
}

export async function exportFullBackup(): Promise<string> {
  const data = {
    exportedAt: new Date().toISOString(),
    version: 1,
    saasPlans: await db.saasPlans.toArray(),
    tenants: await db.tenants.toArray(),
    tenantUsers: await db.tenantUsers.toArray(),
    customers: await db.customers.toArray(),
    vehicles: await db.vehicles.toArray(),
    workOrders: await db.workOrders.toArray(),
    checklists: await db.checklists.toArray(),
    obd2Telemetry: await db.obd2Telemetry.toArray(),
    technicalSpecs: await db.technicalSpecs.toArray(),
    catalogParts: await db.catalogParts.toArray(),
    inventory: await db.inventory.toArray(),
    financialTransactions: await db.financialTransactions.toArray(),
    crmReminders: await db.crmReminders.toArray(),
  };
  return JSON.stringify(data, null, 2);
}

export async function importFullBackup(jsonString: string): Promise<void> {
  const parsed = JSON.parse(jsonString);
  await db.transaction(
    "rw",
    [
      db.saasPlans,
      db.tenants,
      db.tenantUsers,
      db.customers,
      db.vehicles,
      db.workOrders,
      db.checklists,
      db.obd2Telemetry,
      db.technicalSpecs,
      db.catalogParts,
      db.inventory,
      db.financialTransactions,
      db.crmReminders,
    ],
    async () => {
      if (parsed.saasPlans?.length) await db.saasPlans.bulkPut(parsed.saasPlans);
      if (parsed.tenants?.length) await db.tenants.bulkPut(parsed.tenants);
      if (parsed.tenantUsers?.length) await db.tenantUsers.bulkPut(parsed.tenantUsers);
      if (parsed.customers?.length) await db.customers.bulkPut(parsed.customers);
      if (parsed.vehicles?.length) await db.vehicles.bulkPut(parsed.vehicles);
      if (parsed.workOrders?.length) await db.workOrders.bulkPut(parsed.workOrders);
      if (parsed.checklists?.length) await db.checklists.bulkPut(parsed.checklists);
      if (parsed.obd2Telemetry?.length) await db.obd2Telemetry.bulkPut(parsed.obd2Telemetry);
      if (parsed.technicalSpecs?.length) await db.technicalSpecs.bulkPut(parsed.technicalSpecs);
      if (parsed.catalogParts?.length) await db.catalogParts.bulkPut(parsed.catalogParts);
      if (parsed.inventory?.length) await db.inventory.bulkPut(parsed.inventory);
      if (parsed.financialTransactions?.length)
        await db.financialTransactions.bulkPut(parsed.financialTransactions);
      if (parsed.crmReminders?.length) await db.crmReminders.bulkPut(parsed.crmReminders);
    }
  );
}
