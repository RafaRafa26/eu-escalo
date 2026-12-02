-- 0001 — Controle de migrações + cache da fonte (liga, time, jogador)
--
-- Como aplicar: cole o arquivo inteiro no SQL Editor do Neon e execute.
-- Tudo roda numa transação: se algo falhar, nada é aplicado.
-- Para ver o que já foi aplicado:  select * from migracao order by versao;

begin;

-- Registro das migrações aplicadas. Cada arquivo termina inserindo a própria versão.
-- Aplicar o mesmo arquivo duas vezes falha (tabela ou versão já existe) e, pela
-- transação, nada muda.
create table migracao (
  versao      text primary key,
  aplicada_em timestamptz not null default now()
);

-- ---------- Cache da fonte (preenchido pela importação, só leitura no app) ----------
-- IDs são os do Transfermarkt, em texto: 'GB1', '11', '357662'.

create table liga (
  id_tm           text primary key,          -- ex.: 'GB1'
  nome            text not null,
  pais            text,
  temporada_atual text                       -- ano de início: '2026' = 2026/27
);

-- "time" é palavra-chave do SQL (tipo de dado), mas pode ser nome de tabela.
create table time (
  id_tm        text primary key,             -- ex.: '11'
  liga_id      text references liga (id_tm), -- vazio se a liga não for conhecida
  nome         text not null,
  escudo_url   text,
  importado_em timestamptz not null default now()
);

create table jogador (
  id_tm             text primary key,        -- ex.: '357662'
  nome              text not null,
  foto_url          text,
  nascimento        date,
  nacionalidades    text[] not null default '{}',  -- ordem da fonte; ex.: {England,Ireland}
  posicao           text check (posicao in ('GOL', 'DEF', 'MEI', 'ATA')),  -- vazio = sem grupo
  posicao_detalhada text,                    -- como veio da fonte: 'Centre-Back'
  time_atual_id     text references time (id_tm),
  atualizado_em     timestamptz not null default now()
);

-- A página do time lista os jogadores pelo time atual.
create index jogador_time_atual_idx on jogador (time_atual_id);

insert into migracao (versao) values ('0001');

commit;
