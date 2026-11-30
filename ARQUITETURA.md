# Arquitetura — Elenco dos Sonhos (nome provisório)

## O quê e para quem
App web pessoal para montar elencos de clubes e convocações de seleções a partir dos elencos reais das ligas cobertas pela Sportmonks. Cada elenco nasce como cópia do elenco real e a partir daí é livre: liberar, contratar e definir titulares e reservas, com desempenho na temporada e histórico de lesões para apoiar as escolhas. Uso exclusivo do Rafael, por diversão.

## Escopo
**Agora:** importar times e ligas sob demanda · criar elenco de clube (cópia do real) · liberar e contratar · titulares/reservas · estatísticas da temporada e lesões · convocar seleções por nacionalidade.
**Depois:** escalação visual em campo (formação 4-3-3 etc.) · link público para compartilhar com amigos.
**Talvez nunca:** simulação de partidas · login de outros usuários · finanças e salários.

## Regras de negócio
1. Um jogador aparece no máximo **uma vez por elenco**. Pode estar em quantos elencos quiser.
2. Um elenco tem no máximo **30 jogadores** (titulares + reservas).
3. **No máximo 11 titulares**, sendo **exatamente 1 goleiro** entre eles quando houver 11.
4. Elenco com menos de 11 titulares ou sem goleiro titular **salva, mas fica marcado como "incompleto"**.
5. Elenco do tipo **seleção** só aceita jogadores da nacionalidade do elenco.
6. O elenco guarda **quem** está nele (`jogador_id`), nunca uma cópia dos dados do jogador. Estatísticas e lesões sempre vêm do cache atualizado.
7. Criar elenco de clube = copiar a lista de jogadores atual do time real no momento da criação. Mudanças reais posteriores **não** afetam o elenco.

## Modelo de domínio

```mermaid
erDiagram
  LIGA ||--o{ TIME : tem
  TIME ||--o{ JOGADOR : "elenco real (time_atual_id)"
  JOGADOR ||--o{ ESTATISTICA_TEMPORADA : tem
  JOGADOR ||--o{ AFASTAMENTO : tem
  ELENCO ||--o{ ELENCO_JOGADOR : contém
  JOGADOR ||--o{ ELENCO_JOGADOR : "está em"
  TIME |o--o{ ELENCO : "origem (clube)"
```

**Cache da API (só leitura no app, preenchido pela importação):**
- `liga` (id_sportmonks, nome, país, temporada_atual_id)
- `time` (id_sportmonks, liga_id, nome, escudo_url, importado_em)
- `jogador` (id_sportmonks, nome, foto_url, nascimento, nacionalidade, posicao [GOL/DEF/MEI/ATA], time_atual_id, atualizado_em)
- `estatistica_temporada` (jogador_id, temporada_id, jogos, minutos, gols, assistencias, nota_media, bruto jsonb)
- `afastamento` (jogador_id, tipo, inicio, fim, jogos_perdidos)

**Seus elencos:**
- `elenco` (id, nome, tipo [clube|selecao], time_origem_id?, nacionalidade?, criado_em)
- `elenco_jogador` (elenco_id, jogador_id, papel [titular|reserva]), com PK composta (elenco_id, jogador_id), o que garante a regra 1 no banco

`bruto jsonb` guarda a resposta original da API. Se depois você quiser exibir um dado que não virou coluna, ele já está lá, sem gastar calls de novo.

## Decisões principais
| Decisão | Escolha | Porquê |
|---|---|---|
| Elenco | Snapshot (cópia ao criar) | O elenco é a opinião do usuário, não espelho da realidade |
| Dados | Importação sob demanda + botão "atualizar" | Economiza as 180 calls do plano grátis; só busca o que você abre |
| Login | Nenhum por enquanto | Uso pessoal. Ver risco 2 antes do deploy |
| Regras de negócio | Funções puras em `src/domain/elenco.ts` + constraints no banco | Lugar único, testável, nunca dentro de componente de tela |
| Chave da API | Só no servidor (Server Actions / Route Handlers) | Nunca exposta no navegador |

## Stack
Next.js (App Router) + Supabase (Postgres) + Vercel. Supabase acessado só no servidor; RLS ligado sem políticas para bloquear acesso anônimo direto. Testes de regras com Vitest.

