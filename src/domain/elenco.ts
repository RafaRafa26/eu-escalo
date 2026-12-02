// Regras de negócio do elenco (ARQUITETURA.md, regras 1–4 e 7). Funções puras:
// recebem um elenco e devolvem um novo elenco ou um erro, sem tocar no banco.
import type { Posicao } from "./posicao";

export const MAX_JOGADORES = 30;
export const MAX_TITULARES = 11;

export type Papel = "titular" | "reserva";

export type Membro = {
  jogadorId: string;
  posicao: Posicao | null; // vem do cache da fonte (regra 6: o elenco guarda só o id)
  papel: Papel;
};

export type Elenco = { membros: Membro[] };

export type Resultado = { ok: true; elenco: Elenco } | { ok: false; erro: string };

const ok = (elenco: Elenco): Resultado => ({ ok: true, elenco });
const falha = (erro: string): Resultado => ({ ok: false, erro });

const titulares = (elenco: Elenco) => elenco.membros.filter((m) => m.papel === "titular");
const goleirosTitulares = (elenco: Elenco) => titulares(elenco).filter((m) => m.posicao === "GOL");

type JogadorDeOrigem = { jogadorId: string; posicao: Posicao | null };

/**
 * Regra 7: o elenco de clube nasce como cópia do elenco real, todos como reservas
 * (quem é titular é escolha sua). Regra 2: no máximo 30 jogadores.
 */
export function criarElencoDeClube(elencoReal: JogadorDeOrigem[]): Resultado {
  const unicos = [...new Map(elencoReal.map((j) => [j.jogadorId, j])).values()];
  if (unicos.length > MAX_JOGADORES) {
    return falha(
      `O elenco real tem ${unicos.length} jogadores e um elenco aceita no máximo ${MAX_JOGADORES}.`,
    );
  }
  return ok({ membros: unicos.map((j) => ({ ...j, papel: "reserva" })) });
}

/** Regras 1 e 2: o jogador entra como reserva. */
export function adicionarJogador(elenco: Elenco, jogador: JogadorDeOrigem): Resultado {
  if (elenco.membros.some((m) => m.jogadorId === jogador.jogadorId)) {
    return falha("Esse jogador já está no elenco.");
  }
  if (elenco.membros.length >= MAX_JOGADORES) {
    return falha(`O elenco já tem ${MAX_JOGADORES} jogadores, o máximo. Libere alguém antes.`);
  }
  return ok({ membros: [...elenco.membros, { ...jogador, papel: "reserva" }] });
}

export function liberarJogador(elenco: Elenco, jogadorId: string): Resultado {
  if (!elenco.membros.some((m) => m.jogadorId === jogadorId)) {
    return falha("Esse jogador não está no elenco.");
  }
  return ok({ membros: elenco.membros.filter((m) => m.jogadorId !== jogadorId) });
}

/** Regra 3: no máximo 11 titulares, com exatamente 1 goleiro entre eles quando houver 11. */
export function definirPapel(elenco: Elenco, jogadorId: string, papel: Papel): Resultado {
  const membro = elenco.membros.find((m) => m.jogadorId === jogadorId);
  if (!membro) return falha("Esse jogador não está no elenco.");
  if (membro.papel === papel) return ok(elenco);

  if (papel === "titular") {
    const atuais = titulares(elenco);
    if (atuais.length >= MAX_TITULARES) {
      return falha(`Já há ${MAX_TITULARES} titulares. Mande alguém para a reserva antes.`);
    }
    const temGoleiro = goleirosTitulares(elenco).length > 0;
    if (membro.posicao === "GOL" && temGoleiro) {
      return falha("Já há um goleiro titular. Mande-o para a reserva antes.");
    }
    if (atuais.length === MAX_TITULARES - 1 && membro.posicao !== "GOL" && !temGoleiro) {
      return falha("Com 11 titulares, um deles precisa ser goleiro. Escale um goleiro antes.");
    }
  }

  return ok({ membros: elenco.membros.map((m) => (m.jogadorId === jogadorId ? { ...m, papel } : m)) });
}

export type Situacao = { completo: boolean; pendencias: string[] };

/** Regra 4: o elenco salva incompleto; aqui só dizemos o que falta. */
export function situacao(elenco: Elenco): Situacao {
  return situacaoPorContagem(titulares(elenco).length, goleirosTitulares(elenco).length);
}

/** A mesma regra 4 a partir das contagens (ex.: lista de elencos, que não carrega os membros). */
export function situacaoPorContagem(totalTitulares: number, totalGoleirosTitulares: number): Situacao {
  const pendencias: string[] = [];
  if (totalTitulares < MAX_TITULARES) pendencias.push(`${totalTitulares} de ${MAX_TITULARES} titulares`);
  if (totalGoleirosTitulares === 0) pendencias.push("sem goleiro titular");
  return { completo: pendencias.length === 0, pendencias };
}
