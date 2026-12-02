import { describe, expect, it } from "vitest";
import {
  adicionarJogador,
  criarElencoDeClube,
  definirPapel,
  type Elenco,
  liberarJogador,
  type Membro,
  type Resultado,
  situacao,
} from "./elenco";
import type { Posicao } from "./posicao";

// ---------- ajudantes ----------
const membro = (id: string, posicao: Posicao | null, papel: Membro["papel"] = "reserva"): Membro => ({
  jogadorId: id,
  posicao,
  papel,
});

/** Elenco com `n` jogadores de linha reservas (ids l1, l2…) e os extras dados. */
function elencoCom(n: number, ...extras: Membro[]): Elenco {
  return { membros: [...Array.from({ length: n }, (_, i) => membro(`l${i + 1}`, "MEI")), ...extras] };
}

/** Torna titulares, em ordem; falha o teste se algum passo for recusado. */
function escalar(elenco: Elenco, ...ids: string[]): Elenco {
  return ids.reduce((atual, id) => sucesso(definirPapel(atual, id, "titular")), elenco);
}

function sucesso(r: Resultado): Elenco {
  if (!r.ok) throw new Error(`esperava sucesso, veio: ${r.erro}`);
  return r.elenco;
}

function erro(r: Resultado): string {
  if (r.ok) throw new Error("esperava erro, veio sucesso");
  return r.erro;
}

const linha = (n: number) => Array.from({ length: n }, (_, i) => `l${i + 1}`);

// ---------- regra 7 ----------
describe("criarElencoDeClube (regra 7)", () => {
  it("copia todos os jogadores do elenco real como reservas", () => {
    const elenco = sucesso(criarElencoDeClube([{ jogadorId: "1", posicao: "GOL" }, { jogadorId: "2", posicao: "ATA" }]));
    expect(elenco.membros).toEqual([membro("1", "GOL"), membro("2", "ATA")]);
  });

  it("jogador repetido na origem entra uma vez só", () => {
    const elenco = sucesso(criarElencoDeClube([{ jogadorId: "1", posicao: "GOL" }, { jogadorId: "1", posicao: "GOL" }]));
    expect(elenco.membros).toHaveLength(1);
  });

  it("aceita exatamente 30 e recusa elenco real com mais de 30", () => {
    const origem = (n: number) => Array.from({ length: n }, (_, i) => ({ jogadorId: `${i}`, posicao: null }));
    expect(sucesso(criarElencoDeClube(origem(30))).membros).toHaveLength(30);
    expect(erro(criarElencoDeClube(origem(31)))).toContain("31 jogadores");
  });
});

// ---------- regras 1 e 2 ----------
describe("adicionarJogador (regras 1 e 2)", () => {
  it("adiciona como reserva", () => {
    const elenco = sucesso(adicionarJogador(elencoCom(0), { jogadorId: "9", posicao: "ATA" }));
    expect(elenco.membros).toEqual([membro("9", "ATA")]);
  });

  it("bloqueia jogador que já está no elenco", () => {
    expect(erro(adicionarJogador(elencoCom(3), { jogadorId: "l2", posicao: "MEI" }))).toBe("Esse jogador já está no elenco.");
  });

  it("o 30º jogador entra; o 31º é bloqueado", () => {
    const com30 = sucesso(adicionarJogador(elencoCom(29), { jogadorId: "x", posicao: null }));
    expect(com30.membros).toHaveLength(30);
    expect(erro(adicionarJogador(com30, { jogadorId: "y", posicao: null }))).toContain("30 jogadores");
  });
});

// ---------- liberar ----------
describe("liberarJogador", () => {
  it("remove o jogador, inclusive titular", () => {
    const elenco = escalar(elencoCom(3), "l1");
    expect(sucesso(liberarJogador(elenco, "l1")).membros.map((m) => m.jogadorId)).toEqual(["l2", "l3"]);
  });

  it("jogador fora do elenco dá erro", () => {
    expect(erro(liberarJogador(elencoCom(2), "zz"))).toBe("Esse jogador não está no elenco.");
  });
});

// ---------- regra 3 ----------
describe("definirPapel (regra 3)", () => {
  const goleiro = membro("g1", "GOL");
  const goleiro2 = membro("g2", "GOL");

  it("11 titulares com 1 goleiro é permitido", () => {
    const elenco = escalar(elencoCom(12, goleiro), "g1", ...linha(10));
    expect(elenco.membros.filter((m) => m.papel === "titular")).toHaveLength(11);
  });

  it("bloqueia o 12º titular", () => {
    const elenco = escalar(elencoCom(12, goleiro), "g1", ...linha(10));
    expect(erro(definirPapel(elenco, "l11", "titular"))).toContain("Já há 11 titulares");
  });

  it("bloqueia o 2º goleiro titular", () => {
    const elenco = escalar(elencoCom(2, goleiro, goleiro2), "g1");
    expect(erro(definirPapel(elenco, "g2", "titular"))).toContain("Já há um goleiro titular");
  });

  it("bloqueia o 11º titular se nenhum titular for goleiro; aceita se o 11º for o goleiro", () => {
    const dezDeLinha = escalar(elencoCom(11, goleiro), ...linha(10));
    expect(erro(definirPapel(dezDeLinha, "l11", "titular"))).toContain("precisa ser goleiro");
    expect(sucesso(definirPapel(dezDeLinha, "g1", "titular")).membros.filter((m) => m.papel === "titular")).toHaveLength(11);
  });

  it("jogador sem posição pode ser titular e conta como não-goleiro", () => {
    const elenco = escalar(elencoCom(0, membro("s", null), goleiro), "s", "g1");
    expect(situacao(elenco).pendencias).toEqual(["2 de 11 titulares"]);
  });

  it("voltar para a reserva é sempre permitido; papel igual não muda nada", () => {
    const completo = escalar(elencoCom(10, goleiro), "g1", ...linha(10));
    const semGoleiro = sucesso(definirPapel(completo, "g1", "reserva"));
    expect(situacao(semGoleiro).pendencias).toEqual(["10 de 11 titulares", "sem goleiro titular"]);
    expect(sucesso(definirPapel(completo, "g1", "titular"))).toEqual(completo);
  });

  it("jogador fora do elenco dá erro", () => {
    expect(erro(definirPapel(elencoCom(1), "zz", "titular"))).toBe("Esse jogador não está no elenco.");
  });
});

// ---------- regra 4 ----------
describe("situacao (regra 4)", () => {
  it("menos de 11 titulares: incompleto, com o motivo", () => {
    const elenco = escalar(elencoCom(5, membro("g1", "GOL")), "g1", "l1");
    expect(situacao(elenco)).toEqual({ completo: false, pendencias: ["2 de 11 titulares"] });
  });

  it("sem goleiro titular: incompleto, com o motivo", () => {
    const elenco = escalar(elencoCom(5), "l1");
    expect(situacao(elenco).pendencias).toContain("sem goleiro titular");
  });

  it("elenco vazio lista os dois motivos", () => {
    expect(situacao(elencoCom(0))).toEqual({ completo: false, pendencias: ["0 de 11 titulares", "sem goleiro titular"] });
  });

  it("11 titulares com 1 goleiro: completo", () => {
    const elenco = escalar(elencoCom(10, membro("g1", "GOL")), "g1", ...linha(10));
    expect(situacao(elenco)).toEqual({ completo: true, pendencias: [] });
  });
});
