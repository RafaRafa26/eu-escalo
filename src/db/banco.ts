import { neon } from "@neondatabase/serverless";

// Uma consulta SQL com parâmetros ($1, $2…). Os valores nunca são colados no texto,
// o que impede injeção de SQL.
export type Consulta = { text: string; params: unknown[] };

// O mínimo que o app precisa de um banco. Duas implementações:
// Neon (produção e desenvolvimento) e PGlite (só nos testes).
export interface Banco {
  consultar<T>(consulta: Consulta): Promise<T[]>;
  // Executa tudo ou nada. É um lote fixo de consultas (o Neon por HTTP só aceita
  // transações assim), então uma consulta não pode depender do resultado de outra.
  executarEmTransacao(consultas: Consulta[]): Promise<void>;
}

export function criarBancoNeon(url: string | undefined = process.env.DATABASE_URL): Banco {
  if (!url) {
    throw new Error("DATABASE_URL não está configurada. Defina a connection string do Neon no .env.local.");
  }
  const sql = neon(url);
  return {
    async consultar<T>({ text, params }: Consulta) {
      return (await sql.query(text, params)) as T[];
    },
    async executarEmTransacao(consultas) {
      await sql.transaction(consultas.map(({ text, params }) => sql.query(text, params)));
    },
  };
}
