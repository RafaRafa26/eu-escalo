import { describe, expect, it } from "vitest";
import elencoArsenal from "./__fixtures__/time-11-elenco.json";
import { converterElenco } from "./elenco";
import type { ElencoTM } from "./tipos";

const elenco = elencoArsenal as ElencoTM;

describe("converterElenco", () => {
  // Caso 5: um jogador por item, com os campos da tabela `jogador`
  it("gera um jogador por item do elenco", () => {
    expect(converterElenco(elenco)).toHaveLength(elenco.players.length);
  });

  it("preenche os campos da tabela jogador", () => {
    const [raya] = converterElenco(elenco);
    expect(raya).toEqual({
      id_tm: "262749",
      nome: "David Raya",
      foto_url: "https://img.a.transfermarkt.technology/portrait/big/262749-1780663789.jpg",
      nascimento: "1995-09-15",
      nacionalidades: ["Spain"],
      posicao: "GOL",
      posicao_detalhada: "Goalkeeper",
      time_atual_id: "11",
    });
  });

  // Caso 6: dupla nacionalidade
  it("mantém as duas nacionalidades, na ordem da fonte", () => {
    const saliba = converterElenco(elenco).find((j) => j.nome === "William Saliba");
    expect(saliba?.nacionalidades).toEqual(["France", "Cameroon"]);
  });

  it("jogador sem posição e sem nacionalidade é importado mesmo assim", () => {
    const [jogador] = converterElenco({
      id: "11",
      updatedAt: "2026-12-02T00:00:00",
      players: [{ id: "1", name: "Fulano", imageUrl: null, position: null, dateOfBirth: null, nationality: null }],
    });
    expect(jogador).toMatchObject({ posicao: null, posicao_detalhada: null, nacionalidades: [] });
  });
});
