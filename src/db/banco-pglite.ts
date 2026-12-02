// Postgres local (PGlite) para testes e para desenvolvimento sem o Neon.
// Nunca usado em produção (ver conexao.ts).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { Banco, Consulta } from "./banco";

const PASTA_MIGRACOES = join(process.cwd(), "migrations");

/** Aplica, em ordem, as migrações de migrations/ que ainda não estão na tabela `migracao`. */
async function aplicarMigracoesPendentes(pg: PGlite): Promise<void> {
  const { rows } = await pg.query<{ existe: boolean }>("select to_regclass('migracao') is not null as existe");
  const aplicadas = new Set(
    rows[0].existe ? (await pg.query<{ versao: string }>("select versao from migracao")).rows.map((r) => r.versao) : [],
  );
  const arquivos = readdirSync(PASTA_MIGRACOES).filter((f) => f.endsWith(".sql")).sort();
  for (const arquivo of arquivos) {
    const versao = arquivo.split("_")[0];
    if (!aplicadas.has(versao)) await pg.exec(readFileSync(join(PASTA_MIGRACOES, arquivo), "utf8"));
  }
}

/** Sem pasta: banco em memória (testes). Com pasta: os dados ficam salvos nela. */
export async function criarBancoPglite(pasta?: string): Promise<Banco & { pg: PGlite }> {
  const pg = new PGlite(pasta);
  await aplicarMigracoesPendentes(pg);
  return {
    pg,
    async consultar<T>({ text, params }: Consulta) {
      return (await pg.query<T>(text, params)).rows;
    },
    async executarEmTransacao(consultas) {
      await pg.transaction(async (tx) => {
        for (const { text, params } of consultas) await tx.query(text, params);
      });
    },
  };
}
