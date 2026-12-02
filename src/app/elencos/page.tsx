import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { situacaoPorContagem } from "@/domain/elenco";
import { obterBanco } from "@/db/conexao";
import { listarElencos } from "@/db/elencos";
import { Escudo } from "../componentes/Escudo";
import { SeloSituacao } from "../componentes/SeloSituacao";

export default function PaginaElencos() {
  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-2xl font-semibold tracking-tight">Seus elencos</h1>
      <Suspense fallback={<p className="text-sm text-zinc-500">Carregando…</p>}>
        <ListaDeElencos />
      </Suspense>
    </section>
  );
}

async function ListaDeElencos() {
  await connection();
  const elencos = await listarElencos(await obterBanco());
  if (elencos.length === 0) {
    return (
      <p className="text-sm text-zinc-500">
        Nenhum elenco ainda. Abra um time em{" "}
        <Link href="/" className="text-emerald-700 underline dark:text-emerald-500">
          Times
        </Link>{" "}
        e use “Criar elenco a partir deste time”.
      </p>
    );
  }
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {elencos.map((e) => (
        <li key={e.id}>
          <Link
            href={`/elencos/${e.id}`}
            className="flex items-center gap-3 rounded-md border border-zinc-200 px-4 py-3 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
          >
            <Escudo url={e.escudo_url} nome={e.nome} />
            <div className="flex-1">
              <p className="font-medium">{e.nome}</p>
              <p className="text-sm text-zinc-500">
                {[e.time_origem_nome && `a partir de ${e.time_origem_nome}`, `${e.total_jogadores} jogadores`, `${e.titulares}/11 titulares`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <SeloSituacao situacao={situacaoPorContagem(e.titulares, e.goleiros_titulares)} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
