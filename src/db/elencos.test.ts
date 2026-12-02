import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import elencoArsenal from "@/transfermarkt/__fixtures__/time-11-elenco.json";
import { converterElenco } from "@/transfermarkt/elenco";
import type { ElencoTM } from "@/transfermarkt/tipos";
import { criarBancoDeTeste } from "./banco-de-teste";
import {
  adicionarMembro,
  atualizarPapel,
  buscarElenco,
  criarElenco,
  excluirElenco,
  listarElencos,
  removerMembro,
} from "./elencos";
import { salvarImportacao } from "./importacao";

let banco: Awaited<ReturnType<typeof criarBancoDeTeste>>;
const jogadores = converterElenco(elencoArsenal as ElencoTM);
const premier = { id_tm: "GB1", nome: "Premier League", pais: "England", temporada_atual: "2026" };
const arsenal = { id_tm: "11", liga_id: "GB1", nome: "Arsenal FC", escudo_url: null };
const clube = { nome: "Arsenal dos sonhos", tipo: "clube" as const, time_origem_id: "11", nacionalidade: null };
const todosReservas = jogadores.map((j) => ({ jogadorId: j.id_tm, papel: "reserva" as const }));
const raya = jogadores.find((j) => j.nome === "David Raya")!;

beforeAll(async () => {
  banco = await criarBancoDeTeste();
});
beforeEach(async () => {
  await banco.pg.exec("truncate elenco, elenco_jogador, jogador, time, liga");
  await salvarImportacao(banco, { liga: premier, time: arsenal, jogadores });
});

describe("elencos no banco", () => {
  // Caso 1
  it("cria a partir do time e lê de volta os jogadores com os dados do cache", async () => {
    const id = await criarElenco(banco, clube, todosReservas);
    const lido = await buscarElenco(banco, id);
    expect(lido?.elenco).toMatchObject({ id, nome: "Arsenal dos sonhos", tipo: "clube", time_origem: { id_tm: "11", nome: "Arsenal FC" } });
    expect(lido?.membros).toHaveLength(24);
    expect(lido?.membros[0]).toMatchObject({ nome: "David Raya", posicao: "GOL", papel: "reserva" });
  });

  // Caso 2
  it("o mesmo jogador pode estar em dois elencos", async () => {
    const a = await criarElenco(banco, clube, todosReservas);
    const b = await criarElenco(banco, { ...clube, nome: "Outro" }, todosReservas);
    expect((await buscarElenco(banco, a))?.membros).toHaveLength(24);
    expect((await buscarElenco(banco, b))?.membros).toHaveLength(24);
  });

  // Caso 3
  it("o banco recusa o mesmo jogador duas vezes no mesmo elenco (regra 1)", async () => {
    const id = await criarElenco(banco, clube, []);
    await adicionarMembro(banco, id, raya.id_tm, "reserva");
    await expect(adicionarMembro(banco, id, raya.id_tm, "reserva")).rejects.toThrow();
  });

  // Caso 4
  it("mudar papel e remover ficam gravados; titulares aparecem primeiro", async () => {
    const id = await criarElenco(banco, clube, todosReservas);
    await atualizarPapel(banco, id, raya.id_tm, "titular");
    const saka = jogadores.find((j) => j.nome === "Bukayo Saka")!;
    await removerMembro(banco, id, saka.id_tm);
    const lido = await buscarElenco(banco, id);
    expect(lido?.membros).toHaveLength(23);
    expect(lido?.membros[0]).toMatchObject({ nome: "David Raya", papel: "titular" });
    expect(lido?.membros.some((m) => m.id_tm === saka.id_tm)).toBe(false);
  });

  // Caso 5
  it("excluir o elenco apaga os membros, mas os jogadores continuam no cache", async () => {
    const id = await criarElenco(banco, clube, todosReservas);
    await excluirElenco(banco, id);
    expect(await buscarElenco(banco, id)).toBeNull();
    const [{ membros }] = await banco.consultar<{ membros: number }>({ text: "select count(*)::int as membros from elenco_jogador", params: [] });
    const [{ jogadores: noCache }] = await banco.consultar<{ jogadores: number }>({ text: "select count(*)::int as jogadores from jogador", params: [] });
    expect(membros).toBe(0);
    expect(noCache).toBe(24);
  });

  // Caso 6
  it("elenco inexistente devolve null", async () => {
    expect(await buscarElenco(banco, 999)).toBeNull();
  });

  // Caso 7
  it("lista elencos com totais de jogadores, titulares e goleiros titulares", async () => {
    const id = await criarElenco(banco, clube, todosReservas);
    await atualizarPapel(banco, id, raya.id_tm, "titular");
    await atualizarPapel(banco, id, jogadores.find((j) => j.nome === "Declan Rice")!.id_tm, "titular");
    const vazio = await criarElenco(banco, { ...clube, nome: "Vazio", time_origem_id: null }, []);
    expect(await listarElencos(banco)).toEqual([
      { id: vazio, nome: "Vazio", tipo: "clube", time_origem_nome: null, escudo_url: null, total_jogadores: 0, titulares: 0, goleiros_titulares: 0 },
      { id, nome: "Arsenal dos sonhos", tipo: "clube", time_origem_nome: "Arsenal FC", escudo_url: null, total_jogadores: 24, titulares: 2, goleiros_titulares: 1 },
    ]);
  });

  // Caso 8
  it("o banco recusa seleção sem nacionalidade e clube com nacionalidade", async () => {
    await expect(criarElenco(banco, { ...clube, tipo: "selecao", time_origem_id: null }, [])).rejects.toThrow();
    await expect(criarElenco(banco, { ...clube, nacionalidade: "Denmark" }, [])).rejects.toThrow();
  });

  // Caso 9 (regra 7)
  it("reimportar o time real sem um jogador não o tira do seu elenco", async () => {
    const id = await criarElenco(banco, clube, todosReservas);
    await salvarImportacao(banco, { liga: premier, time: arsenal, jogadores: jogadores.filter((j) => j.id_tm !== raya.id_tm) });
    const lido = await buscarElenco(banco, id);
    expect(lido?.membros).toHaveLength(24);
    expect(lido?.membros.find((m) => m.id_tm === raya.id_tm)?.time_atual_id).toBeNull();
  });
});
