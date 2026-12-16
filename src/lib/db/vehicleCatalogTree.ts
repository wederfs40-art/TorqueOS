import type { VehicleCatalogNode, ServiceKit } from "@/types/torqueos";
import { DEMO_TENANT_ID } from "./seeds";

export const SEED_VEHICLE_CATALOG_TREE: VehicleCatalogNode[] = [
  // Chevrolet
  { id: "vcn-gm-1", brand: "Chevrolet", model: "Onix", yearStart: 2020, yearEnd: 2025, engine: "1.0 Turbo (CSS Prime)", fuel: "Flex" },
  { id: "vcn-gm-2", brand: "Chevrolet", model: "Tracker", yearStart: 2020, yearEnd: 2025, engine: "1.2 Turbo", fuel: "Flex" },
  { id: "vcn-gm-3", brand: "Chevrolet", model: "Captiva Sport", yearStart: 2008, yearEnd: 2017, engine: "3.6 V6 AWD (Alloytec)", fuel: "Gasolina" },
  { id: "vcn-gm-4", brand: "Chevrolet", model: "S10", yearStart: 2014, yearEnd: 2025, engine: "2.8 CTDI Turbo Diesel", fuel: "Diesel" },
  // Volkswagen
  { id: "vcn-vw-1", brand: "Volkswagen", model: "Gol", yearStart: 2016, yearEnd: 2023, engine: "1.6 16V MSI (EA211)", fuel: "Flex" },
  { id: "vcn-vw-2", brand: "Volkswagen", model: "Polo", yearStart: 2018, yearEnd: 2025, engine: "1.0 200 TSI", fuel: "Flex" },
  { id: "vcn-vw-3", brand: "Volkswagen", model: "T-Cross", yearStart: 2019, yearEnd: 2025, engine: "1.0 / 1.4 TSI", fuel: "Flex" },
  // Fiat
  { id: "vcn-fiat-1", brand: "Fiat", model: "Strada", yearStart: 2020, yearEnd: 2025, engine: "1.3 8V Firefly", fuel: "Flex" },
  { id: "vcn-fiat-2", brand: "Fiat", model: "Argo / Cronos", yearStart: 2018, yearEnd: 2025, engine: "1.0 / 1.3 Firefly", fuel: "Flex" },
  { id: "vcn-fiat-3", brand: "Fiat", model: "Toro", yearStart: 2016, yearEnd: 2025, engine: "2.0 Multijet Diesel", fuel: "Diesel" },
  // Ford
  { id: "vcn-ford-1", brand: "Ford", model: "Ranger", yearStart: 2013, yearEnd: 2023, engine: "3.2 TDCi 5Cil", fuel: "Diesel" },
  { id: "vcn-ford-2", brand: "Ford", model: "Ka", yearStart: 2015, yearEnd: 2021, engine: "1.0 3Cil Ti-VCT", fuel: "Flex" },
  // Renault
  { id: "vcn-ren-1", brand: "Renault", model: "Logan", yearStart: 2014, yearEnd: 2024, engine: "1.6 16V (K4M / H4M)", fuel: "Flex" },
  { id: "vcn-ren-2", brand: "Renault", model: "Sandero / Duster", yearStart: 2017, yearEnd: 2025, engine: "1.6 SCe", fuel: "Flex" },
  { id: "vcn-ren-3", brand: "Renault", model: "Kwid", yearStart: 2018, yearEnd: 2025, engine: "1.0 12V SCe", fuel: "Flex" },
  // Hyundai
  { id: "vcn-hyu-1", brand: "Hyundai", model: "HB20", yearStart: 2013, yearEnd: 2025, engine: "1.0 Kappa / 1.6 Gamma", fuel: "Flex" },
  { id: "vcn-hyu-2", brand: "Hyundai", model: "Creta", yearStart: 2017, yearEnd: 2025, engine: "1.6 / 2.0", fuel: "Flex" },
  // Toyota
  { id: "vcn-toy-1", brand: "Toyota", model: "Corolla", yearStart: 2020, yearEnd: 2025, engine: "2.0 16V Dynamic Force", fuel: "Flex" },
  { id: "vcn-toy-2", brand: "Toyota", model: "Hilux", yearStart: 2016, yearEnd: 2025, engine: "2.8 D-4D Turbo Diesel", fuel: "Diesel" },
  // Honda
  { id: "vcn-hon-1", brand: "Honda", model: "Civic", yearStart: 2017, yearEnd: 2023, engine: "2.0 i-VTEC / 1.5 Turbo", fuel: "Flex" },
  { id: "vcn-hon-2", brand: "Honda", model: "HR-V", yearStart: 2016, yearEnd: 2025, engine: "1.8 i-VTEC / 1.5 DI", fuel: "Flex" },
  // Jeep
  { id: "vcn-jeep-1", brand: "Jeep", model: "Compass", yearStart: 2022, yearEnd: 2025, engine: "1.3 Turbo T270", fuel: "Flex" },
  { id: "vcn-jeep-2", brand: "Jeep", model: "Renegade", yearStart: 2016, yearEnd: 2025, engine: "1.8 E.torQ / 1.3 T270", fuel: "Flex" },
  // Outras Montadoras Brasileiras
  { id: "vcn-nis-1", brand: "Nissan", model: "Kicks", yearStart: 2017, yearEnd: 2025, engine: "1.6 16V HR16DE", fuel: "Flex" },
  { id: "vcn-peu-1", brand: "Peugeot", model: "208", yearStart: 2021, yearEnd: 2025, engine: "1.6 EC5 / 1.0 Firefly", fuel: "Flex" },
  { id: "vcn-cit-1", brand: "Citroën", model: "C3", yearStart: 2023, yearEnd: 2025, engine: "1.0 Firefly / 1.6 EC5", fuel: "Flex" },
  { id: "vcn-mit-1", brand: "Mitsubishi", model: "L200 Triton", yearStart: 2017, yearEnd: 2025, engine: "2.4 MIVEC Diesel", fuel: "Diesel" },
  { id: "vcn-kia-1", brand: "Kia", model: "Sportage", yearStart: 2017, yearEnd: 2025, engine: "2.0 Nu / 1.6 T-GDI", fuel: "Flex" },
  { id: "vcn-chery-1", brand: "Caoa Chery", model: "Tiggo 5X / 7", yearStart: 2019, yearEnd: 2025, engine: "1.5 Turbo / 1.6 T-GDI", fuel: "Flex" },
  { id: "vcn-byd-1", brand: "BYD", model: "Song Plus / Dolphin", yearStart: 2023, yearEnd: 2025, engine: "1.5 DM-i Híbrido / Elétrico", fuel: "Híbrido" },
  { id: "vcn-gwm-1", brand: "GWM", model: "Haval H6", yearStart: 2023, yearEnd: 2025, engine: "1.5 Turbo HEV / PHEV", fuel: "Híbrido" },
  { id: "vcn-bmw-1", brand: "BMW", model: "320i", yearStart: 2019, yearEnd: 2025, engine: "2.0 TwinPower Turbo (B48)", fuel: "Flex" },
  { id: "vcn-mb-1", brand: "Mercedes-Benz", model: "C180 / C200", yearStart: 2015, yearEnd: 2025, engine: "1.6 / 1.5 Turbo EQ Boost", fuel: "Gasolina" },
  { id: "vcn-audi-1", brand: "Audi", model: "A3 / Q3", yearStart: 2016, yearEnd: 2025, engine: "1.4 / 2.0 TFSI", fuel: "Flex" },
];

