// Só para testes: um Postgres de verdade rodando em memória (PGlite),
// com todas as migrações de migrations/ aplicadas em ordem.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { Banco } from "./banco";

const PASTA_MIGRACOES = join(process.cwd(), "migrations");

export async function criarBancoDeTeste(): Promise<Banco & { pg: PGlite }> {
  const pg = new PGlite();
  const arquivos = readdirSync(PASTA_MIGRACOES).filter((f) => f.endsWith(".sql")).sort();
  for (const arquivo of arquivos) {
    await pg.exec(readFileSync(join(PASTA_MIGRACOES, arquivo), "utf8"));
  }
  return {
    pg,
    async consultar<T>({ text, params }: { text: string; params: unknown[] }) {
      return (await pg.query<T>(text, params)).rows;
    },
    async executarEmTransacao(consultas) {
      await pg.transaction(async (tx) => {
        for (const { text, params } of consultas) await tx.query(text, params);
      });
    },
  };
}
