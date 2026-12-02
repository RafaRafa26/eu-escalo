-- 0002 — Seus elencos (elenco e elenco_jogador)
--
-- Como aplicar: cole o arquivo inteiro no SQL Editor do Neon e execute.
-- Tudo roda numa transação: se algo falhar, nada é aplicado.

begin;

create table elenco (
  id             bigint generated always as identity primary key,
  nome           text not null check (length(trim(nome)) > 0),
  tipo           text not null check (tipo in ('clube', 'selecao')),
  time_origem_id text references time (id_tm),   -- clube: o time real copiado (regra 7)
  nacionalidade  text,                            -- seleção: o país convocado (regra 5)
  criado_em      timestamptz not null default now(),
  -- seleção sempre tem nacionalidade; clube nunca tem
  check ((tipo = 'selecao') = (nacionalidade is not null))
);

-- Regra 6: o elenco guarda só QUEM está nele; os dados do jogador vêm do cache.
create table elenco_jogador (
  elenco_id  bigint not null references elenco (id) on delete cascade,
  jogador_id text not null references jogador (id_tm),
  papel      text not null check (papel in ('titular', 'reserva')),
  primary key (elenco_id, jogador_id)             -- regra 1: no máximo uma vez por elenco
);

-- "Em quais elencos este jogador está?" (ficha do jogador, fases seguintes)
create index elenco_jogador_jogador_idx on elenco_jogador (jogador_id);

insert into migracao (versao) values ('0002');

commit;
