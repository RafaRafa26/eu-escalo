import type { Posicao } from "@/domain/posicao";
import { grupoDaPosicao } from "./posicao";
import type { ElencoTM } from "./tipos";

// Linha da tabela `jogador` gerada a partir de um elenco (nomes iguais às colunas do banco).
export type JogadorImportado = {
  id_tm: string;
  nome: string;
  foto_url: string | null;
  nascimento: string | null;
  nacionalidades: string[];
  posicao: Posicao | null;
  posicao_detalhada: string | null;
  time_atual_id: string;
};

export function converterElenco(elenco: ElencoTM): JogadorImportado[] {
  return elenco.players.map((jogador) => ({
    id_tm: jogador.id,
    nome: jogador.name ?? `Jogador ${jogador.id}`,
    foto_url: jogador.imageUrl,
    nascimento: jogador.dateOfBirth,
    nacionalidades: jogador.nationality ?? [],
    posicao: grupoDaPosicao(jogador.position),
    posicao_detalhada: jogador.position,
    time_atual_id: elenco.id,
  }));
}
