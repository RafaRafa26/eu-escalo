import type { Banco, Consulta } from "./banco";
import type { LinhaJogador, LinhaLiga, LinhaTime } from "./linhas";

export type Importacao = {
  liga: LinhaLiga | null;
  time: LinhaTime;
  jogadores: LinhaJogador[];
};

/**
 * Grava (ou atualiza) a liga, o time e o elenco real numa única transação.
 * Jogadores que estavam no time e não vieram nesta importação ficam sem time atual:
 * saíram do elenco real. Eles continuam no banco, porque podem estar nos seus elencos.
 */
export async function salvarImportacao(banco: Banco, { liga, time, jogadores }: Importacao): Promise<void> {
  const deOutroTime = jogadores.find((j) => j.time_atual_id !== time.id_tm);
  if (deOutroTime) {
    throw new Error(`Jogador ${deOutroTime.id_tm} não pertence ao time ${time.id_tm} desta importação.`);
  }
  const unicos = [...new Map(jogadores.map((j) => [j.id_tm, j])).values()];

  const consultas: Consulta[] = [];
  if (liga) consultas.push(gravarLiga(liga));
  consultas.push(gravarTime(time), gravarJogadores(unicos), liberarQuemSaiu(time.id_tm, unicos));
  await banco.executarEmTransacao(consultas);
}

function gravarLiga(liga: LinhaLiga): Consulta {
  return {
    text: `
      insert into liga (id_tm, nome, pais, temporada_atual)
      values ($1, $2, $3, $4)
      on conflict (id_tm) do update set
        nome = excluded.nome,
        pais = excluded.pais,
        temporada_atual = coalesce(excluded.temporada_atual, liga.temporada_atual)`,
    params: [liga.id_tm, liga.nome, liga.pais, liga.temporada_atual],
  };
}

function gravarTime(time: LinhaTime): Consulta {
  return {
    text: `
      insert into time (id_tm, liga_id, nome, escudo_url, importado_em)
      values ($1, $2, $3, $4, now())
      on conflict (id_tm) do update set
        liga_id = excluded.liga_id,
        nome = excluded.nome,
        escudo_url = excluded.escudo_url,
        importado_em = now()`,
    params: [time.id_tm, time.liga_id, time.nome, time.escudo_url],
  };
}

// Todos os jogadores num único comando: a lista vai como JSON e o Postgres a
// transforma em linhas (jsonb_to_recordset). Um elenco de 30 = 1 consulta, não 30.
function gravarJogadores(jogadores: LinhaJogador[]): Consulta {
  return {
    text: `
      insert into jogador
        (id_tm, nome, foto_url, nascimento, nacionalidades, posicao, posicao_detalhada, time_atual_id, atualizado_em)
      select id_tm, nome, foto_url, nascimento, nacionalidades, posicao, posicao_detalhada, time_atual_id, now()
      from jsonb_to_recordset($1::jsonb) as j(
        id_tm text, nome text, foto_url text, nascimento date, nacionalidades text[],
        posicao text, posicao_detalhada text, time_atual_id text)
      on conflict (id_tm) do update set
        nome = excluded.nome,
        foto_url = excluded.foto_url,
        nascimento = excluded.nascimento,
        nacionalidades = excluded.nacionalidades,
        posicao = excluded.posicao,
        posicao_detalhada = excluded.posicao_detalhada,
        time_atual_id = excluded.time_atual_id,
        atualizado_em = now()`,
    params: [JSON.stringify(jogadores)],
  };
}

function liberarQuemSaiu(timeId: string, jogadores: LinhaJogador[]): Consulta {
  return {
    text: `
      update jogador set time_atual_id = null, atualizado_em = now()
      where time_atual_id = $1 and not (id_tm = any($2::text[]))`,
    params: [timeId, jogadores.map((j) => j.id_tm)],
  };
}
