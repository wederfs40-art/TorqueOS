import { db } from "./dexie";
import type {
  SaasPlan,
  Tenant,
  TenantUser,
  Customer,
  Vehicle,
  WorkOrder,
  TechnicalVehicleSpec,
  CatalogPart,
  InventoryItem,
} from "@/types/torqueos";

export const SEED_SAAS_PLANS: SaasPlan[] = [
  {
    id: "plan-patio",
    tier: "patio",
    name: "TorqueOS Pátio",
    description:
      "Gestão essencial de pátio Kanban, O.S. inteligente e checklist visual de entrada.",
    monthlyPriceBrl: 149.0,
    yearlyPriceBrl: 1490.0,
    maxUsers: 4,
    features: {
      kanbanOs: true,
      visualChecklist: true,
      partsCatalog: false,
      nfeXmlImport: false,
      technicalEncyclopedia: false,
      geminiAiCopilot: false,
      obd2Scanner: false,
      udsServiceFunctions: false,
      crmPreventive: false,
      whiteLabel: false,
    },
    isActive: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
  {
    id: "plan-pro",
    tier: "pro",
    name: "TorqueOS Pro + Catálogo",
    description:
      "Pátio completo + Catálogo de Peças OEM/Equivalentes, Importação XML NF-e e CRM Preventivo.",
    monthlyPriceBrl: 299.0,
    yearlyPriceBrl: 2990.0,
    maxUsers: 10,
    features: {
      kanbanOs: true,
      visualChecklist: true,
      partsCatalog: true,
      nfeXmlImport: true,
      technicalEncyclopedia: false,
      geminiAiCopilot: false,
      obd2Scanner: false,
      udsServiceFunctions: false,
      crmPreventive: true,
      whiteLabel: true,
    },
    isActive: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
  {
    id: "plan-master",
    tier: "master",
    name: "TorqueOS Master + Enciclopédia, IA & OBD2",
    description:
      "Ecossistema definitivo: Enciclopédia Técnica, Copiloto Gemini AI, Scanner OBD2 + UDS e White-Label.",
    monthlyPriceBrl: 499.0,
    yearlyPriceBrl: 4990.0,
    maxUsers: 30,
    features: {
      kanbanOs: true,
      visualChecklist: true,
      partsCatalog: true,
      nfeXmlImport: true,
      technicalEncyclopedia: true,
      geminiAiCopilot: true,
      obd2Scanner: true,
      udsServiceFunctions: true,
      crmPreventive: true,
      whiteLabel: true,
    },
    isActive: true,
    createdAt: "2026-01-01T00:00:00Z",
  },
];

export const DEMO_TENANT_ID = "11111111-1111-4111-8111-111111111111";

export const SEED_DEMO_TENANT: Tenant = {
  id: DEMO_TENANT_ID,
  name: "Oficina Torque & Precisão Ltda",
  cnpj: "42.851.390/0001-74",
  phone: "(11) 98765-4321",
  email: "contato@torqueprecisao.com.br",
  address: "Av. dos Mecânicos, 1450 — São Paulo, SP",
  primaryColor: "#F59E0B",
  planId: "plan-master",
  subscriptionStatus: "trialing",
  trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export const SEED_DEMO_USERS: TenantUser[] = [
  {
    id: "user-owner-1",
    tenantId: DEMO_TENANT_ID,
    name: "Carlos Eduardo (Dono)",
    email: "carlos@torqueprecisao.com.br",
    role: "owner",
    commissionRate: 0,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: "user-mech-1",
    tenantId: DEMO_TENANT_ID,
    name: "Rafael Silva (Mecânico Chefe)",
    email: "rafael@torqueprecisao.com.br",
    role: "mechanic",
    commissionRate: 30,
    isActive: true,
    createdAt: new Date().toISOString(),
  },
];

export const SEED_TECHNICAL_SPECS: TechnicalVehicleSpec[] = [
  {
    id: "spec-vw-gol-ea211",
    brand: "Volkswagen",
    model: "Gol 1.6 16V MSI",
    years: "2019–2023",
    engineCode: "EA211 1.6 (CWSA)",
    displacement: "1.598 cm³ (4 cilindros, 16V)",
    firingOrder: "1 - 3 - 4 - 2",
    torques: [
      {
        component: "Cabeçote (Parafusos novos obrigatórios)",
        stage1: "30 Nm",
        stage2: "+ 90°",
        stage3: "+ 90°",
        sequenceNote: "Espiral do centro para as extremidades (10 parafusos)",
      },
      {
        component: "Capa de Biela",
        stage1: "30 Nm",
        stage2: "+ 90°",
      },
      {
        component: "Mancal Principal (Virabrequim)",
        stage1: "65 Nm",
        stage2: "+ 90°",
      },
      {
        component: "Polia do Virabrequim",
        stage1: "150 Nm",
        stage2: "+ 180°",
      },
      {
        component: "Velas de Ignição",
        stage1: "22 Nm",
      },
      {
        component: "Porcas/Parafusos de Roda",
        stage1: "120 Nm",
      },
    ],
    timingSystem: {
      type: "belt",
      intervalKm: 120000,
      marksSummary:
        "Uso obrigatório da ferramenta de fasagem Raven 111013 (trava dos comandos traseiros + pino PMS no bloco).",
      steps: [
        "Posicionar o cilindro 1 em PMS utilizando relógio comparador ou pino trava no bloco.",
        "Remover tampões traseiros dos eixos comando e inserir a régua de fasagem.",
        "Instalar a correia dentada mantendo o tensionador alinhado na janela de referência.",
        "Dar 2 voltas completas no virabrequim no sentido horário e conferir novamente o alinhamento.",
      ],
    },
    fluids: [
      {
        system: "Óleo do Motor",
        specification: "SAE 5W-40 Sintético (Norma VW 502 00 / 508 88)",
        capacity: "4,0 Litros (com filtro)",
        intervalKm: 10000,
      },
      {
        system: "Transmissão Manual (MQ200)",
        specification: "SAE 75W-90 GL-4 (VW G 052 512)",
        capacity: "2,0 Litros",
        intervalKm: 60000,
      },
      {
        system: "Arrefecimento",
        specification: "Aditivo Orgânico G13 / G12evo (50% + água desmineralizada)",
        capacity: "5,5 Litros",
        intervalKm: 60000,
      },
      {
        system: "Gás Ar-Condicionado",
        specification: "R134a",
        capacity: "450 g",
        intervalKm: 20000,
      },
    ],
    electricalNotes: [
      "Bateria recomendada: 60Ah (EFB se equipado com Start-Stop).",
      "Sensor MAP integrado ao coletor de admissão; verificar vedação O-ring em casos de P0171.",
    ],
    updatedAt: "2026-01-15T00:00:00Z",
  },
  {
    id: "spec-chevrolet-onix-turbo",
    brand: "Chevrolet",
    model: "Onix 1.0 Turbo",
    years: "2020–2025",
    engineCode: "CSS Prime 1.0T (LIJ)",
    displacement: "999 cm³ (3 cilindros, 12V Turbo)",
    firingOrder: "1 - 2 - 3",
    torques: [
      {
        component: "Cabeçote",
        stage1: "40 Nm",
        stage2: "+ 90°",
        stage3: "+ 90°",
        sequenceNote: "Sequência em cruz do centro para as pontas (8 parafusos)",
      },
      {
        component: "Capa de Biela",
        stage1: "25 Nm",
        stage2: "+ 60°",
      },
      {
        component: "Mancal Principal",
        stage1: "50 Nm",
        stage2: "+ 60°",
      },
      {
        component: "Velas de Ignição (Iridium)",
        stage1: "18 Nm",
      },
      {
        component: "Porcas de Roda",
        stage1: "140 Nm",
      },
    ],
    timingSystem: {
      type: "belt",
      intervalKm: 240000,
      marksSummary:
        "Correia dentada banhada a óleo. ATENÇÃO: usar exclusivamente óleo Dexos1 Gen3 para evitar degradação prematura da borracha.",
      steps: [
        "Travar os dois comandos de válvulas na parte traseira com ferramenta específica CSS Prime.",
        "Travar o volante do motor na carcaça do câmbio.",
        "Inspecionar visualmente a correia quanto a fiapos ou trincas a cada troca de óleo.",
      ],
    },
    fluids: [
      {
        system: "Óleo do Motor",
        specification: "SAE 5W-30 ou 0W-20 100% Sintético Dexos1 Gen3",
        capacity: "3,8 Litros (com filtro)",
        intervalKm: 10000,
      },
      {
        system: "Transmissão Automática (GF6)",
        specification: "ATF Dexron VI",
        capacity: "8,0 Litros (troca total)",
        intervalKm: 60000,
      },
      {
        system: "Arrefecimento",
        specification: "Dex-Cool OAT Laranja (50/50)",
        capacity: "5,2 Litros",
        intervalKm: 60000,
      },
      {
        system: "Gás Ar-Condicionado",
        specification: "R134a",
        capacity: "420 g",
        intervalKm: 20000,
      },
    ],
    electricalNotes: [
      "Atuador da wastegate eletrônico: requer aprendizado de posição após substituição.",
      "Pressão de linha de alta (injeção direta/indireta conforme ano): monitorar PID 01 23.",
    ],
    updatedAt: "2026-01-15T00:00:00Z",
  },
  {
    id: "spec-fiat-strada-firefly",
    brand: "Fiat",
    model: "Strada 1.3 Firefly",
    years: "2020–2025",
    engineCode: "Firefly 1.3 8V",
    displacement: "1.332 cm³ (4 cilindros, 8V)",
    firingOrder: "1 - 3 - 4 - 2",
    torques: [
      {
        component: "Cabeçote",
        stage1: "30 Nm",
        stage2: "+ 90°",
        stage3: "+ 90°",
        sequenceNote: "Espiral do centro para fora",
      },
      {
        component: "Capa de Biela",
        stage1: "20 Nm",
        stage2: "+ 45°",
      },
      {
        component: "Mancal Principal",
        stage1: "45 Nm",
        stage2: "+ 90°",
      },
      {
        component: "Velas de Ignição",
        stage1: "20 Nm",
      },
      {
        component: "Parafusos de Roda",
        stage1: "110 Nm",
      },
    ],
    timingSystem: {
      type: "chain",
      intervalKm: 999999,
      marksSummary:
        "Corrente de comando livre de manutenção periódica; alinhar elos cobreados com as marcas das polias.",
      steps: [
        "Posicionar cilindro 1 em PMS.",
        "Alinhar os elos marcados da corrente com o ponto da engrenagem do virabrequim e do variador de fase.",
        "Liberar o pino do tensionador hidráulico somente após conferir todas as marcas.",
      ],
    },
    fluids: [
      {
        system: "Óleo do Motor",
        specification: "SAE 0W-20 API SP / ILSAC GF-6A (Selenia K Pure Energy)",
        capacity: "3,2 Litros (com filtro)",
        intervalKm: 10000,
      },
      {
        system: "Transmissão Manual / CVT",
        specification: "SAE 75W API GL-4 (Manual) / NS-3 (CVT)",
        capacity: "2,1 Litros (Manual)",
        intervalKm: 60000,
      },
      {
        system: "Arrefecimento",
        specification: "Paraflu UP Orgânico (50/50)",
        capacity: "4,8 Litros",
        intervalKm: 60000,
      },
      {
        system: "Gás Ar-Condicionado",
        specification: "R134a",
        capacity: "430 g",
        intervalKm: 20000,
      },
    ],
    electricalNotes: [
      "Sistema de variador de fase (VVT): óleo fora da especificação 0W-20 gera código P0011/P0014.",
    ],
    updatedAt: "2026-01-15T00:00:00Z",
  },
];

export const SEED_CATALOG_PARTS: CatalogPart[] = [
  // VW Gol 1.6 EA211
  {
    id: "part-gol-1",
    engineCode: "EA211 1.6 (CWSA)",
    category: "Motor / Sincronismo",
    name: "Kit Correia Dentada + Tensor",
    oemCode: "04E198119A",
    equivalents: [
      { brand: "Contitech", code: "CT1167K1" },
      { brand: "Gates", code: "K015680XS" },
    ],
    referencePriceBrl: 420.0,
  },
  {
    id: "part-gol-2",
    engineCode: "EA211 1.6 (CWSA)",
    category: "Ignição",
    name: "Jogo de Velas de Ignição (4 un)",
    oemCode: "04E905612C",
    equivalents: [
      { brand: "NGK", code: "PZKER7B8EGS" },
      { brand: "Bosch", code: "0241145515" },
    ],
    referencePriceBrl: 260.0,
  },
  {
    id: "part-gol-3",
    engineCode: "EA211 1.6 (CWSA)",
    category: "Suspensão",
    name: "Amortecedor Dianteiro",
    oemCode: "5U0413031L",
    equivalents: [
      { brand: "Cofap", code: "GP32944" },
      { brand: "Nakata", code: "HG33025" },
    ],
    referencePriceBrl: 340.0,
  },
  // Chevrolet Onix 1.0 Turbo
  {
    id: "part-onix-1",
    engineCode: "CSS Prime 1.0T (LIJ)",
    category: "Lubrificação / Filtros",
    name: "Filtro de Óleo Blindado",
    oemCode: "55594651",
    equivalents: [
      { brand: "Tecfil", code: "PSL560" },
      { brand: "Mann", code: "W7053" },
    ],
    referencePriceBrl: 58.0,
  },
  {
    id: "part-onix-2",
    engineCode: "CSS Prime 1.0T (LIJ)",
    category: "Ignição",
    name: "Jogo de Velas Iridium (3 un)",
    oemCode: "55505995",
    equivalents: [
      { brand: "NGK", code: "ILNAR8B7G" },
      { brand: "Bosch", code: "0242140559" },
    ],
    referencePriceBrl: 310.0,
  },
  // Fiat Strada 1.3 Firefly
  {
    id: "part-strada-1",
    engineCode: "Firefly 1.3 8V",
    category: "Motor / Vedação",
    name: "Retentor Dianteiro do Virabrequim",
    oemCode: "55267993",
    equivalents: [
      { brand: "Sabó", code: "05914BRAGF" },
      { brand: "Elring", code: "476.920" },
    ],
    referencePriceBrl: 75.0,
  },
  {
    id: "part-strada-2",
    engineCode: "Firefly 1.3 8V",
    category: "Freios",
    name: "Jogo de Pastilhas de Freio Dianteira",
    oemCode: "7092421",
    equivalents: [
      { brand: "Cobreq", code: "N-1474" },
      { brand: "Bosch", code: "0986BB0935" },
    ],
    referencePriceBrl: 185.0,
  },
];

export const SEED_DEMO_CUSTOMERS: Customer[] = [
  {
    id: "cust-1",
    tenantId: DEMO_TENANT_ID,
    name: "João Pedro Almeida",
    cpfCnpj: "321.654.987-00",
    phone: "(11) 99123-4567",
    whatsapp: "5511991234567",
    email: "joao.almeida@email.com",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export const SEED_DEMO_VEHICLES: Vehicle[] = [
  {
    id: "veh-1",
    tenantId: DEMO_TENANT_ID,
    customerId: "cust-1",
    plate: "BRA2E19",
    brand: "Volkswagen",
    model: "Gol 1.6 16V MSI",
    year: 2021,
    engineCode: "EA211 1.6 (CWSA)",
    fuelType: "flex",
    bodyType: "hatch",
    currentKm: 58400,
    avgMonthlyKm: 1200,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export const SEED_DEMO_WORK_ORDERS: WorkOrder[] = [
  {
    id: "os-demo-1001",
    tenantId: DEMO_TENANT_ID,
    osNumber: 1001,
    customerId: "cust-1",
    vehicleId: "veh-1",
    status: "in_progress",
    publicApprovalToken: "demo-token-1001",
    complaint: "Luz da injeção acesa e falha em marcha lenta (P0300).",
    parts: [
      {
        id: "wop-1",
        partId: "part-gol-2",
        oemCode: "04E905612C",
        name: "Jogo de Velas de Ignição NGK",
        quantity: 1,
        costPrice: 180,
        marginPercent: 45,
        unitPrice: 261,
        totalPrice: 261,
        approved: true,
      },
    ],
    services: [
      {
        id: "wos-1",
        description: "Diagnóstico Eletrônico OBD2 + Substituição de Velas",
        mechanicId: "user-mech-1",
        estimatedMinutes: 60,
        trackedSeconds: 1240,
        isTimerRunning: false,
        hourlyRate: 180,
        totalPrice: 180,
        approved: true,
      },
    ],
    totalParts: 261,
    totalServices: 180,
    grandTotal: 441,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export const SEED_DEMO_INVENTORY: InventoryItem[] = [
  {
    id: "inv-1",
    tenantId: DEMO_TENANT_ID,
    oemCode: "04E905612C",
    ean: "7891234560011",
    name: "Jogo de Velas de Ignição NGK PZKER7B8EGS",
    brand: "NGK",
    quantity: 6,
    minQuantity: 2,
    averageCost: 180.0,
    salePrice: 261.0,
    updatedAt: new Date().toISOString(),
  },
  {
    id: "inv-2",
    tenantId: DEMO_TENANT_ID,
    oemCode: "55594651",
    ean: "7891234560028",
    name: "Filtro de Óleo Onix Turbo PSL560",
    brand: "Tecfil",
    quantity: 12,
    minQuantity: 4,
    averageCost: 34.0,
    salePrice: 58.0,
    updatedAt: new Date().toISOString(),
  },
];

export async function seedDatabaseIfEmpty(): Promise<void> {
  const planCount = await db.saasPlans.count();
  if (planCount > 0) return;

  await db.transaction(
    "rw",
    [
      db.saasPlans,
      db.tenants,
      db.tenantUsers,
      db.technicalSpecs,
      db.catalogParts,
      db.customers,
      db.vehicles,
      db.workOrders,
      db.inventory,
    ],
    async () => {
      await db.saasPlans.bulkPut(SEED_SAAS_PLANS);
      await db.tenants.put(SEED_DEMO_TENANT);
      await db.tenantUsers.bulkPut(SEED_DEMO_USERS);
      await db.technicalSpecs.bulkPut(SEED_TECHNICAL_SPECS);
      await db.catalogParts.bulkPut(SEED_CATALOG_PARTS);
      await db.customers.bulkPut(SEED_DEMO_CUSTOMERS);
      await db.vehicles.bulkPut(SEED_DEMO_VEHICLES);
      await db.workOrders.bulkPut(SEED_DEMO_WORK_ORDERS);
      await db.inventory.bulkPut(SEED_DEMO_INVENTORY);
    }
  );
}
