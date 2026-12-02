import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { criarBancoDeTeste } from "@/db/banco-de-teste";
import elencoArsenal from "@/transfermarkt/__fixtures__/time-11-elenco.json";
import perfilArsenal from "@/transfermarkt/__fixtures__/time-11-perfil.json";
import { ErroTransfermarkt } from "@/transfermarkt/cliente";
import type { ElencoTM, PerfilTimeTM } from "@/transfermarkt/tipos";
import { obterTime, type Fonte } from "./obter-time";

let banco: Awaited<ReturnType<typeof criarBancoDeTeste>>;
beforeAll(async () => {
  banco = await criarBancoDeTeste();
});
beforeEach(async () => {
  await banco.pg.exec("truncate jogador, time, liga cascade");
});

// Fonte falsa que conta as chamadas
function fonteFalsa(sobrescrever: Partial<Fonte> = {}) {
  return {
    buscarPerfilTime: vi.fn(async () => perfilArsenal as PerfilTimeTM),
    buscarElenco: vi.fn(async () => elencoArsenal as ElencoTM),
    ...sobrescrever,
  };
}
const totalDeChamadas = (f: Fonte) =>
  vi.mocked(f.buscarPerfilTime).mock.calls.length + vi.mocked(f.buscarElenco).mock.calls.length;

describe("obterTime", () => {
  // Caso 1 — o "Pronto quando" da Fase 1
  it("time que já está no banco volta sem nenhuma chamada à fonte", async () => {
    await obterTime(banco, "11", fonteFalsa());
    const fonte = fonteFalsa();
    const { dados, importadoAgora } = await obterTime(banco, "11", fonte);
    expect(importadoAgora).toBe(false);
    expect(dados.jogadores).toHaveLength(24);
    expect(totalDeChamadas(fonte)).toBe(0);
  });

  // Caso 2
  it("time novo é buscado (perfil + elenco), gravado e devolvido", async () => {
    const fonte = fonteFalsa();
    const { dados, importadoAgora } = await obterTime(banco, "11", fonte);
    expect(importadoAgora).toBe(true);
    expect(totalDeChamadas(fonte)).toBe(2);
    expect(dados.time).toMatchObject({ nome: "Arsenal FC", liga: { id_tm: "GB1", nome: "Premier League" } });
    expect(dados.jogadores).toHaveLength(24);
  });

  // Caso 3
  it("abrir o mesmo time duas vezes só chama a fonte na primeira", async () => {
    const fonte = fonteFalsa();
    await obterTime(banco, "11", fonte);
    await obterTime(banco, "11", fonte);
    expect(totalDeChamadas(fonte)).toBe(2);
  });

  // Caso 4
  it("time inexistente na fonte vira 'não encontrado' e não grava nada nem busca o elenco", async () => {
    const fonte = fonteFalsa({
      buscarPerfilTime: vi.fn(async () => {
        throw new ErroTransfermarkt("nao_encontrado", "Time 999 não encontrado no Transfermarkt.");
      }),
    });
    await expect(obterTime(banco, "999", fonte)).rejects.toMatchObject({ tipo: "nao_encontrado" });
    expect(fonte.buscarElenco).not.toHaveBeenCalled();
    expect(await banco.consultar({ text: "select * from time", params: [] })).toEqual([]);
  });

  // Caso 5
  it("perfil sem liga: o time é importado mesmo assim", async () => {
    const fonte = fonteFalsa({ buscarPerfilTime: vi.fn(async () => ({ ...(perfilArsenal as PerfilTimeTM), league: null })) });
    const { dados } = await obterTime(banco, "11", fonte);
    expect(dados.time.liga).toBeNull();
    expect(dados.jogadores).toHaveLength(24);
  });

  // Caso 6
  it("se o elenco falha depois do perfil, nada é gravado", async () => {
    const fonte = fonteFalsa({
      buscarElenco: vi.fn(async () => {
        throw new ErroTransfermarkt("limite", "Muitas requisições seguidas. Tente de novo em 3 segundos.");
      }),
    });
    await expect(obterTime(banco, "11", fonte)).rejects.toMatchObject({ tipo: "limite" });
    expect(await banco.consultar({ text: "select * from time", params: [] })).toEqual([]);
    expect(await banco.consultar({ text: "select * from liga", params: [] })).toEqual([]);
  });
});
