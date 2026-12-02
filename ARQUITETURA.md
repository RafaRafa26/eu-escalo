# Arquitetura — Eu Escalo

## O quê e para quem
App web pessoal para montar elencos de clubes e convocações de seleções a partir dos elencos reais, com dados do Transfermarkt. Cada elenco nasce como cópia do elenco real e a partir daí é livre: liberar, contratar e definir titulares e reservas, com desempenho na temporada e histórico de lesões para apoiar as escolhas. Uso exclusivo do Rafael, por diversão.

## Escopo
**Agora:** importar times e ligas sob demanda · criar elenco de clube (cópia do real) · liberar e contratar · titulares/reservas · estatísticas da temporada e lesões · convocar seleções por nacionalidade.
**Depois:** escalação visual em campo (formação 4-3-3 etc.) · link público para compartilhar com amigos.
**Talvez nunca:** simulação de partidas · login de outros usuários · finanças e salários · nota média dos jogadores (o Transfermarkt não tem; exigiria uma segunda fonte).

## Regras de negócio
1. Um jogador aparece no máximo **uma vez por elenco**. Pode estar em quantos elencos quiser.
2. Um elenco tem no máximo **30 jogadores** (titulares + reservas).
3. **No máximo 11 titulares**, sendo **exatamente 1 goleiro** entre eles quando houver 11.
4. Elenco com menos de 11 titulares ou sem goleiro titular **salva, mas fica marcado como "incompleto"**.
5. Elenco do tipo **seleção** só aceita jogadores da nacionalidade do elenco. *(Jogador com dupla nacionalidade: ver risco 5.)*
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

**Cache da fonte (só leitura no app, preenchido pela importação).** Os IDs do Transfermarkt são texto (`"GB1"`, `"11"`, `"433177"`):
- `liga` (id_tm, nome, país, temporada_atual)
- `time` (id_tm, liga_id, nome, escudo_url, importado_em)
- `jogador` (id_tm, nome, foto_url, nascimento, nacionalidades text[], posicao [GOL/DEF/MEI/ATA], posicao_detalhada, time_atual_id, atualizado_em)
- `estatistica_temporada` (jogador_id, temporada_id, jogos, minutos, gols, assistencias, bruto jsonb). A fonte entrega uma linha por temporada × competição × clube; guardar por competição ou somado é decidido na Fase 4.
- `afastamento` (jogador_id, tipo, inicio, fim, dias, jogos_perdidos)

**Seus elencos:**
- `elenco` (id, nome, tipo [clube|selecao], time_origem_id?, nacionalidade?, criado_em)
- `elenco_jogador` (elenco_id, jogador_id, papel [titular|reserva]), com PK composta (elenco_id, jogador_id), o que garante a regra 1 no banco

`bruto jsonb` guarda a resposta original da fonte. Se depois você quiser exibir um dado que não virou coluna, ele já está lá, sem buscar de novo.

