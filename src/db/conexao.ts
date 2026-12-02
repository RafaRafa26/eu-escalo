import { criarBancoNeon, type Banco } from "./banco";

const PREFIXO_PGLITE = "pglite:";

// Uma única instância por processo no modo PGlite: abrir a mesma pasta duas vezes daria
// duas cópias do banco (e corromperia os dados). Fica em globalThis porque o Next pode
// carregar este módulo mais de uma vez (ex.: páginas e Server Actions em pacotes separados).
const global = globalThis as typeof globalThis & { __euEscaloPglite?: Promise<Banco> };

/**
 * Banco do app, conforme DATABASE_URL:
 * - "postgresql://…" → Neon (produção e desenvolvimento)
 * - "pglite:./pasta" → Postgres local salvo na pasta (só desenvolvimento)
 */
export async function obterBanco(): Promise<Banco> {
  const url = process.env.DATABASE_URL;
  if (url?.startsWith(PREFIXO_PGLITE)) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("DATABASE_URL com pglite: só é permitida em desenvolvimento.");
    }
    global.__euEscaloPglite ??= import("./banco-pglite").then(({ criarBancoPglite }) =>
      criarBancoPglite(url.slice(PREFIXO_PGLITE.length)),
    );
    return global.__euEscaloPglite;
  }
  return criarBancoNeon(url);
}
