# Eu Escalo

App pessoal para montar elencos de clubes e convocações de seleções a partir dos elencos reais (dados do Transfermarkt). A especificação completa está em [ARQUITETURA.md](ARQUITETURA.md).

## Rodar localmente

Requer Node 22 ou mais novo.

1. Instale as dependências:
   ```bash
   npm install
   ```
2. Copie `.env.example` para `.env.local` e preencha:
   - `TM_API_URL`: URL da nossa instância do transfermarkt-api no Fly.
   - `DATABASE_URL`: connection string do Neon, **ou** `pglite:./.pglite` para usar um Postgres local sem Neon (as migrações são aplicadas sozinhas).
   - `APP_SENHA`: opcional em desenvolvimento; obrigatória em produção.
3. Suba o app em http://localhost:3000:
   ```bash
   npm run dev
   ```

Outros comandos:

```bash
npm test         # testes (Vitest, com Postgres embutido)
npm run lint
npm run build
```

## Banco (Neon)

As mudanças de banco ficam em `migrations/`, numeradas. Para aplicar, cole cada arquivo novo no SQL Editor do Neon, em ordem. Para ver o que já foi aplicado:

```sql
select * from migracao order by versao;
```
