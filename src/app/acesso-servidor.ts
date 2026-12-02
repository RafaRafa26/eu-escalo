import { headers } from "next/headers";
import { verificarAcesso } from "./acesso";

// Fora de arquivos "use server" de propósito: lá, toda função exportada vira um
// endpoint chamável pelo navegador. Esta é só um ajudante para as Server Actions.
export async function exigirAcesso(): Promise<void> {
  const cabecalhos = await headers();
  if (verificarAcesso(cabecalhos.get("authorization")) !== "liberado") {
    throw new Error("Acesso negado.");
  }
}
