"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { obterBanco } from "@/db/conexao";
import { ErroTransfermarkt } from "@/transfermarkt/cliente";
import { verificarAcesso } from "./acesso";
import { obterTime } from "./times/obter-time";

export type EstadoAcao = { erro: string | null };

// O proxy já protege as páginas, mas Server Actions são chamadas por POST e a
// documentação do Next recomenda checar o acesso também aqui dentro.
async function exigirAcesso() {
  const cabecalhos = await headers();
  if (verificarAcesso(cabecalhos.get("authorization")) !== "liberado") {
    throw new Error("Acesso negado.");
  }
}

/** Abre um time: importa da fonte se ainda não estiver no banco e vai para a página dele. */
export async function importarTime(_anterior: EstadoAcao, formulario: FormData): Promise<EstadoAcao> {
  await exigirAcesso();
  const timeId = String(formulario.get("timeId") ?? "").trim();
  if (!/^\d+$/.test(timeId)) return { erro: "ID de time inválido." };

  try {
    await obterTime(await obterBanco(), timeId);
  } catch (erro) {
    if (erro instanceof ErroTransfermarkt) return { erro: erro.message };
    throw erro;
  }
  // Fora do try: redirect() funciona lançando um erro especial que não pode ser capturado.
  redirect(`/times/${timeId}`);
}
