# VoxCFO — Gestão Financeira & Operacional por Voz

Aplicativo web responsivo (**Mobile-First PWA**) em Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion, Supabase e Google Gemini (`gemini-2.5-flash`), focado em empresários ocupados que precisam registrar finanças, contas e demandas falando naturalmente.

## Recursos Principais

- **Botão Central de Voz (Dock Fixo):** Gravação com pulso e ondas sonoras animadas via Web Speech API (`pt-BR`) com fallback automático para envio de áudio (`MediaRecorder`) direto ao Gemini.
- **Processamento Multi-Intenção (`/api/processar-voz`):** Interpreta múltiplas ações na mesma frase e classifica em `receita`, `despesa`, `conta_pagar` e `demanda`, inferindo valor em BRL, categoria, status, forma de pagamento e datas relativas ("hoje", "amanhã", "sexta-feira", "dia 10").
- **Drawer de Confirmação Rápida:** Bottom-sheet com edição manual inline de cada card antes de salvar em 1 clique.
- **Dashboard Executivo:** Saldo em caixa, a pagar (7 dias), a receber, lucro líquido do mês, banner de urgência com baixa em 1 toque e gráfico minimalista dos últimos 30 dias.
- **Módulos Completos:** Fluxo de Caixa (com filtros rápidos + entrada manual), Contas a Pagar & Custos (Fixos vs. Variáveis) e Demandas & Pendências.
- **Pergunte ao Caixa (`/api/consultar-caixa`):** Consultas financeiras por voz respondidas em um card objetivo com os números exatos.

## Como Executar

1. Instale as dependências:
   ```bash
   npm install
   ```

2. Configure as variáveis de ambiente copiando `.env.example` para `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   - `GEMINI_API_KEY`: chave do Google AI Studio para extração e consulta com `gemini-2.5-flash`.
   - `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`: credenciais do seu projeto Supabase.
   - *(Opcional)* Sem essas chaves, o app inicia automaticamente em **Modo Demo Local** (com persistência em `localStorage` e parser local em PT-BR).

3. Aplique o schema no Supabase executando o arquivo [`supabase/schema.sql`](supabase/schema.sql) no **SQL Editor** do painel Supabase (inclui tabelas `profiles`, `transacoes`, `demandas`, trigger de perfil e políticas **RLS**).

4. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
