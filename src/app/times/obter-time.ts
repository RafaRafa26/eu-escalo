import type { Banco } from "@/db/banco";
import { salvarImportacao } from "@/db/importacao";
import { buscarTimeComElenco, type TimeComElenco } from "@/db/times";
import { buscarElenco, buscarPerfilTime } from "@/transfermarkt/cliente";
import { converterElenco } from "@/transfermarkt/elenco";
import { converterPerfil } from "@/transfermarkt/perfil";

export type Fonte = {
  buscarPerfilTime: typeof buscarPerfilTime;
  buscarElenco: typeof buscarElenco;
};

const fontePadrao: Fonte = { buscarPerfilTime, buscarElenco };

/**
 * Devolve o time com o elenco real. Se ele já está no banco, não chama a fonte.
 * Se não está, busca perfil + elenco (2 chamadas), grava tudo numa transação e devolve.
 * Erros da fonte (ex.: time inexistente) sobem como ErroTransfermarkt, sem gravar nada.
 */
export async function obterTime(
  banco: Banco,
  timeId: string,
  fonte: Fonte = fontePadrao,
): Promise<{ dados: TimeComElenco; importadoAgora: boolean }> {
  const salvo = await buscarTimeComElenco(banco, timeId);
  if (salvo) return { dados: salvo, importadoAgora: false };

  // Em sequência, não em paralelo: se o time não existe, o perfil já falha e
  // poupamos a chamada do elenco (e o limite de 2 req/3 s do serviço).
  const perfil = await fonte.buscarPerfilTime(timeId);
  const elenco = await fonte.buscarElenco(timeId);

  const { liga, time } = converterPerfil(perfil);
  await salvarImportacao(banco, { liga, time, jogadores: converterElenco({ ...elenco, id: time.id_tm }) });

  const importado = await buscarTimeComElenco(banco, time.id_tm);
  if (!importado) throw new Error(`Time ${time.id_tm} não foi encontrado logo após ser gravado.`);
  return { dados: importado, importadoAgora: true };
}
