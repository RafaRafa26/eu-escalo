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

export type PerfilTimeTM = {
  id: string;
  name: string | null;
  image: string | null;
  league: { id: string; name: string | null; countryName: string | null } | null;
  updatedAt: string;
};

export type ResultadoBuscaTimeTM = {
  id: string;
  name: string;
  country: string | null;
  squad: number | null;
  marketValue: number | null;
};

export type BuscaTimesTM = {
  query: string;
  pageNumber: number;
  lastPageNumber: number;
  results: ResultadoBuscaTimeTM[];
  updatedAt: string;
};