## Decisões principais
| Decisão | Escolha | Porquê |
|---|---|---|
| Fonte de dados | Transfermarkt, via [transfermarkt-api](https://github.com/felipeall/transfermarkt-api) hospedado por nós | Todas as ligas do mundo (essencial para seleções), sem cota, com lesões e valor de mercado. O código pronto já trata bloqueios e erros da fonte |
| Hospedagem do transfermarkt-api | Fly.io, plano Free (US$ 5 de uso/mês), 1 máquina em IAD (Virgínia, EUA) que desliga quando ociosa | Única nuvem onde já vimos o Transfermarkt responder sem bloqueio; acorda em segundos (cabe no tempo limite da Vercel); o repo já traz `fly.toml`. Render dormiria por até minutos; Railway custaria US$ 5/mês |
| Scraping de HTML | Descartado | O próprio transfermarkt-api abandonou na v4.0.0: o site bloqueia IPs de nuvem, as estatísticas não vêm no HTML e o layout quebra o parser |
| Banco | Neon (Postgres), plano Free, região AWS US East | Só usamos o Postgres. O Neon religa sozinho em menos de 1 s depois de ocioso, enquanto o Supabase Free pausa o projeto após 7 dias sem uso. Sem API pública do banco, a segurança fica mais simples |
| Migrações | Arquivos SQL numerados em `migrations/`, aplicados à mão no SQL Editor do Neon, cada um numa transação e registrado na tabela `migracao` | Versionado no Git e sem dar à sessão uma credencial com acesso à conta. A tabela `migracao` mostra o que já foi aplicado |
| Elenco | Snapshot (cópia ao criar) | O elenco é a opinião do usuário, não espelho da realidade |
| Dados | Importação sob demanda + botão "atualizar" | Poucas requisições à fonte, o que reduz o risco de bloqueio; só busca o que você abre |
| Login | Nenhum por enquanto | Uso pessoal. Ver risco 2 antes do deploy |
| Regras de negócio | Funções puras em `src/domain/elenco.ts` + constraints no banco | Lugar único, testável, nunca dentro de componente de tela |
| Acesso à fonte | Só no servidor (Server Actions / Route Handlers) | O navegador nunca fala com a fonte; a URL do serviço fica em variável de ambiente |
| Importar | Só por clique ("Abrir time" é uma Server Action); páginas só leem o banco | Pré-carregamento de links do Next nunca dispara importação sem querer |
| Limite do serviço (2 req/3 s) | O cliente espera o `Retry-After` (até 5 s) e tenta de novo uma vez | Busca + perfil + elenco passam do limite; sem isso, "Abrir time" logo após buscar falhava |
| Proteção (risco 2) | HTTP Basic Auth com senha única em `APP_SENHA`, em `src/proxy.ts` e de novo dentro de cada Server Action | Sem tela de login; o Next 16 recomenda checar o acesso também nas ações. Sem `APP_SENHA`, produção fica fechada |
| Banco local de desenvolvimento | `DATABASE_URL=pglite:./.pglite` (Postgres embutido, migrações automáticas), recusado em produção | Rodar e testar sem o Neon; os testes usam o mesmo PGlite em memória |
| Jogador que saiu do time real | Fica com `time_atual_id` vazio, não é apagado | Pode estar nos seus elencos (regra 6) |

## Stack
Next.js (App Router) + Neon (Postgres) + Vercel. Serviço transfermarkt-api (Python/Docker) hospedado à parte no Fly.io, a partir de um fork em `RafaRafa26/transfermarkt-api`. Neon acessado só no servidor, pela connection string em `DATABASE_URL`, que nunca vai para o navegador nem para o Git (o Neon não expõe API pública do banco, então não há RLS a configurar). Testes de regras com Vitest.

Organização:
```
src/
  domain/        ← regras de negócio puras (elenco.ts) + testes
  transfermarkt/ ← cliente do transfermarkt-api e mapeamento resposta → tabelas
  db/            ← queries ao Neon (SQL com parâmetros)
  app/           ← telas e server actions (só orquestram, sem regra)
migrations/      ← mudanças no banco, em SQL numerado (0001_…, 0002_…)
scripts/         ← scripts avulsos (ex.: captura de fixtures)
```

## Riscos e questões em aberto
1. **Fonte não oficial:** a API JSON interna do Transfermarkt não é documentada e pode mudar ou bloquear, com mais chance a partir de IPs de nuvem. Mitigação: cache no banco, importação sob demanda, `bruto jsonb`, intervalo entre requisições e todo o acesso isolado em `src/transfermarkt/` (trocar de fonte mexe só ali).
2. **App sem login no ar:** qualquer pessoa com a URL poderia editar. Mitigação até existir compartilhamento: proteger o app inteiro com uma senha única em variável de ambiente (middleware) ou com a proteção por senha da Vercel.
3. **Seleções dependem de times importados:** só aparecem jogadores de times já importados. Por isso existe o "importar liga inteira" na Fase 5.
4. **Termos de uso:** a licença MIT do transfermarkt-api cobre o código, não os dados. Uso pessoal tem risco baixo; reavaliar antes da Fase 7 (link público).
5. **Dupla nacionalidade:** a fonte dá uma lista de nacionalidades (ex.: Argentina e Espanha). Decidir na Fase 5 se a regra 5 aceita qualquer nacionalidade da lista ou só a principal.
6. **Custo de uma importação:** cada chamada ao nosso serviço pode virar várias requisições ao Transfermarkt. Medir na Fase 0 e espaçar as importações em lote (ex.: liga inteira).
7. **Elenco real com mais de 30 jogadores (decisão pendente):** a regra 7 manda copiar o elenco real e a regra 2 limita a 30. Hoje a criação é recusada com mensagem quando o elenco real passa de 30.
8. **Limite do serviço na Fase 4:** estatísticas e lesões custam ~2 chamadas por jogador; com 2 req/3 s, um elenco leva ~1,5 min. Rever a proteção do serviço antes da Fase 4.
9. **Fly sem cartão:** o app no Fly roda com o crédito inicial de US$ 1; quando acabar, a importação para (o que já está no banco continua).

## Sequência de build

### Fase 0 — Validar a fonte de dados
**Objetivo:** saber exatamente o que a fonte entrega.
**Tarefas:** script `scripts/fase0.mjs` que chama a instância pública do transfermarkt-api respeitando o limite dela: lista de clubes da Premier League, elenco de um time e, para um jogador, perfil, estatísticas, lesões e carreira na seleção; salvar as respostas JSON como fixtures em `src/transfermarkt/__fixtures__/`; anotar formato, campos, mapeamento de posição e custo em requisições.
**Pronto quando:** as respostas estão salvas, o mapeamento de posição está definido e a cobertura de estatísticas e lesões está confirmada (riscos 1 e 6 medidos).

**Resultado (30/11/2026) — concluída.** Fixtures do Arsenal e do Declan Rice em `src/transfermarkt/__fixtures__/`; rodar de novo com `node scripts/fase0.mjs [time_id] [jogador_id]`.
- **Estatísticas:** vêm preenchidas para a carreira inteira (49 linhas para o Rice, 2015–2026), uma por temporada × competição × clube. A fonte calcula a partir das partidas, e só competições de clube entram. `seasonId` é o ano de início (`"2026"` = 2026/27). Existe linha com 0 jogos (relacionado e não jogou), o que deve ser filtrado ou somado na Fase 4.
- **Lesões:** vêm preenchidas (tipo, início, fim, dias, jogos perdidos), 15 por página, da mais recente para a mais antiga.
- **Seleção:** `/national_career` e o perfil (`nationalTeam`) dizem qual seleção o jogador **defende hoje**, o que é útil para o risco 5. No elenco do Arsenal, 11 de 24 jogadores têm dupla nacionalidade.
- **Elenco:** uma chamada traz nome, foto, posição detalhada, nascimento, nacionalidades, altura, pé, contrato e valor de mercado, sem campos vazios no teste.
- **Mapeamento de posição** (14 posições da fonte, pela categoria que a própria fonte define):

| Posição no Transfermarkt | Categoria da fonte | Nosso grupo |
|---|---|---|
| Goalkeeper | Goalkeeper | GOL |
| Sweeper, Centre-Back, Left-Back, Right-Back | Defender | DEF |
| Defensive, Central, Left, Right, Attacking Midfield | Midfielder | MEI |
| Left Winger, Right Winger, Second Striker, Centre-Forward | Striker | ATA |

- **Custo (risco 6):** 6 chamadas ao nosso serviço. Por trás, o serviço faz ao Transfermarkt: elenco = N + 3 requisições (N = jogadores; ele busca o histórico de transferências de cada um), lista de clubes da liga = 3, perfil = 2, estatísticas = 2, seleção = 2, lesões = 1. Importar uma liga de 20 times ≈ 600 requisições ao Transfermarkt, então precisa ser espaçada.
- **Bloqueio (risco 1):** a instância pública roda no Fly.io (nuvem) e respondeu sem bloqueio, um bom sinal. A confirmação definitiva vem na Fase 1, com a nossa instância.

### Fase 1 — Walking skeleton: um time real na tela, em produção
**Objetivo:** provar Next.js → transfermarkt-api → Neon → Vercel de ponta a ponta.
**Tarefas:** subir nossa instância do transfermarkt-api no Fly.io; criar projeto Next.js + Neon; tabelas `liga`, `time`, `jogador`; server action "importar time" (busca na fonte se não estiver no banco: perfil do clube + elenco = 2 chamadas, e a liga vem junto no perfil); página `/times/[id]` listando jogadores; deploy na Vercel com variáveis de ambiente e proteção por senha (risco 2).
**Pronto quando:** em produção, abrir um time pela primeira vez mostra o elenco real; recarregar a página **não** faz chamada à fonte (ver no log).

**Estado (02/12/2026):** código pronto e testado localmente (navegador automatizado: abrir o Arsenal faz 2 chamadas, recarregar faz 0). Falta o deploy na Vercel para fechar a fase.

### Fase 2 — Criar e editar elenco de clube
**Objetivo:** montar o primeiro elenco dos sonhos.
**Tarefas:** tabelas `elenco` e `elenco_jogador`; `src/domain/elenco.ts` com as regras 1–4 e 7 + testes; botão "criar elenco a partir deste time"; tela do elenco com titulares/reservas, liberar jogador e alternar papel; selo "incompleto".
**Pronto quando:** dá para criar um elenco, liberar 3 jogadores, definir 11 titulares com 1 goleiro, e as tentativas inválidas (31º jogador, 12º titular, 2º goleiro titular) são bloqueadas com mensagem. Testes das regras passando.

**Estado (02/12/2026):** código pronto, demonstrado localmente no navegador (criar, liberar 3, 11 titulares com 1 goleiro; 2º goleiro, 12º titular e 11º sem goleiro bloqueados com mensagem). O 31º jogador é bloqueado pela regra (testes), mas só terá tela na Fase 3 (Contratar). Falta aplicar a migração `0002` no Neon e conferir em produção; risco 7 aguarda decisão.

### Fase 3 — Contratar
**Objetivo:** trazer jogadores de qualquer time.
**Tarefas:** busca de jogadores no cache (nome, posição, time, nacionalidade); importar outro time direto da busca; adicionar ao elenco respeitando as regras.
**Pronto quando:** dá para contratar um jogador de outro time e de outra liga para um elenco, e o limite de 30 é respeitado.

### Fase 4 — Dados para decidir
**Objetivo:** ver quem merece ficar.
**Tarefas:** tabelas `estatistica_temporada` e `afastamento`; importar com o jogador; colunas de jogos/minutos/gols/assistências na tela do elenco; ficha do jogador com histórico de lesões; botão "atualizar dados" com data da última atualização.
**Pronto quando:** a tela do elenco permite ordenar por minutos ou gols, e a ficha mostra as lesões.

### Fase 5 — Seleções
**Objetivo:** convocar seleções.
**Tarefas:** elenco tipo `selecao` com nacionalidade; ação "importar liga inteira"; busca filtrada pela nacionalidade; regra 5 + teste (decidindo o risco 5).
**Pronto quando:** dá para convocar a seleção da Dinamarca só com dinamarqueses dos times importados, e adicionar um estrangeiro é bloqueado.

### Depois
- **Fase 6 — Escalação em campo:** formação e posição visual dos titulares.
- **Fase 7 — Compartilhar:** link público só de leitura por elenco (`/e/[slug]`), mantendo a edição protegida.