Organização:
```
src/
  domain/        ← regras de negócio puras (elenco.ts) + testes
  sportmonks/    ← cliente da API e mapeamento resposta → tabelas
  db/            ← queries ao Supabase
  app/           ← telas e server actions (só orquestram, sem regra)
```

## Riscos e questões em aberto
1. **Cobertura do plano grátis:** confirmar se `statistics` e `sidelined` vêm preenchidos (Fase 0). Se `sidelined` vier vazio, lesões vão para "Depois".
2. **App sem login no ar:** qualquer pessoa com a URL poderia editar. Mitigação até existir compartilhamento: proteger o app inteiro com uma senha única em variável de ambiente (middleware) ou com a proteção por senha da Vercel.
3. **Seleções dependem de ligas importadas:** só aparecem jogadores de times já importados. Por isso existe o "importar liga inteira" na Fase 5.
4. **Mapeamento de posição:** a Sportmonks usa `position_id`. Confirmar a tabela de IDs → GOL/DEF/MEI/ATA na Fase 0.

## Sequência de build

### Fase 0 — Validar a fonte de dados
**Objetivo:** saber exatamente o que o plano grátis entrega.
**Tarefas:** no Postman, buscar o elenco de um time da Premier League (squads por time, com `include=player`); buscar um jogador com `include=statistics.details;sidelined;nationality;position`; anotar formato, campos e mapeamento de posição; salvar as respostas JSON como fixtures em `src/sportmonks/__fixtures__/`.
**Pronto quando:** as respostas estão salvas e os riscos 1 e 4 estão respondidos.

### Fase 1 — Walking skeleton: um time real na tela, em produção
**Objetivo:** provar Next.js → Sportmonks → Supabase → Vercel de ponta a ponta.
**Tarefas:** criar projeto Next.js + Supabase; tabelas `liga`, `time`, `jogador`; server action "importar time" (busca na API se não estiver no banco); página `/times/[id]` listando jogadores; deploy na Vercel com variáveis de ambiente e proteção por senha (risco 2).
**Pronto quando:** em produção, abrir um time pela primeira vez mostra o elenco real; recarregar a página **não** faz call na API (ver no log).

### Fase 2 — Criar e editar elenco de clube
**Objetivo:** montar o primeiro elenco dos sonhos.
**Tarefas:** tabelas `elenco` e `elenco_jogador`; `src/domain/elenco.ts` com as regras 1–4 e 7 + testes; botão "criar elenco a partir deste time"; tela do elenco com titulares/reservas, liberar jogador e alternar papel; selo "incompleto".
**Pronto quando:** dá para criar um elenco, liberar 3 jogadores, definir 11 titulares com 1 goleiro, e as tentativas inválidas (31º jogador, 12º titular, 2º goleiro titular) são bloqueadas com mensagem. Testes das regras passando.

### Fase 3 — Contratar
**Objetivo:** trazer jogadores de qualquer time.
**Tarefas:** busca de jogadores no cache (nome, posição, time, nacionalidade); importar outro time direto da busca; adicionar ao elenco respeitando as regras.
**Pronto quando:** dá para contratar um jogador de outro time e de outra liga para um elenco, e o limite de 30 é respeitado.

### Fase 4 — Dados para decidir
**Objetivo:** ver quem merece ficar.
**Tarefas:** tabelas `estatistica_temporada` e `afastamento`; importar com o jogador; colunas de jogos/minutos/gols/assistências/nota na tela do elenco; ficha do jogador com histórico de lesões; botão "atualizar dados" com data da última atualização.
**Pronto quando:** a tela do elenco permite ordenar por minutos ou nota, e a ficha mostra as lesões (ou a fase é ajustada conforme a Fase 0).

### Fase 5 — Seleções
**Objetivo:** convocar seleções.
**Tarefas:** elenco tipo `selecao` com nacionalidade; ação "importar liga inteira"; busca filtrada pela nacionalidade; regra 5 + teste.
**Pronto quando:** dá para convocar a seleção da Dinamarca só com dinamarqueses das ligas importadas, e adicionar um estrangeiro é bloqueado.

### Depois
- **Fase 6 — Escalação em campo:** formação e posição visual dos titulares.
- **Fase 7 — Compartilhar:** link público só de leitura por elenco (`/e/[slug]`), mantendo a edição protegida.
