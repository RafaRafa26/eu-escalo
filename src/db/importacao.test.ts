import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import elencoArsenal from "@/transfermarkt/__fixtures__/time-11-elenco.json";
import { converterElenco } from "@/transfermarkt/elenco";
import type { ElencoTM } from "@/transfermarkt/tipos";
import type { Banco } from "./banco";
import { criarBancoDeTeste } from "./banco-de-teste";
import { salvarImportacao, type Importacao } from "./importacao";
import type { LinhaJogador } from "./linhas";
import { buscarTimeComElenco, listarTimes } from "./times";

const premier = { id_tm: "GB1", nome: "Premier League", pais: "England", temporada_atual: "2026" };
const arsenal = { id_tm: "11", liga_id: "GB1", nome: "Arsenal FC", escudo_url: "https://exemplo/11.png" };
const jogadoresArsenal = converterElenco(elencoArsenal as ElencoTM);
const importacaoArsenal: Importacao = { liga: premier, time: arsenal, jogadores: jogadoresArsenal };

function jogador(id: string, nome: string, extra: Partial<LinhaJogador> = {}): LinhaJogador {
  return {
    id_tm: id,
    nome,
    foto_url: null,
    nascimento: null,
    nacionalidades: [],
    posicao: null,
    posicao_detalhada: null,
    time_atual_id: "11",
    ...extra,
  };
}

// Um Postgres por arquivo (subir é o passo lento); cada teste começa com as tabelas vazias.
let banco: Banco & { pg: { exec(sql: string): Promise<unknown> } };
beforeAll(async () => {
  banco = await criarBancoDeTeste();
});
beforeEach(async () => {
  await banco.pg.exec("truncate jogador, time, liga cascade");
});

