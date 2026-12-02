import type { BuscaTimesTM, ElencoTM, PerfilTimeTM } from "./tipos";

export type TipoErroTransfermarkt =
  | "configuracao" // TM_API_URL ausente
  | "nao_encontrado" // 404: ID inexistente
  | "limite" // 429: limite de requisições do nosso serviço
  | "fonte_indisponivel"; // rede, timeout, bloqueio ou erro da fonte

export class ErroTransfermarkt extends Error {
  readonly tipo: TipoErroTransfermarkt;

  constructor(tipo: TipoErroTransfermarkt, message: string) {
    super(message);
    this.name = "ErroTransfermarkt";
    this.tipo = tipo;
  }
}

type Opcoes = {
  baseUrl?: string; // padrão: process.env.TM_API_URL
  fetch?: typeof fetch; // injetável nos testes
  esperar?: (ms: number) => Promise<void>; // injetável nos testes
};

// A máquina no Fly pode estar desligada e levar alguns segundos para acordar.
const TEMPO_LIMITE_MS = 30_000;
// Nosso serviço aceita 2 requisições a cada 3 s. Uma busca seguida de "abrir time" passa disso;
// se a espera pedida for curta, esperamos e tentamos uma vez mais em vez de mostrar erro.
const ESPERA_MAXIMA_LIMITE_S = 5;

const esperarPadrao = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

async function chamar<T>(caminho: string, oQue: string, opcoes: Opcoes = {}): Promise<T> {
  const baseUrl = opcoes.baseUrl ?? process.env.TM_API_URL;
  if (!baseUrl) {
    throw new ErroTransfermarkt(
      "configuracao",
      "TM_API_URL não está configurada. Defina a URL do transfermarkt-api no .env.local.",
    );
  }
  const url = baseUrl.replace(/\/+$/, "") + caminho;
  const fetcher = opcoes.fetch ?? fetch;
  const esperar = opcoes.esperar ?? esperarPadrao;

  let resposta = await requisitar(url, caminho, fetcher);
  if (resposta.status === 429) {
    const espera = Number(resposta.headers.get("retry-after"));
    if (Number.isFinite(espera) && espera > 0 && espera <= ESPERA_MAXIMA_LIMITE_S) {
      console.info(`[transfermarkt] limite atingido; nova tentativa em ${espera} s`);
      await esperar(espera * 1000);
      resposta = await requisitar(url, caminho, fetcher);
    }
  }

  if (resposta.status === 404) {
    throw new ErroTransfermarkt("nao_encontrado", `${oQue} não encontrado no Transfermarkt.`);
  }
  if (resposta.status === 429) {
    const espera = resposta.headers.get("retry-after");
    throw new ErroTransfermarkt(
      "limite",
      `Muitas requisições seguidas. Tente de novo em ${espera ?? "alguns"} segundos.`,
    );
  }
  if (!resposta.ok) {
    throw new ErroTransfermarkt("fonte_indisponivel", `O Transfermarkt respondeu ${resposta.status} para ${caminho}.`);
  }
  return (await resposta.json()) as T;
}

async function requisitar(url: string, caminho: string, fetcher: typeof fetch): Promise<Response> {
  // Toda chamada à fonte aparece no log: assim dá para ver que reabrir um time não chama a fonte.
  console.info(`[transfermarkt] GET ${caminho}`);
  try {
    return await fetcher(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(TEMPO_LIMITE_MS),
    });
  } catch (erro) {
    throw new ErroTransfermarkt("fonte_indisponivel", `Não foi possível falar com o Transfermarkt: ${String(erro)}`);
  }
}

export function buscarElenco(timeId: string, opcoes?: Opcoes): Promise<ElencoTM> {
  return chamar<ElencoTM>(`/clubs/${encodeURIComponent(timeId)}/players`, `Time ${timeId}`, opcoes);
}

export function buscarPerfilTime(timeId: string, opcoes?: Opcoes): Promise<PerfilTimeTM> {
  return chamar<PerfilTimeTM>(`/clubs/${encodeURIComponent(timeId)}/profile`, `Time ${timeId}`, opcoes);
}

/** Busca times pelo nome na fonte (1ª página, até 10 resultados). */
export function buscarTimesPorNome(nome: string, opcoes?: Opcoes): Promise<BuscaTimesTM> {
  return chamar<BuscaTimesTM>(`/clubs/search/${encodeURIComponent(nome)}`, `Busca "${nome}"`, opcoes);
}
