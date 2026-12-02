// Só para testes: Postgres em memória com todas as migrações aplicadas.
import { criarBancoPglite } from "./banco-pglite";

export const criarBancoDeTeste = () => criarBancoPglite();
