// Formato das respostas do transfermarkt-api que usamos.
// Só os campos que lemos; o resto da resposta continua disponível em runtime.

export type JogadorDoElencoTM = {
  id: string;
  name: string | null;
  imageUrl: string | null;
  position: string | null;
  dateOfBirth: string | null; // "AAAA-MM-DD"
  nationality: string[] | null;
};

export type ElencoTM = {
  id: string;
  players: JogadorDoElencoTM[];
  updatedAt: string;
};
