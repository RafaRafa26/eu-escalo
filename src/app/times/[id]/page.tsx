// Fotos vêm direto do Transfermarkt; <img> simples evita a cota de otimização de imagens da Vercel.
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import type { Posicao } from "@/domain/posicao";
import { obterBanco } from "@/db/conexao";
import type { LinhaJogador } from "@/db/linhas";
import { buscarTimeComElenco } from "@/db/times";
import { BotaoImportar } from "../../componentes/BotaoImportar";
import { Escudo } from "../../componentes/Escudo";

export default function PaginaDoTime({ params }: PageProps<"/times/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-zinc-500">Carregando time…</p>}>
      <ElencoDoTime params={params} />
    </Suspense>
  );
}

const GRUPOS: { posicao: Posicao | null; titulo: string }[] = [
  { posicao: "GOL", titulo: "Goleiros" },
  { posicao: "DEF", titulo: "Defensores" },
  { posicao: "MEI", titulo: "Meio-campistas" },
  { posicao: "ATA", titulo: "Atacantes" },
  { posicao: null, titulo: "Sem posição" },
];

async function ElencoDoTime({ params }: { params: PageProps<"/times/[id]">["params"] }) {
  const { id } = await params;
  await connection();
  // Só lê o banco: esta página nunca chama o Transfermarkt.
  const dados = await buscarTimeComElenco(await obterBanco(), id);

  if (!dados) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-2xl font-semibold">Time {id} ainda não foi importado</h1>
        <p className="text-zinc-600 dark:text-zinc-400">Importar busca o perfil e o elenco no Transfermarkt (2 chamadas).</p>
        <BotaoImportar timeId={id} rotulo="Importar time" />
      </div>
    );
  }

  const { time, jogadores } = dados;
  return (
    <>
      <div className="flex items-center gap-4">
        <Escudo url={time.escudo_url} nome={time.nome} tamanho={56} />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{time.nome}</h1>
          <p className="text-sm text-zinc-500">
            {[time.liga?.nome, time.liga?.pais, `${jogadores.length} jogadores`].filter(Boolean).join(" · ")}
          </p>
          <p className="text-xs text-zinc-500">
            Importado em {time.importado_em.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
          </p>
        </div>
      </div>

      {GRUPOS.map(({ posicao, titulo }) => {
        const doGrupo = jogadores.filter((j) => j.posicao === posicao);
        if (doGrupo.length === 0) return null;
        return (
          <section key={titulo} className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">
              {titulo} ({doGrupo.length})
            </h2>
            <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {doGrupo.map((jogador) => (
                <LinhaDoJogador key={jogador.id_tm} jogador={jogador} />
              ))}
            </ul>
          </section>
        );
      })}

      <Link href="/" className="text-sm text-emerald-700 hover:underline dark:text-emerald-500">
        ← Voltar para os times
      </Link>
    </>
  );
}

function idade(nascimento: string | null): number | null {
  if (!nascimento) return null;
  const [ano, mes, dia] = nascimento.split("-").map(Number);
  const hoje = new Date();
  const fezAniversario = hoje.getMonth() + 1 > mes || (hoje.getMonth() + 1 === mes && hoje.getDate() >= dia);
  return hoje.getFullYear() - ano - (fezAniversario ? 0 : 1);
}

function LinhaDoJogador({ jogador }: { jogador: LinhaJogador }) {
  const anos = idade(jogador.nascimento);
  return (
    <li className="flex items-center gap-3 px-4 py-2">
      {jogador.foto_url ? (
        <img src={jogador.foto_url} alt="" width={36} height={36} loading="lazy" className="size-9 rounded-full object-cover" />
      ) : (
        <span className="size-9 rounded-full bg-zinc-200 dark:bg-zinc-800" aria-hidden />
      )}
      <div className="flex-1">
        <p className="font-medium">{jogador.nome}</p>
        <p className="text-sm text-zinc-500">
          {[jogador.posicao_detalhada, anos !== null ? `${anos} anos` : null, jogador.nacionalidades.join(" / ")]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
    </li>
  );
}
