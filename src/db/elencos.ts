import type { Papel } from "@/domain/elenco";
import type { Banco } from "./banco";
import type { LinhaJogador } from "./linhas";

export type TipoElenco = "clube" | "selecao";

export type MembroComDados = LinhaJogador & { papel: Papel };

export type ElencoComMembros = {
  elenco: {
    id: number;
    nome: string;
    tipo: TipoElenco;
    nacionalidade: string | null;
    criado_em: Date;
    time_origem: { id_tm: string; nome: string; escudo_url: string | null } | null;
  };
  membros: MembroComDados[];
};

export type ResumoElenco = {
  id: number;
  nome: string;
  tipo: TipoElenco;
  time_origem_nome: string | null;
  escudo_url: string | null;
  total_jogadores: number;
  titulares: number;
  goleiros_titulares: number;
};

/** Cria o elenco e seus membros num único comando; devolve o id do elenco. */
export async function criarElenco(
  banco: Banco,
  dados: { nome: string; tipo: TipoElenco; time_origem_id: string | null; nacionalidade: string | null },
  membros: { jogadorId: string; papel: Papel }[],
): Promise<number> {
  // CTEs que modificam dados: o insert dos membros usa o id gerado no primeiro insert.
  const [{ id }] = await banco.consultar<{ id: number }>({
    text: `
      with novo as (
        insert into elenco (nome, tipo, time_origem_id, nacionalidade)
        values ($1, $2, $3, $4)
        returning id
      ), membros as (
        insert into elenco_jogador (elenco_id, jogador_id, papel)
        select novo.id, m."jogadorId", m.papel
        from novo cross join jsonb_to_recordset($5::jsonb) as m("jogadorId" text, papel text)
      )
      select id::int as id from novo`,
    params: [dados.nome.trim(), dados.tipo, dados.time_origem_id, dados.nacionalidade, JSON.stringify(membros)],
  });
  return id;
}

export async function buscarElenco(banco: Banco, id: number): Promise<ElencoComMembros | null> {
  const [linha] = await banco.consultar<{
    id: number;
    nome: string;
    tipo: TipoElenco;
    nacionalidade: string | null;
    criado_em: Date;
    time_id: string | null;
    time_nome: string | null;
    time_escudo: string | null;
  }>({
    text: `
      select e.id::int as id, e.nome, e.tipo, e.nacionalidade, e.criado_em,
             t.id_tm as time_id, t.nome as time_nome, t.escudo_url as time_escudo
      from elenco e
      left join time t on t.id_tm = e.time_origem_id
      where e.id = $1`,
    params: [id],
  });
  if (!linha) return null;

  const membros = await banco.consultar<MembroComDados>({
    text: `
      select j.id_tm, j.nome, j.foto_url, j.nascimento::text as nascimento, j.nacionalidades,
             j.posicao, j.posicao_detalhada, j.time_atual_id, ej.papel
      from elenco_jogador ej
      join jogador j on j.id_tm = ej.jogador_id
      where ej.elenco_id = $1
      order by ej.papel = 'reserva', array_position(array['GOL', 'DEF', 'MEI', 'ATA'], j.posicao) nulls last, j.nome`,
    params: [id],
  });

  return {
    elenco: {
      id: linha.id,
      nome: linha.nome,
      tipo: linha.tipo,
      nacionalidade: linha.nacionalidade,
      criado_em: linha.criado_em,
      time_origem: linha.time_id
        ? { id_tm: linha.time_id, nome: linha.time_nome ?? linha.time_id, escudo_url: linha.time_escudo }
        : null,
    },
    membros,
  };
}

export async function listarElencos(banco: Banco): Promise<ResumoElenco[]> {
  return banco.consultar<ResumoElenco>({
    text: `
      select e.id::int as id, e.nome, e.tipo, t.nome as time_origem_nome, t.escudo_url,
             count(ej.jogador_id)::int as total_jogadores,
             count(*) filter (where ej.papel = 'titular')::int as titulares,
             count(*) filter (where ej.papel = 'titular' and j.posicao = 'GOL')::int as goleiros_titulares
      from elenco e
      left join time t on t.id_tm = e.time_origem_id
      left join elenco_jogador ej on ej.elenco_id = e.id
      left join jogador j on j.id_tm = ej.jogador_id
      group by e.id, t.nome, t.escudo_url
      order by e.criado_em desc`,
    params: [],
  });
}

export async function adicionarMembro(banco: Banco, elencoId: number, jogadorId: string, papel: Papel): Promise<void> {
  await banco.consultar({
    text: "insert into elenco_jogador (elenco_id, jogador_id, papel) values ($1, $2, $3)",
    params: [elencoId, jogadorId, papel],
  });
}

export async function atualizarPapel(banco: Banco, elencoId: number, jogadorId: string, papel: Papel): Promise<void> {
  await banco.consultar({
    text: "update elenco_jogador set papel = $3 where elenco_id = $1 and jogador_id = $2",
    params: [elencoId, jogadorId, papel],
  });
}

export async function removerMembro(banco: Banco, elencoId: number, jogadorId: string): Promise<void> {
  await banco.consultar({
    text: "delete from elenco_jogador where elenco_id = $1 and jogador_id = $2",
    params: [elencoId, jogadorId],
  });
}

export async function excluirElenco(banco: Banco, elencoId: number): Promise<void> {
  await banco.consultar({ text: "delete from elenco where id = $1", params: [elencoId] });
}
