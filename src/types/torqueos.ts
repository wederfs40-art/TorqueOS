export type UserRole =
  | "super_admin"
  | "owner"
  | "advisor"
  | "mechanic"
  | "financial";

export type PlanTier = "patio" | "pro" | "master";

export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "canceled";

export interface FeatureFlags {
  kanbanOs: boolean;
  visualChecklist: boolean;
  partsCatalog: boolean;
  nfeXmlImport: boolean;
  technicalEncyclopedia: boolean;
  geminiAiCopilot: boolean;
  obd2Scanner: boolean;
  udsServiceFunctions: boolean;
  crmPreventive: boolean;
  whiteLabel: boolean;
}

export interface SaasPlan {
  id: string;
  tier: PlanTier;
  name: string;
  description: string;
  monthlyPriceBrl: number;
  yearlyPriceBrl: number;
  maxUsers: number;
  features: FeatureFlags;
  isActive: boolean;
  createdAt: string;
}

export interface Tenant {
  id: string;
  name: string;
  cnpj: string;
  phone: string;
  email: string;
  address: string;
  logoUrl?: string;
  primaryColor: string;
  planId: string;
  subscriptionStatus: SubscriptionStatus;
  trialEndsAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TenantUser {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: UserRole;
  commissionRate: number; // % sobre mão de obra
  isActive: boolean;
  createdAt: string;
}

export interface Customer {
  id: string;
  tenantId: string;
  name: string;
  cpfCnpj: string;
  phone: string;
  whatsapp: string;
  email?: string;
  address?: string;
  createdAt: string;
  updatedAt: string;
}

export type VehicleBodyType = "hatch" | "sedan" | "pickup" | "suv" | "moto";

export interface Vehicle {
  id: string;
  tenantId: string;
  customerId: string;
  plate: string;
  brand: string;
  model: string;
  year: number;
  engineCode: string; // ex: EA211 1.6, CSS Prime 1.0T, Firefly 1.3
  fuelType: "flex" | "gasoline" | "diesel" | "electric" | "hybrid";
  bodyType: VehicleBodyType;
  vin?: string;
  currentKm: number;
  avgMonthlyKm: number;
  createdAt: string;
  updatedAt: string;
}

export type WorkOrderStatus =
  | "checkin"
  | "awaiting_approval"
  | "awaiting_parts"
  | "in_progress"
  | "quality_check"
  | "ready_delivered";

export interface DamagePoint {
  id: string;
  x: number; // % 0-100 no SVG
  y: number; // % 0-100 no SVG
  type: "scratch" | "dent" | "crack" | "missing" | "paint";
  notes: string;
}

export interface VehicleChecklist {
  id: string;
  tenantId: string;
  workOrderId: string;
  fuelLevel: number; // 0-100%
  kmAtEntry: number;
  damagePoints: DamagePoint[];
  mediaUrls: string[];
  customerSignatureDataUrl?: string;
  observations?: string;
  createdAt: string;
}

export interface WorkOrderPart {
  id: string;
  partId?: string;
  oemCode: string;
  name: string;
  quantity: number;
  costPrice: number;
  marginPercent: number;
  unitPrice: number;
  totalPrice: number;
  approved: boolean;
}

export interface WorkOrderService {
  id: string;
  description: string;
  mechanicId?: string;
  estimatedMinutes: number;
  trackedSeconds: number;
  isTimerRunning: boolean;
  timerStartedAt?: string;
  hourlyRate: number;
  totalPrice: number;
  approved: boolean;
}

export interface Obd2Dtc {
  code: string;
  status: "stored" | "pending";
  descriptionPt: string;
}

export interface Obd2LiveSnapshot {
  rpm: number;
  coolantTempC: number;
  batteryVoltage: number;
  throttlePositionPct: number;
  mapKpa: number;
  ignitionAdvanceDeg: number;
  stftPct: number;
  ltftPct: number;
}

export interface Obd2TelemetryRecord {
  id: string;
  tenantId: string;
  workOrderId: string;
  vehicleId: string;
  adapterType: "electron_serial" | "web_serial" | "web_bluetooth" | "simulator";
  protocol: string;
  dtcs: Obd2Dtc[];
  snapshot: Obd2LiveSnapshot;
  aiDiagnosisSummary?: string;
  udsActionsExecuted?: string[];
  capturedAt: string;
}

export interface WorkOrder {
  id: string;
  tenantId: string;
  osNumber: number;
  customerId: string;
  vehicleId: string;
  status: WorkOrderStatus;
  publicApprovalToken: string;
  complaint: string;
  parts: WorkOrderPart[];
  services: WorkOrderService[];
  totalParts: number;
  totalServices: number;
  grandTotal: number;
  customerApprovedAt?: string;
  customerApprovalSignature?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TorqueSpecItem {
  component: string;
  stage1: string;
  stage2?: string;
  stage3?: string;
  sequenceNote?: string;
}

export interface FluidSpecItem {
  system: string;
  specification: string;
  capacity: string;
  intervalKm: number;
}

export interface TechnicalVehicleSpec {
  id: string;
  brand: string;
  model: string;
  years: string;
  engineCode: string;
  displacement: string;
  firingOrder: string;
  torques: TorqueSpecItem[];
  timingSystem: {
    type: "belt" | "chain";
    intervalKm: number;
    marksSummary: string;
    steps: string[];
  };
  fluids: FluidSpecItem[];
  electricalNotes: string[];
  updatedAt: string;
}

export interface CatalogPart {
  id: string;
  engineCode: string;
  category: string;
  name: string;
  oemCode: string;
  equivalents: { brand: string; code: string }[];
  referencePriceBrl: number;
}

export interface InventoryItem {
  id: string;
  tenantId: string;
  oemCode: string;
  ean?: string;
  name: string;
  brand: string;
  quantity: number;
  minQuantity: number;
  averageCost: number;
  salePrice: number;
  lastNfeKey?: string;
  updatedAt: string;
}

export interface FinancialTransaction {
  id: string;
  tenantId: string;
  workOrderId?: string;
  type: "income" | "expense" | "commission";
  category: string;
  description: string;
  amount: number;
  dueDate: string;
  paidAt?: string;
  status: "pending" | "paid" | "overdue";
  createdAt: string;
}

export interface CrmReminder {
  id: string;
  tenantId: string;
  customerId: string;
  vehicleId: string;
  reason: string;
  predictedServiceDate: string;
  status: "pending" | "contacted" | "scheduled" | "dismissed";
  createdAt: string;
}

export type SyncOperation = "create" | "update" | "delete";

export interface SyncQueueItem {
  id?: number;
  table: string;
  recordId: string;
  tenantId: string;
  operation: SyncOperation;
  payload: unknown;
  status: "pending" | "syncing" | "failed";
  retryCount: number;
  lastError?: string;
  createdAt: string;
}

export type ItemApprovalStatus = "approved" | "pending" | "recommended_next";

export interface ServiceKit {
  id: string;
  tenantId: string;
  name: string;
  description: string;
  parts: {
    oemCode: string;
    name: string;
    quantity: number;
    costPrice: number;
    marginPercent: number;
    unitPrice: number;
  }[];
  services: {
    description: string;
    estimatedMinutes: number;
    hourlyRate: number;
    totalPrice: number;
  }[];
  createdAt: string;
}

export interface VehicleCatalogNode {
  id: string;
  brand: string;
  model: string;
  yearStart: number;
  yearEnd: number;
  engine: string;
  fuel: string;
}

export interface FiscalDocument {
  id: string;
  tenantId: string;
  workOrderId: string;
  docType: "NFE_55" | "NFSE_MUNICIPAL";
  status: "queued" | "authorized" | "error";
  totalAmount: number;
  payload: unknown;
  createdAt: string;
}

export interface MechanicCommission {
  id: string;
  tenantId: string;
  workOrderId: string;
  mechanicId: string;
  serviceTotal: number;
  commissionRate: number;
  commissionAmount: number;
  createdAt: string;
}

