# TorqueOS — Ecossistema Offline-First de Gestão Automotiva, Enciclopédia Técnica & Scanner OBD2/UDS

O **TorqueOS** é uma plataforma SaaS B2B Multi-Tenant e Desktop (Windows/macOS) projetada para oficinas mecânicas operarem **100% offline no pátio**, com sincronização automática para a nuvem (**Supabase PostgreSQL**), diagnóstico eletrônico em tempo real (**OBD2 / ELM327 / UDS ISO 14229**) e copiloto técnico com **Inteligência Artificial (Google Gemini)**.

---

## 1. Stack Tecnológica & Arquitetura

| Camada | Tecnologia | Finalidade |
| :--- | :--- | :--- |
| **Frontend & Web App** | Next.js (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons | Interface industrial de alto contraste (Dark Mode padrão + Light Mode), responsiva para balcão, notebook e tablet Android. |
| **Desktop (Windows / Mac)** | Electron (`electron/main.js`, `electron/preload.js`) | Acesso nativo a portas seriais **COM/USB/Bluetooth** (`serialport`), importação de **XML NF-e**, backup local JSON e impressão direta. |
| **Offline-First & Sync** | **Dexie.js** (IndexedDB) + `syncQueue` | Operação instantânea sem internet no pátio; todas as mutações são enfileiradas para sincronização com o Supabase. |
| **Nuvem & Multi-Tenant** | **Supabase** (PostgreSQL + RLS) | Isolamento rigoroso por `tenant_id` (Row-Level Security) e controle de acesso RBAC (`super_admin`, `owner`, `advisor`, `mechanic`, `financial`). |
| **Inteligência Artificial** | **Google Gemini API** (`@google/genai`, `gemini-2.5-flash`) | Copiloto Técnico contextualizado com o veículo da O.S., DTCs e Live Data do Scanner OBD2. |
| **Mobile / Tablet Android** | PWA (`public/manifest.json`) + Web Serial API | Instalação direta na tela inicial do Android sem necessidade de loja de aplicativos. |

---

## 2. Estrutura do Projeto

```text
TorqueOS/
├── electron/
│   ├── main.js                 # Processo principal Electron (IPC SerialPort, XML NF-e, Backup, Print)
│   └── preload.js                # Ponte segura window.torqueElectron
├── public/
│   └── manifest.json             # Manifesto PWA para instalação no Android
├── supabase/
│   └── schema.sql                # Schema PostgreSQL Multi-Tenant com RLS
├── src/
│   ├── app/
│   │   ├── api/ai/diagnose/route.ts   # Endpoint Google Gemini (@google/genai)
│   │   ├── orcamento/[token]/page.tsx # Rota pública de aprovação do cliente
│   │   ├── globals.css                # Design System TorqueOS (Dark/Light)
│   │   ├── layout.tsx                 # RootLayout com TorqueOSProvider
│   │   └── page.tsx                   # Orquestrador principal dos módulos
│   ├── components/
│   │   ├── layout/AppShell.tsx        # Sidebar responsiva, Topbar, Status Offline/Sync
│   │   ├── providers/TorqueOSProvider.tsx # Contexto global, seeds e Feature Flags
│   │   └── modules/
│   │       ├── SaasAdminModule.tsx        # Módulo 0: Planos, Feature Flags & Super Admin
│   │       ├── ChecklistModule.tsx        # Módulo A: Checklist SVG & Assinatura Digital
│   │       ├── KanbanModule.tsx           # Módulo B: Pátio Kanban Drag & Drop + Timer
│   │       ├── EncyclopediaModule.tsx     # Módulo C: Enciclopédia Técnica + IA Gemini
│   │       ├── CatalogModule.tsx          # Módulo D: Catálogo OEM/Equivalentes + WhatsApp
│   │       ├── InventoryFinanceModule.tsx # Módulo E: Estoque XML NF-e, Financeiro & CRM
│   │       └── Obd2ScannerModule.tsx      # Módulo F: Scanner OBD2/UDS + Trava de Segurança
│   ├── lib/
│   │   ├── db/dexie.ts           # Banco IndexedDB + syncQueue + Backup JSON
│   │   ├── db/seeds.ts           # Planos SaaS, Oficina Demo e 3 carros líderes BR
│   │   └── utils.ts              # Utilitários (cn, formatCurrencyBRL, formatPlate)
│   └── types/torqueos.ts         # Tipagem completa de todos os módulos
└── .env.example                  # Modelo de variáveis de ambiente
```

---

## 3. Módulos Funcionais

### Módulo 0: Gestão Comercial SaaS, Planos & Super Admin
- **3 Planos Configuráveis** (*TorqueOS Pátio*, *TorqueOS Pro + Catálogo*, *TorqueOS Master + Enciclopédia, IA & OBD2*) com **Feature Flags dinâmicas**.
- **Onboarding de Oficinas**: criação de ambiente isolado (`tenant_id`) com Trial de 14 dias.
- **Painel Super Admin**: visão global de MRR estimado e oficinas cadastradas.

### Módulo A: Entrada de Veículo & Checklist Visual Interativo
- Busca rápida por placa (offline-first).
- **Mapa Interativo de Avarias (SVG)**: clique no diagrama para marcar riscos, amassados, trincas, faltas ou pintura.
- Controle de nível de combustível, KM na entrada e **Assinatura Digital em Canvas HTML5**.

### Módulo B: Pátio Kanban & Ordem de Serviço (O.S.) Inteligente
- **6 Colunas Drag & Drop**: *Check-in/Diagnóstico* → *Aguardando Aprovação* → *Aguardando Peças* → *Em Execução* → *Controle de Qualidade* → *Pronto/Entregue*.
- **Cronômetro de Produtividade**: Play/Pause em tempo real por serviço.
- **Link Público de Aprovação (`/orcamento/[token]`)**: o cliente abre no celular sem login, confere peças/serviços e aprova digitalmente.

### Módulo C: Enciclopédia Técnica Automotiva + Copiloto IA (Gemini)
- **Seeds Brasileiros Completos**: **VW Gol 1.6 EA211**, **Chevrolet Onix 1.0 Turbo (CSS Prime)** e **Fiat Strada 1.3 Firefly** com torques de aperto (etapas + sequência), sincronismo, fluidos/capacidades e notas elétricas.
- **Copiloto Técnico Gemini**: recebe veículo, códigos DTC e sintomas, retornando causas prováveis, testes com multímetro/osciloscópio e peças envolvidas.

### Módulo D: Catálogo de Peças & Cotação Rápida
- Consulta por código OEM, equivalentes (NGK, Bosch, Cofap, Nakata, Sabó, Gates, Contitech) ou motor.
- **Gerador de Cotação WhatsApp**: agrupa peças selecionadas e abre o WhatsApp formatado em 1 clique.

### Módulo E: Estoque (XML NF-e), Financeiro & CRM Preventivo
- **Importação de XML de NF-e** (`fast-xml-parser`) atualizando saldo e custo médio.
- Indicadores de capital em estoque e **CRM Preventivo** com disparo de lembrete de revisão via WhatsApp.

### Módulo F: Scanner OBD2, Telemetria & Rotinas UDS (ISO 14229)
- **Conexão Híbrida**: Simulador Integrado, Electron SerialPort (Windows COM) e Web Serial API (Chrome/Android).
- **Live Data PIDs**: RPM (`01 0C`), Arrefecimento (`01 05`), Bateria (`AT RV`), Borboleta (`01 11`), MAP (`01 0B`), Avanço (`01 0E`), STFT/LTFT (`01 06`/`01 07`).
- **DTCs & Integração**: leitura/apagamento de falhas e botão **"Anexar Diagnóstico à O.S. & Analisar com IA"**.
- **Trava de Segurança Obrigatória**: bloqueia apagamento de falhas e rotinas UDS (Reset KAM, Aprendizado de Borboleta, Reset Revisão) caso **Bateria < 12.2V** ou **Motor Ligado (RPM > 0)**.

---

## 4. Como Executar

### 4.1. Variáveis de Ambiente
Copie `.env.example` para `.env.local` e preencha suas chaves:
```bash
cp .env.example .env.local
```
- `GEMINI_API_KEY`: chave da API do Google Gemini (ou configure diretamente na interface do Copiloto).
- `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`: credenciais do seu projeto Supabase.

### 4.2. Modo Web / PWA (Desenvolvimento)
```bash
npm install
npm run dev
```
Acesse `http://localhost:3000`.

### 4.3. Modo Desktop (Electron)
```bash
npm run electron:dev
```
Para gerar o instalador Windows (`.exe`):
```bash
npm run electron:build
```

### 4.4. Verificação de Tipos
```bash
npm run typecheck
```

### 4.5. Gerar APK Nativo Android (Capacitor + Java 21)
Requer **JDK 21** instalado (`winget install Microsoft.OpenJDK.21` no Windows).
```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```
O APK de testes será gerado em `android/app/build/outputs/apk/debug/app-debug.apk`.

