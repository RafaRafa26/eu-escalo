import { criarBancoNeon, type Banco } from "./banco";

const PREFIXO_PGLITE = "pglite:";

// Uma instância por processo no modo PGlite (abrir a pasta duas vezes corromperia os dados).
let pgliteLocal: Promise<Banco> | undefined;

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
    pgliteLocal ??= import("./banco-pglite").then(({ criarBancoPglite }) =>
      criarBancoPglite(url.slice(PREFIXO_PGLITE.length)),
    );
    return pgliteLocal;
  }
  return criarBancoNeon(url);
}