describe("salvarImportacao + buscarTimeComElenco", () => {
  // Caso 1
  it("importar um time novo grava liga, time e todos os jogadores", async () => {
    await salvarImportacao(banco, importacaoArsenal);
    const lido = await buscarTimeComElenco(banco, "11");
    expect(lido?.time).toMatchObject({
      id_tm: "11",
      nome: "Arsenal FC",
      escudo_url: "https://exemplo/11.png",
      liga: { id_tm: "GB1", nome: "Premier League", pais: "England" },
    });
    expect(lido?.time.importado_em).toBeInstanceOf(Date);
    expect(lido?.jogadores).toHaveLength(24);
  });

  // Caso 2
  it("lista jogadores por grupo (GOL, DEF, MEI, ATA, sem posição) e por nome", async () => {
    await salvarImportacao(banco, {
      liga: premier,
      time: arsenal,
      jogadores: [
        jogador("1", "Zé Atacante", { posicao: "ATA" }),
        jogador("2", "Sem Posição"),
        jogador("3", "Bruno Zagueiro", { posicao: "DEF" }),
        jogador("4", "Ana Goleira", { posicao: "GOL" }),
        jogador("5", "Abel Zagueiro", { posicao: "DEF" }),
        jogador("6", "Meia", { posicao: "MEI" }),
      ],
    });
    const lido = await buscarTimeComElenco(banco, "11");
    expect(lido?.jogadores.map((j) => j.nome)).toEqual([
      "Ana Goleira",
      "Abel Zagueiro",
      "Bruno Zagueiro",
      "Meia",
      "Zé Atacante",
      "Sem Posição",
    ]);
  });

  // Caso 3
  it("time que não foi importado devolve null", async () => {
    expect(await buscarTimeComElenco(banco, "999")).toBeNull();
  });

  // Caso 4
  it("reimportar não duplica e atualiza os dados", async () => {
    await salvarImportacao(banco, importacaoArsenal);
    await salvarImportacao(banco, { ...importacaoArsenal, time: { ...arsenal, nome: "Arsenal" } });
    const lido = await buscarTimeComElenco(banco, "11");
    expect(lido?.time.nome).toBe("Arsenal");
    expect(lido?.jogadores).toHaveLength(24);
    const [{ total }] = await banco.consultar<{ total: number }>({
      text: "select count(*)::int as total from jogador",
      params: [],
    });
    expect(total).toBe(24);
  });

  // Caso 5
  it("quem saiu do elenco real fica sem time, mas continua no banco", async () => {
    await salvarImportacao(banco, importacaoArsenal);
    const [saiu, ...ficaram] = jogadoresArsenal;
    await salvarImportacao(banco, { ...importacaoArsenal, jogadores: ficaram });

    const lido = await buscarTimeComElenco(banco, "11");
    expect(lido?.jogadores).toHaveLength(23);
    expect(lido?.jogadores.some((j) => j.id_tm === saiu.id_tm)).toBe(false);
    const [noBanco] = await banco.consultar<{ time_atual_id: string | null }>({
      text: "select time_atual_id from jogador where id_tm = $1",
      params: [saiu.id_tm],
    });
    expect(noBanco).toEqual({ time_atual_id: null });
  });

  // Caso 6
  it("jogador transferido entre times importados aparece só no time novo", async () => {
    const chelsea = { id_tm: "631", liga_id: "GB1", nome: "Chelsea FC", escudo_url: null };
    await salvarImportacao(banco, { liga: premier, time: arsenal, jogadores: [jogador("7", "Viajante")] });
    await salvarImportacao(banco, {
      liga: premier,
      time: chelsea,
      jogadores: [jogador("7", "Viajante", { time_atual_id: "631" })],
    });
    expect((await buscarTimeComElenco(banco, "11"))?.jogadores).toEqual([]);
    expect((await buscarTimeComElenco(banco, "631"))?.jogadores.map((j) => j.nome)).toEqual(["Viajante"]);
  });

  // Caso 7
  it("preserva dupla nacionalidade e devolve nascimento como AAAA-MM-DD", async () => {
    await salvarImportacao(banco, importacaoArsenal);
    const saliba = (await buscarTimeComElenco(banco, "11"))?.jogadores.find((j) => j.nome === "William Saliba");
    expect(saliba?.nacionalidades).toEqual(["France", "Cameroon"]);
    expect(saliba?.nascimento).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  // Caso 8
  it("se algo falha no meio, nada é gravado", async () => {
    const invalido = jogador("8", "Posição Inválida", { posicao: "ZAG" as never });
    await expect(
      salvarImportacao(banco, { ...importacaoArsenal, jogadores: [...jogadoresArsenal, invalido] }),
    ).rejects.toThrow();
    expect(await buscarTimeComElenco(banco, "11")).toBeNull();
    const ligas = await banco.consultar({ text: "select * from liga", params: [] });
    expect(ligas).toEqual([]);
  });

  // Caso 9
  it("reimportar liga sem temporada mantém a temporada já salva", async () => {
    await salvarImportacao(banco, importacaoArsenal);
    await salvarImportacao(banco, { ...importacaoArsenal, liga: { ...premier, temporada_atual: null } });
    const [liga] = await banco.consultar<{ temporada_atual: string }>({
      text: "select temporada_atual from liga where id_tm = 'GB1'",
      params: [],
    });
    expect(liga.temporada_atual).toBe("2026");
  });

  // Caso 10
  it("jogador repetido na mesma resposta não quebra a importação", async () => {
    await salvarImportacao(banco, {
      liga: premier,
      time: arsenal,
      jogadores: [jogador("9", "Repetido"), jogador("9", "Repetido")],
    });
    expect((await buscarTimeComElenco(banco, "11"))?.jogadores).toHaveLength(1);
  });

  it("recusa jogador de outro time na mesma importação (erro de programação)", async () => {
    await expect(
      salvarImportacao(banco, { liga: premier, time: arsenal, jogadores: [jogador("10", "X", { time_atual_id: "631" })] }),
    ).rejects.toThrow("não pertence ao time 11");
  });

  it("time sem liga conhecida é importado e lido com liga null", async () => {
    await salvarImportacao(banco, { liga: null, time: { ...arsenal, liga_id: null }, jogadores: [] });
    expect((await buscarTimeComElenco(banco, "11"))?.time.liga).toBeNull();
  });

  it("listarTimes resume os times importados por nome, com total de jogadores", async () => {
    expect(await listarTimes(banco)).toEqual([]);
    await salvarImportacao(banco, importacaoArsenal);
    await salvarImportacao(banco, {
      liga: null,
      time: { id_tm: "631", liga_id: null, nome: "Chelsea FC", escudo_url: null },
      jogadores: [],
    });
    expect(await listarTimes(banco)).toEqual([
      { id_tm: "11", nome: "Arsenal FC", escudo_url: "https://exemplo/11.png", liga_nome: "Premier League", total_jogadores: 24 },
      { id_tm: "631", nome: "Chelsea FC", escudo_url: null, liga_nome: null, total_jogadores: 0 },
    ]);
  });
});
