import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { obterBanco } from "@/db/conexao";
import { listarTimes } from "@/db/times";
import { buscarTimesPorNome, ErroTransfermarkt } from "@/transfermarkt/cliente";
import { BotaoImportar } from "./componentes/BotaoImportar";
import { Escudo } from "./componentes/Escudo";

export default function Inicio({ searchParams }: PageProps<"/">) {
  return (
    <>
      <section className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Times</h1>
        <form action="/" className="flex gap-2">
          <Suspense fallback={<CampoBusca valor="" />}>
            <CampoBuscaComValor searchParams={searchParams} />
          </Suspense>
          <button type="submit" className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700">
            Buscar
          </button>
        </form>
        <Suspense fallback={<p className="text-sm text-zinc-500">Buscando no Transfermarkt…</p>}>
          <ResultadosDaBusca searchParams={searchParams} />
        </Suspense>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Já importados</h2>
        <Suspense fallback={<p className="text-sm text-zinc-500">Carregando…</p>}>
          <TimesImportados />
        </Suspense>
      </section>
    </>
  );
}

type SearchParams = PageProps<"/">["searchParams"];

async function termoDaBusca(searchParams: SearchParams): Promise<string> {
  const { q } = await searchParams;
  return (Array.isArray(q) ? q[0] : q)?.trim() ?? "";
}

function CampoBusca({ valor }: { valor: string }) {
  return (
    <input
      name="q"
      defaultValue={valor}
      placeholder="Nome do time (ex.: Arsenal, Brøndby, Celtic)"
      className="flex-1 rounded-md border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700"
    />
  );
}

async function CampoBuscaComValor({ searchParams }: { searchParams: SearchParams }) {
  return <CampoBusca valor={await termoDaBusca(searchParams)} />;
}

async function ResultadosDaBusca({ searchParams }: { searchParams: SearchParams }) {
  const termo = await termoDaBusca(searchParams);
  if (termo.length < 2) return null;

  let resultados;
  try {
    resultados = (await buscarTimesPorNome(termo)).results;
  } catch (erro) {
    const mensagem = erro instanceof ErroTransfermarkt ? erro.message : "Erro inesperado na busca.";
    return <p className="text-sm text-red-600">{mensagem}</p>;
  }
  if (resultados.length === 0) return <p className="text-sm text-zinc-500">Nenhum time encontrado para “{termo}”.</p>;

  return (
    <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
      {resultados.map((time) => (
        <li key={time.id} className="flex items-center justify-between gap-4 px-4 py-3">
          <div>
            <p className="font-medium">{time.name}</p>
            <p className="text-sm text-zinc-500">
              {[time.country, time.squad ? `${time.squad} jogadores` : null].filter(Boolean).join(" · ")}
            </p>
          </div>
          <BotaoImportar timeId={time.id} />
        </li>
      ))}
    </ul>
  );
}

async function TimesImportados() {
  await connection(); // lê o banco a cada requisição
  const times = await listarTimes(await obterBanco());
  if (times.length === 0) {
    return <p className="text-sm text-zinc-500">Nenhum time ainda. Busque um time acima e clique em “Abrir time”.</p>;
  }
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {times.map((time) => (
        <li key={time.id_tm}>
          <Link
            href={`/times/${time.id_tm}`}
            className="flex items-center gap-3 rounded-md border border-zinc-200 px-4 py-3 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
          >
            <Escudo url={time.escudo_url} nome={time.nome} />
            <div>
              <p className="font-medium">{time.nome}</p>
              <p className="text-sm text-zinc-500">
                {[time.liga_nome, `${time.total_jogadores} jogadores`].filter(Boolean).join(" · ")}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