export const SEED_SERVICE_KITS: ServiceKit[] = [
  {
    id: "kit-oleo-filtros",
    tenantId: DEMO_TENANT_ID,
    name: "Kit Troca de Óleo + Filtros + Mão de Obra",
    description: "Óleo 5W-30/5W-40 sintético (4L), filtro de óleo, filtro de ar e troca.",
    parts: [
      {
        oemCode: "OLEO-5W30-4L",
        name: "Óleo Sintético 5W-30 (4 Litros)",
        quantity: 1,
        costPrice: 140,
        marginPercent: 50,
        unitPrice: 210,
      },
      {
        oemCode: "FILTRO-OLEO",
        name: "Filtro de Óleo",
        quantity: 1,
        costPrice: 28,
        marginPercent: 60,
        unitPrice: 44.8,
      },
    ],
    services: [
      {
        description: "Substituição de Óleo e Filtros + Inspeção 15 itens",
        estimatedMinutes: 40,
        hourlyRate: 120,
        totalPrice: 120,
      },
    ],
    createdAt: "2026-01-01T00:00:00Z",
  },
  {
    id: "kit-freios-dianteiro",
    tenantId: DEMO_TENANT_ID,
    name: "Kit Revisão Freios Dianteiros",
    description: "Jogo de pastilhas dianteiras + limpeza e lubrificação de pinos.",
    parts: [
      {
        oemCode: "PAST-DIANT",
        name: "Jogo de Pastilhas de Freio Dianteira",
        quantity: 1,
        costPrice: 110,
        marginPercent: 55,
        unitPrice: 170.5,
      },
    ],
    services: [
      {
        description: "Troca de Pastilhas + Limpeza de Pinças e Sangria",
        estimatedMinutes: 60,
        hourlyRate: 160,
        totalPrice: 160,
      },
    ],
    createdAt: "2026-01-01T00:00:00Z",
  },
];
