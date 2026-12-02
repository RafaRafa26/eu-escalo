"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { criarElencoDeClube, definirPapel, liberarJogador, type Elenco, type Papel } from "@/domain/elenco";
import { obterBanco } from "@/db/conexao";
import { atualizarPapel, buscarElenco, criarElenco, excluirElenco, removerMembro, type ElencoComMembros } from "@/db/elencos";
import { buscarTimeComElenco } from "@/db/times";
import type { EstadoAcao } from "../acoes";
import { exigirAcesso } from "../acesso-servidor";

// Todas as ações seguem o mesmo roteiro: checar acesso → ler do banco → aplicar a regra
// de negócio (src/domain) → gravar só se a regra aceitou → atualizar a tela.

const paraDominio = ({ membros }: ElencoComMembros): Elenco => ({
  membros: membros.map((m) => ({ jogadorId: m.id_tm, posicao: m.posicao, papel: m.papel })),
});

function lerId(formulario: FormData): number | null {
  const id = Number(formulario.get("elencoId"));
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function criarElencoDoTime(_anterior: EstadoAcao, formulario: FormData): Promise<EstadoAcao> {
  await exigirAcesso();
  const timeId = String(formulario.get("timeId") ?? "");
  const banco = await obterBanco();
  const time = await buscarTimeComElenco(banco, timeId); // só banco: o time já foi importado
  if (!time) return { erro: "Importe o time antes de criar um elenco a partir dele." };

  const nome = String(formulario.get("nome") ?? "").trim() || `${time.time.nome} dos sonhos`;
  const resultado = criarElencoDeClube(time.jogadores.map((j) => ({ jogadorId: j.id_tm, posicao: j.posicao })));
  if (!resultado.ok) return { erro: resultado.erro };

  const id = await criarElenco(
    banco,
    { nome, tipo: "clube", time_origem_id: timeId, nacionalidade: null },
    resultado.elenco.membros.map((m) => ({ jogadorId: m.jogadorId, papel: m.papel })),
  );
  redirect(`/elencos/${id}`);
}

export async function alterarPapel(_anterior: EstadoAcao, formulario: FormData): Promise<EstadoAcao> {
  await exigirAcesso();
  const elencoId = lerId(formulario);
  const jogadorId = String(formulario.get("jogadorId") ?? "");
  const papel = formulario.get("papel");
  if (!elencoId || (papel !== "titular" && papel !== "reserva")) return { erro: "Pedido inválido." };

  const banco = await obterBanco();
  const atual = await buscarElenco(banco, elencoId);
  if (!atual) return { erro: "Elenco não encontrado." };

  const resultado = definirPapel(paraDominio(atual), jogadorId, papel as Papel);
  if (!resultado.ok) return { erro: resultado.erro };

  await atualizarPapel(banco, elencoId, jogadorId, papel as Papel);
  refresh();
  return { erro: null };
}

export async function liberar(_anterior: EstadoAcao, formulario: FormData): Promise<EstadoAcao> {
  await exigirAcesso();
  const elencoId = lerId(formulario);
  const jogadorId = String(formulario.get("jogadorId") ?? "");
  if (!elencoId) return { erro: "Pedido inválido." };

  const banco = await obterBanco();
  const atual = await buscarElenco(banco, elencoId);
  if (!atual) return { erro: "Elenco não encontrado." };

  const resultado = liberarJogador(paraDominio(atual), jogadorId);
  if (!resultado.ok) return { erro: resultado.erro };

  await removerMembro(banco, elencoId, jogadorId);
  refresh();
  return { erro: null };
}

export async function excluir(_anterior: EstadoAcao, formulario: FormData): Promise<EstadoAcao> {
  await exigirAcesso();
  const elencoId = lerId(formulario);
  if (!elencoId) return { erro: "Pedido inválido." };
  await excluirElenco(await obterBanco(), elencoId);
  redirect("/elencos");
}
