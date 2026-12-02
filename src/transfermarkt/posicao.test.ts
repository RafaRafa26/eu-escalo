import { describe, expect, it } from "vitest";
import elencoArsenal from "./__fixtures__/time-11-elenco.json";
import { grupoDaPosicao } from "./posicao";

describe("grupoDaPosicao", () => {
  // Caso 1: as 14 posições da fonte
  it.each([
    ["Goalkeeper", "GOL"],
    ["Sweeper", "DEF"],
    ["Centre-Back", "DEF"],
    ["Left-Back", "DEF"],
    ["Right-Back", "DEF"],
    ["Defensive Midfield", "MEI"],
    ["Central Midfield", "MEI"],
    ["Right Midfield", "MEI"],
    ["Left Midfield", "MEI"],
    ["Attacking Midfield", "MEI"],
    ["Left Winger", "ATA"],
    ["Right Winger", "ATA"],
    ["Second Striker", "ATA"],
    ["Centre-Forward", "ATA"],
  ])("%s → %s", (posicao, grupo) => {
    expect(grupoDaPosicao(posicao)).toBe(grupo);
  });

  // Caso 2: elenco real
  it("mapeia todas as posições do elenco real do Arsenal", () => {
    const semGrupo = elencoArsenal.players.filter((j) => grupoDaPosicao(j.position) === null);
    expect(semGrupo).toEqual([]);
  });

  // Caso 3: posição vazia
  it.each([null, undefined, ""])("posição vazia (%s) devolve null", (posicao) => {
    expect(grupoDaPosicao(posicao)).toBeNull();
  });

  // Caso 4: posição que a fonte venha a criar
  it("posição desconhecida devolve null", () => {
    expect(grupoDaPosicao("Wing-Back")).toBeNull();
  });

  it("diferencia maiúsculas (a fonte sempre manda o nome canônico)", () => {
    expect(grupoDaPosicao("goalkeeper")).toBeNull();
  });
});
