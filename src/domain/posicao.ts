// Grupo de posição usado pelas regras de negócio (ex.: exatamente 1 goleiro entre os titulares).
export const POSICOES = ["GOL", "DEF", "MEI", "ATA"] as const;

export type Posicao = (typeof POSICOES)[number];
