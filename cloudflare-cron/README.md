# Cloudflare Cron Trigger — Ranking FIC Dev IA

Este Cloudflare Worker dispara o workflow `.github/workflows/atualizar-ranking.yml` via API (`workflow_dispatch`) exatamente no horário agendado, evitando os atrasos da fila nativa `on: schedule` do GitHub Actions.

## Agendamento configurado

- **Expressão cron (UTC):** `0 22 * * 1-5`
- **Horário local equivalente:** Segunda a Sexta, às **18h00 (UTC-4)** / **19h00 (Horário de Brasília)**

## Configuração obrigatória do secret `GITHUB_TOKEN`

O Worker precisa de um token do GitHub salvo como **Secret** (nunca no código-fonte):

1. No GitHub, acesse **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Configure:
   - **Repository access:** `Only select repositories` → selecione `erickrodricosta/RankingFicDevIA`.
   - **Repository permissions:** `Actions` → **Read and write**.
3. Copie o token gerado.
4. No painel da Cloudflare, acesse **Workers & Pages → `ranking-fic-dev-ia-cron` → Settings → Variables and Secrets → Add**:
   - **Type:** `Secret`
   - **Variable name:** `GITHUB_TOKEN`
   - **Value:** cole o token gerado.
   - Salve/faça o deploy da configuração.

## Como testar imediatamente

1. No painel da Cloudflare, abra o Worker **`ranking-fic-dev-ia-cron`**.
2. Acesse **Settings → Trigger Events** (ou na aba de **Triggers / Cron Triggers**) e clique em **Trigger Cron Event**.
3. Verifique:
   - Os logs estruturados na aba **Observability / Logs** do Worker (`workflow_dispatch_triggered`).
   - A execução imediata na aba **Actions** do repositório no GitHub.
