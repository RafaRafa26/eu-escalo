import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { MAX_JOGADORES, MAX_TITULARES, situacao } from "@/domain/elenco";
import { obterBanco } from "@/db/conexao";
import { buscarElenco, type MembroComDados } from "@/db/elencos";
import { BotaoAcao } from "../../componentes/BotaoAcao";
import { Escudo } from "../../componentes/Escudo";
import { LinhaDoJogador } from "../../componentes/Jogador";
import { SeloSituacao } from "../../componentes/SeloSituacao";
import { alterarPapel, excluir, liberar } from "../acoes";

export default function PaginaDoElenco({ params }: PageProps<"/elencos/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Carregando elenco…</p>}>
      <Elenco params={params} />
    </Suspense>
  );
}

async function Elenco({ params }: { params: PageProps<"/elencos/[id]">["params"] }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  await connection();
  const dados = await buscarElenco(await obterBanco(), id);
  if (!dados) notFound();

  const { elenco, membros } = dados;
  const titulares = membros.filter((m) => m.papel === "titular");
  const reservas = membros.filter((m) => m.papel === "reserva");
  const estado = situacao({ membros: membros.map((m) => ({ jogadorId: m.id_tm, posicao: m.posicao, papel: m.papel })) });

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <Escudo url={elenco.time_origem?.escudo_url ?? null} nome={elenco.nome} tamanho={56} />
        <div className="flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{elenco.nome}</h1>
          <p className="text-sm text-zinc-500">
            {elenco.time_origem && (
              <>
                a partir de{" "}
                <Link href={`/times/${elenco.time_origem.id_tm}`} className="underline">
                  {elenco.time_origem.nome}
                </Link>
                {" · "}
              </>
            )}
            {membros.length}/{MAX_JOGADORES} jogadores · {titulares.length}/{MAX_TITULARES} titulares
          </p>
          <div className="mt-1">
            <SeloSituacao situacao={estado} detalhes />
          </div>
        </div>
        <BotaoAcao
          acao={excluir}
          campos={{ elencoId: elenco.id }}
          rotulo="Excluir elenco"
          variante="perigo"
          confirmacao={`Excluir o elenco “${elenco.nome}”? Isso não pode ser desfeito.`}
        />
      </div>

      <Secao titulo={`Titulares (${titulares.length}/${MAX_TITULARES})`} vazio="Nenhum titular ainda. Use “Titular” nos reservas abaixo.">
        {titulares.map((m) => (
          <Membro key={m.id_tm} elencoId={elenco.id} membro={m} />
        ))}
      </Secao>

      <Secao titulo={`Reservas (${reservas.length})`} vazio="Nenhum reserva.">
        {reservas.map((m) => (
          <Membro key={m.id_tm} elencoId={elenco.id} membro={m} />
        ))}
      </Secao>

      <Link href="/elencos" className="text-sm text-emerald-700 hover:underline dark:text-emerald-500">
        ← Voltar para os elencos
      </Link>
    </>
  );
}

function Secao({ titulo, vazio, children }: { titulo: string; vazio: string; children: React.ReactNode[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">{titulo}</h2>
      {children.length === 0 ? (
        <p className="text-sm text-zinc-500">{vazio}</p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {children}
        </ul>
      )}
    </section>
  );
}

function Membro({ elencoId, membro }: { elencoId: number; membro: MembroComDados }) {
  const campos = { elencoId, jogadorId: membro.id_tm };
  return (
    <LinhaDoJogador
      jogador={membro}
      acoes={
        <>
          {membro.papel === "reserva" ? (
            <BotaoAcao acao={alterarPapel} campos={{ ...campos, papel: "titular" }} rotulo="Titular" variante="principal" />
          ) : (
            <BotaoAcao acao={alterarPapel} campos={{ ...campos, papel: "reserva" }} rotulo="Reserva" />
          )}
          <BotaoAcao
            acao={liberar}
            campos={campos}
            rotulo="Liberar"
            variante="perigo"
            confirmacao={`Liberar ${membro.nome} do elenco?`}
          />
        </>
      }
    />
  );
}
