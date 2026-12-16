import { db, enqueueSync } from "@/lib/db/dexie";
import type { FiscalDocument, WorkOrder } from "@/types/torqueos";

export interface FiscalEmissionResult {
  nfeDoc?: FiscalDocument;
  nfseDoc?: FiscalDocument;
}

/**
 * Camada Fiscal Desacoplada (Focus NFe / PlugNotas / Tecnospeed)
 * Separa automaticamente:
 * 1. NF-e (Modelo 55 - Peças): NCM, CFOP (5102/5405), CSOSN (102/500)
 * 2. NFS-e (Municipal - Serviços): LC 116/2003 item 14.01
 */
export async function emitFiscalDocumentsForOrder(
  order: WorkOrder
): Promise<FiscalEmissionResult> {
  const approvedParts = order.parts.filter((p) => p.approved);
  const approvedServices = order.services.filter((s) => s.approved);
  const now = new Date().toISOString();
  const result: FiscalEmissionResult = {};

  if (approvedParts.length > 0) {
    const partsTotal = approvedParts.reduce((acc, p) => acc + p.totalPrice, 0);
    const nfePayload = {
      modelo: "55",
      natureza_operacao: "Venda de mercadoria adquirida ou recebida de terceiros",
      itens: approvedParts.map((p, idx) => ({
        numero_item: idx + 1,
        codigo_produto: p.oemCode,
        descricao: p.name,
        ncm: "87089990",
        cfop: "5102",
        csosn: "102",
        quantidade_comercial: p.quantity,
        valor_unitario_comercial: p.unitPrice,
        valor_bruto: p.totalPrice,
      })),
    };

    const nfeDoc: FiscalDocument = {
      id: crypto.randomUUID(),
      tenantId: order.tenantId,
      workOrderId: order.id,
      docType: "NFE_55",
      status: "queued",
      totalAmount: partsTotal,
      payload: nfePayload,
      createdAt: now,
    };
    await db.fiscalDocuments.put(nfeDoc);
    await enqueueSync("fiscal_documents", nfeDoc.id, order.tenantId, "create", nfeDoc);
    result.nfeDoc = nfeDoc;
  }

  if (approvedServices.length > 0) {
    const servicesTotal = approvedServices.reduce((acc, s) => acc + s.totalPrice, 0);
    const nfsePayload = {
      item_lista_servico: "14.01",
      discriminacao: approvedServices.map((s) => s.description).join(" | "),
      valor_servicos: servicesTotal,
    };

    const nfseDoc: FiscalDocument = {
      id: crypto.randomUUID(),
      tenantId: order.tenantId,
      workOrderId: order.id,
      docType: "NFSE_MUNICIPAL",
      status: "queued",
      totalAmount: servicesTotal,
      payload: nfsePayload,
      createdAt: now,
    };
    await db.fiscalDocuments.put(nfseDoc);
    await enqueueSync("fiscal_documents", nfseDoc.id, order.tenantId, "create", nfseDoc);
    result.nfseDoc = nfseDoc;
  }

  return result;
}
