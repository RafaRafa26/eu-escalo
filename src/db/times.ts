import type { Banco } from "./banco";
import type { LinhaJogador } from "./linhas";

export type TimeComElenco = {
  time: {
    id_tm: string;
    nome: string;
    escudo_url: string | null;
    importado_em: Date;
    liga: { id_tm: string; nome: string; pais: string | null } | null;
  };
  jogadores: LinhaJogador[];
};

type LinhaTimeComLiga = {
  id_tm: string;
  nome: string;
  escudo_url: string | null;
  importado_em: Date;
  liga_id: string | null;
  liga_nome: string | null;
  liga_pais: string | null;
};

/** Time com liga e elenco real, ou null se o time ainda não foi importado. */
export async function buscarTimeComElenco(banco: Banco, timeId: string): Promise<TimeComElenco | null> {
  const [time] = await banco.consultar<LinhaTimeComLiga>({
    text: `
      select t.id_tm, t.nome, t.escudo_url, t.importado_em,
             l.id_tm as liga_id, l.nome as liga_nome, l.pais as liga_pais
      from time t
      left join liga l on l.id_tm = t.liga_id
      where t.id_tm = $1`,
    params: [timeId],
  });
  if (!time) return null;

  // nascimento::text devolve "AAAA-MM-DD" em qualquer driver (sem conversão de fuso para Date).
  const jogadores = await banco.consultar<LinhaJogador>({
    text: `
      select id_tm, nome, foto_url, nascimento::text as nascimento, nacionalidades,
             posicao, posicao_detalhada, time_atual_id
      from jogador
      where time_atual_id = $1
      order by array_position(array['GOL', 'DEF', 'MEI', 'ATA'], posicao) nulls last, nome`,
    params: [timeId],
  });

  return {
    time: {
      id_tm: time.id_tm,
      nome: time.nome,
      escudo_url: time.escudo_url,
      importado_em: time.importado_em,
      liga: time.liga_id ? { id_tm: time.liga_id, nome: time.liga_nome ?? time.liga_id, pais: time.liga_pais } : null,
    },
    jogadores,
  };
}

export type ResumoTime = {
  id_tm: string;
  nome: string;
  escudo_url: string | null;
  liga_nome: string | null;
  total_jogadores: number;
};

/** Times já importados, por nome. Só lê o banco: nenhuma chamada à fonte. */
export async function listarTimes(banco: Banco): Promise<ResumoTime[]> {
  return banco.consultar<ResumoTime>({
    text: `
      select t.id_tm, t.nome, t.escudo_url, l.nome as liga_nome, count(j.id_tm)::int as total_jogadores
      from time t
      left join liga l on l.id_tm = t.liga_id
      left join jogador j on j.time_atual_id = t.id_tm
      group by t.id_tm, l.nome
      order by t.nome`,
    params: [],
  });
}
