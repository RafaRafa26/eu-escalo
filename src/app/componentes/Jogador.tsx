// Fotos vêm direto do Transfermarkt; <img> simples evita a cota de otimização de imagens da Vercel.
/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import type { Posicao } from "@/domain/posicao";
import type { LinhaJogador } from "@/db/linhas";

export const GRUPOS: { posicao: Posicao | null; titulo: string }[] = [
  { posicao: "GOL", titulo: "Goleiros" },
  { posicao: "DEF", titulo: "Defensores" },
  { posicao: "MEI", titulo: "Meio-campistas" },
  { posicao: "ATA", titulo: "Atacantes" },
  { posicao: null, titulo: "Sem posição" },
];

export function idade(nascimento: string | null, hoje = new Date()): number | null {
  if (!nascimento) return null;
  const [ano, mes, dia] = nascimento.split("-").map(Number);
  const fezAniversario = hoje.getMonth() + 1 > mes || (hoje.getMonth() + 1 === mes && hoje.getDate() >= dia);
  return hoje.getFullYear() - ano - (fezAniversario ? 0 : 1);
}

/** Linha de jogador; `acoes` aparece à direita (botões do elenco). */
export function LinhaDoJogador({ jogador, acoes }: { jogador: LinhaJogador; acoes?: ReactNode }) {
  const anos = idade(jogador.nascimento);
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-2">
      {jogador.foto_url ? (
        <img src={jogador.foto_url} alt="" width={36} height={36} loading="lazy" className="size-9 rounded-full object-cover" />
      ) : (
        <span className="size-9 rounded-full bg-zinc-200 dark:bg-zinc-800" aria-hidden />
      )}
      <div className="min-w-40 flex-1">
        <p className="font-medium">
          {jogador.nome}
          {jogador.posicao && (
            <span className="ml-2 rounded bg-zinc-100 px-1.5 py-0.5 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              {jogador.posicao}
            </span>
          )}
        </p>
        <p className="text-sm text-zinc-500">
          {[jogador.posicao_detalhada, anos !== null ? `${anos} anos` : null, jogador.nacionalidades.join(" / ")]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      {acoes && <div className="flex items-start gap-2">{acoes}</div>}
    </li>
  );
}
