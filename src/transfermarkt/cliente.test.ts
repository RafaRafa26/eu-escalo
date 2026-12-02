import { afterEach, describe, expect, it, vi } from "vitest";
import elencoArsenal from "./__fixtures__/time-11-elenco.json";
import { buscarElenco, buscarPerfilTime, buscarTimesPorNome, ErroTransfermarkt } from "./cliente";

const BASE = "https://exemplo.fly.dev";

// fetch falso: devolve a resposta dada e guarda a URL chamada
function fetchFalso(resposta: Response) {
  return vi.fn(async () => resposta) as unknown as typeof fetch & {
    mock: { calls: [string][] };
  };
}

afterEach(() => vi.unstubAllEnvs());

describe("buscarElenco", () => {
  it("chama /clubs/{id}/players e devolve o corpo", async () => {
    const fetch = fetchFalso(Response.json(elencoArsenal));
    const elenco = await buscarElenco("11", { baseUrl: BASE, fetch });
    expect(fetch.mock.calls[0][0]).toBe(`${BASE}/clubs/11/players`);
    expect(elenco.players).toHaveLength(elencoArsenal.players.length);
  });

  it("aceita TM_API_URL com barra no final", async () => {
    const fetch = fetchFalso(Response.json(elencoArsenal));
    await buscarElenco("11", { baseUrl: `${BASE}/`, fetch });
    expect(fetch.mock.calls[0][0]).toBe(`${BASE}/clubs/11/players`);
  });

  // Caso 7: sem configuração
  it("sem TM_API_URL, falha dizendo o que falta", async () => {
    vi.stubEnv("TM_API_URL", "");
    const erro = await buscarElenco("11").catch((e) => e);
    expect(erro).toBeInstanceOf(ErroTransfermarkt);
    expect(erro.tipo).toBe("configuracao");
    expect(erro.message).toContain("TM_API_URL");
  });

  // Caso 8: ID inexistente
  it("404 vira 'time não encontrado'", async () => {
    const fetch = fetchFalso(new Response(null, { status: 404 }));
    const erro = await buscarElenco("999", { baseUrl: BASE, fetch }).catch((e) => e);
    expect(erro.tipo).toBe("nao_encontrado");
    expect(erro.message).toBe("Time 999 não encontrado no Transfermarkt.");
  });

  // Limite de requisições (429)
  const limite = (segundos: string) => new Response(null, { status: 429, headers: { "retry-after": segundos } });

  it("429 com espera curta: espera o Retry-After e tenta de novo com sucesso", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(limite("2")).mockResolvedValueOnce(Response.json(elencoArsenal));
    const esperar = vi.fn(async () => {});
    const elenco = await buscarElenco("11", { baseUrl: BASE, fetch, esperar });
    expect(elenco.players).toHaveLength(elencoArsenal.players.length);
    expect(esperar).toHaveBeenCalledWith(2000);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("429 duas vezes seguidas vira erro de limite, sem terceira tentativa", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(limite("3")).mockResolvedValueOnce(limite("3"));
    const erro = await buscarElenco("11", { baseUrl: BASE, fetch, esperar: async () => {} }).catch((e) => e);
    expect(erro.tipo).toBe("limite");
    expect(erro.message).toContain("3 segundos");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("429 com espera longa (> 5 s) vira erro na hora, sem esperar", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(limite("60"));
    const esperar = vi.fn(async () => {});
    const erro = await buscarElenco("11", { baseUrl: BASE, fetch, esperar }).catch((e) => e);
    expect(erro.tipo).toBe("limite");
    expect(esperar).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("503 da fonte vira 'fonte indisponível'", async () => {
    const fetch = fetchFalso(new Response(null, { status: 503 }));
    const erro = await buscarElenco("11", { baseUrl: BASE, fetch }).catch((e) => e);
    expect(erro.tipo).toBe("fonte_indisponivel");
  });

  it("falha de rede vira 'fonte indisponível'", async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof globalThis.fetch;
    const erro = await buscarElenco("11", { baseUrl: BASE, fetch }).catch((e) => e);
    expect(erro.tipo).toBe("fonte_indisponivel");
  });
});

describe("buscarPerfilTime e buscarTimesPorNome", () => {
  it("chama /clubs/{id}/profile", async () => {
    const fetch = fetchFalso(Response.json({ id: "11" }));
    await buscarPerfilTime("11", { baseUrl: BASE, fetch });
    expect(fetch.mock.calls[0][0]).toBe(`${BASE}/clubs/11/profile`);
  });

  it("codifica o nome na busca (espaços e acentos)", async () => {
    const fetch = fetchFalso(Response.json({ results: [] }));
    await buscarTimesPorNome("São Paulo", { baseUrl: BASE, fetch });
    expect(fetch.mock.calls[0][0]).toBe(`${BASE}/clubs/search/S%C3%A3o%20Paulo`);
  });
});
