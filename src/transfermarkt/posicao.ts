import type { Posicao } from "@/domain/posicao";

// As 14 posições do Transfermarkt (rota /attributes da fonte), agrupadas pela
// categoria que a própria fonte define: Goalkeeper, Defender, Midfielder, Striker.
// Por isso pontas e segundo atacante caem em ATA.
const GRUPO_POR_POSICAO: Record<string, Posicao> = {
  Goalkeeper: "GOL",
  Sweeper: "DEF",
  "Centre-Back": "DEF",
  "Left-Back": "DEF",
  "Right-Back": "DEF",
  "Defensive Midfield": "MEI",
  "Central Midfield": "MEI",
  "Right Midfield": "MEI",
  "Left Midfield": "MEI",
  "Attacking Midfield": "MEI",
  "Left Winger": "ATA",
  "Right Winger": "ATA",
  "Second Striker": "ATA",
  "Centre-Forward": "ATA",
};

/**
 * Converte a posição detalhada do Transfermarkt para o nosso grupo.
 * Posição vazia ou desconhecida devolve null: o jogador é importado sem grupo
 * em vez de a importação do elenco inteiro falhar por causa de um jogador.
 */
export function grupoDaPosicao(posicao: string | null | undefined): Posicao | null {
  if (!posicao) return null;
  return GRUPO_POR_POSICAO[posicao] ?? null;
}
