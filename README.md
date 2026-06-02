# 🏆 Race Calendar 2026 — Douglas & Júlia

Aplicação full-stack com Next.js + Supabase + Vercel.

---

## 📋 Stack

| Camada | Tecnologia |
|--------|-----------|
| Frontend | Next.js 14 (App Router) |
| Backend | Next.js API Routes |
| Banco de dados | Supabase (PostgreSQL) |
| Auth | JWT via cookie httpOnly |
| Deploy | Vercel |

---

## 🚀 Deploy: Passo a Passo

### 1. Criar projeto no Supabase

1. Acesse https://supabase.com e crie uma conta gratuita
2. Clique em **New project**
3. Dê o nome `racecal`, escolha a senha do banco, região **South America (São Paulo)**
4. Aguarde o projeto ser criado (~2 min)

### 2. Executar o schema SQL

1. No painel Supabase, clique em **SQL Editor** → **New query**
2. Cole o conteúdo de `supabase-schema.sql` e clique **Run**
3. Isso criará todas as tabelas e inserirá os dados iniciais (sem senhas ainda)

### 3. Gerar os hashes de senha

1. No Supabase, vá em **Settings → API** e copie:
   - `Project URL` → será `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → será `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role secret` → será `SUPABASE_SERVICE_ROLE_KEY`

2. Crie um arquivo `.env.local` na raiz do projeto:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...
JWT_SECRET=escolha-uma-string-aleatoria-longa-aqui-min32chars
```

3. Rode localmente: `npm install && npm run dev`

4. Acesse `http://localhost:3000/api/auth/hash?pw=20031991` → copie o hash gerado para Douglas
5. Acesse `http://localhost:3000/api/auth/hash?pw=02071997` → copie o hash para Julia

6. No SQL Editor do Supabase, atualize os usuários:
```sql
UPDATE users SET password_hash = 'HASH_DOUGLAS_AQUI' WHERE username = 'douglas';
UPDATE users SET password_hash = 'HASH_JULIA_AQUI'   WHERE username = 'julia';
```

> ⚠️ As senhas NÃO ficam no código. Apenas os hashes bcrypt ficam no banco.

### 4. Deploy no Vercel

1. Faça push do projeto para um repositório GitHub
2. Acesse https://vercel.com → **New Project** → importe o repositório
3. Em **Environment Variables**, adicione:

| Key | Value |
|-----|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | sua URL do Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | sua anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | sua service role key |
| `JWT_SECRET` | string aleatória longa (min 32 chars) |

4. Clique **Deploy** — pronto! 🎉

---

## 🗄️ Tabelas do Banco

### `users`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID | PK |
| username | TEXT | Login único |
| password_hash | TEXT | Hash bcrypt |
| display_name | TEXT | Nome exibido |
| color | TEXT | Cor no UI |

### `categories`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID | PK |
| name | TEXT | Nome da categoria |
| slug | TEXT | Identificador único |
| icon | TEXT | Emoji |
| color | TEXT | Cor hex |
| created_by | UUID | FK users |

### `events`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID | PK |
| name | TEXT | Nome do evento |
| date | DATE | Data |
| time | TIME | Horário (opcional) |
| who | TEXT | julia/douglas/both |
| category_id | UUID | FK categories |
| distance | TEXT | Ex: 5km, 70.3mi |
| location | TEXT | Local |
| goal | TEXT | Meta/objetivo |
| notes | TEXT | Notas livres |
| highlight | BOOL | Destaque |
| active | BOOL | Soft delete |
| created_by / updated_by | UUID | FK users |

### `vacations`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID | PK |
| title | TEXT | Título |
| who | TEXT | julia/douglas/both |
| start_date / end_date | DATE | Período |
| destination | TEXT | Destino |
| color | TEXT | Cor no calendário |
| created_by / updated_by | UUID | FK users |

### `event_logs`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| id | UUID | PK |
| table_name | TEXT | Tabela alterada |
| record_id | UUID | ID do registro |
| action | TEXT | INSERT/UPDATE/DELETE |
| old_data / new_data | JSONB | Estado antes/depois |
| changed_by | UUID | FK users |
| changed_at | TIMESTAMPTZ | Timestamp |

---

## 🔐 Segurança

- Senhas nunca ficam no código — apenas hashes bcrypt (salt rounds: 12)
- JWT com expiração de 7 dias em cookie `httpOnly; Secure; SameSite=lax`
- `SUPABASE_SERVICE_ROLE_KEY` nunca exposta ao cliente
- Todas as mutations exigem sessão válida
- Soft delete em eventos/férias (coluna `active`)

---

## 👥 Usuários padrão

| Usuário | Senha | Cor |
|---------|-------|-----|
| douglas | 20031991 | `#38bdf8` (azul) |
| julia | 02071997 | `#f97068` (vermelho) |

---

## 📁 Estrutura do projeto

```
racecal/
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── route.ts        # POST login
│   │   │   ├── me/route.ts     # GET session, DELETE logout
│   │   │   └── hash/route.ts   # GET gerar hash (setup only)
│   │   ├── events/
│   │   │   ├── route.ts        # GET list, POST create
│   │   │   └── [id]/route.ts   # PATCH update, DELETE remove
│   │   ├── categories/
│   │   │   ├── route.ts
│   │   │   └── [id]/route.ts
│   │   ├── vacations/
│   │   │   ├── route.ts
│   │   │   └── [id]/route.ts
│   │   └── logs/route.ts
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── CalendarApp.tsx         # Client component principal
│   └── CalendarApp.module.css
├── lib/
│   ├── supabase.ts             # Supabase client
│   ├── auth.ts                 # JWT session
│   └── logger.ts              # Log helper
├── supabase-schema.sql         # Schema completo
├── .env.local                  # NÃO commitar!
└── README.md
```
