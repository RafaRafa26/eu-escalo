import type { LinhaJogador } from "@/db/linhas";
import { grupoDaPosicao } from "./posicao";
import type { ElencoTM } from "./tipos";

export function converterElenco(elenco: ElencoTM): LinhaJogador[] {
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
