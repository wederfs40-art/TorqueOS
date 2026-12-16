import { NextRequest, NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      apiKey: clientApiKey,
      vehicle,
      dtcs,
      snapshot,
      symptoms,
    } = body as {
      apiKey?: string;
      vehicle?: { brand: string; model: string; year: number; engineCode: string };
      dtcs?: { code: string; status: string; descriptionPt: string }[];
      snapshot?: Record<string, number>;
      symptoms?: string;
    };

    const apiKey = clientApiKey?.trim() || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Chave da API do Google Gemini não configurada. Informe a GEMINI_API_KEY nas configurações do Copiloto ou no .env.local.",
        },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `Você é um Engenheiro Automotivo Sênior especialista em diagnóstico eletrônico (OBD2/UDS) e mecânica no Brasil.
Analise o caso abaixo e responda em português claro, objetivo e técnico para o mecânico na bancada:

VEÍCULO: ${vehicle ? `${vehicle.brand} ${vehicle.model} (${vehicle.year}) - Motor ${vehicle.engineCode}` : "Não informado"}
CÓDIGOS DE FALHA (DTCs): ${dtcs?.length ? dtcs.map((d) => `${d.code} (${d.status}): ${d.descriptionPt}`).join("; ") : "Nenhum DTC informado"}
TELEMETRIA LIVE DATA: ${snapshot ? JSON.stringify(snapshot) : "Não capturada"}
SINTOMAS RELATADOS: ${symptoms || "Não informado"}

Estruture sua resposta em:
1. **Causas Prováveis (ordenadas por probabilidade)**
2. **Testes Práticos com Multímetro / Osciloscópio / Manômetro**
3. **Peças e Sistemas Envolvidos**`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    return NextResponse.json({
      ok: true,
      diagnosis: response.text ?? "Sem resposta do modelo.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erro desconhecido";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
