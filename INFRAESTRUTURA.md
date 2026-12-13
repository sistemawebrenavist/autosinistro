# Documentação de Infraestrutura — AutoSinistros

> Diagnóstico coletado via SSH em `209.50.245.165` e arquitetura oficial de produção (VPS + PostgreSQL + OpenResty + Vercel).  
> **Nota de segurança:** Este documento não contém senhas, chaves privadas, tokens ou dados de negócio de outros projetos.

---

## 1. Visão Geral da Topologia

```mermaid
flowchart LR
    User["Usuários (Super Admin / Parceiros / White Labels)"]
    Vercel["Vercel (Frontend SPA)<br/>autosinistro.vercel.app<br/>autosinistros.com.br"]
    OpenResty["VPS 209.50.245.165<br/>OpenResty (:80 / :443)<br/>api.autosinistros.com.br"]
    API["Docker: autosinistros-api<br/>127.0.0.1:3003 (host mode)"]
    PG[("PostgreSQL 16.14 (:5432)<br/>DB: autosinistros_production<br/>User: autosinistros_user")]
    BrasilAPI["BrasilAPI<br/>CEP / CNPJ / Bancos / NCM"]

    User -->|HTTPS| Vercel
    Vercel -->|HTTPS /api/*| OpenResty
    OpenResty -->|Proxy Pass| API
    API -->|Prisma ORM| PG
    API -->|HTTPS| BrasilAPI
```

---

## 2. Inventário da VPS (`209.50.245.165`)

### 2.1 Sistema Operacional e Recursos de Hardware

| Recurso | Especificação / Estado Atual | Avaliação |
|---|---|---|
| **Sistema Operacional** | Ubuntu `24.04.4 LTS` | Atualizado (LTS) |
| **CPU** | `16 vCPUs` (uso atual dos containers < 2%) | Excelente folga |
| **Memória RAM** | `62 GiB` total (`19 GiB` usada, `43 GiB` disponível, Swap `0 B`) | Excelente folga |
| **Disco (`/dev/sda2`)** | `493 GB` total — **`437 GB` usados (`93%`)**, **`36 GB` livres** | **ALERTA CRÍTICO** |
| **Docker / Compose** | Docker `29.6.2` / Docker Compose `v5.3.1` | Atualizado |
| **PostgreSQL** | PostgreSQL `16.14` (serviço nativo `systemd: active`) | Estável |

### 2.2 Containers Docker Ativos

| Container | Imagem | Porta | Memória | Status |
|---|---|---|---|---|
| `ic-openresty-H2ty` | `icontainer/openresty:1.29.2.3` | `80`, `443` | ~57 MiB | Ativo (4 meses) |
| `infosinistros-api` | `infosinistros-infosinistros-api` | `3001` | ~208 MiB | Healthy |
| `infosinistros-redis` | `redis:alpine` | `6379` | ~357 MiB | Ativo |
| `renacred-api` | `server-renacred-api` | `3002` | ~54 MiB | Healthy |
| **`autosinistros-api`** *(planejado)* | `server-autosinistros-api` | **`3003` (LIVRE)** | — | A implantar |

### 2.3 Mapa de Portas e Diretórios na VPS

| Componente | Local / Porta | Observação |
|---|---|---|
| **OpenResty (Reverse Proxy)** | `:80`, `:443` | Configs em `/etc/icontainer/apps/openresty/openresty/conf/conf.d/` |
| **AutoSinistros API (Docker)** | `:3003` (`network_mode: host`) | Diretório `/opt/autosinistros` (isolado de `/opt/renacred` e `/opt/infosinistros`) |
| **PostgreSQL 16.14** | `:5432` | Banco dedicado: **`autosinistros_production`** / Role: **`autosinistros_user`** |
| **OpenResty Vhost AutoSinistros** | `api.autosinistros.com.br.conf` | Encaminha para `http://127.0.0.1:3003` (timeout `120s`, `50M`) |

### 2.4 Bancos PostgreSQL Existentes (Apenas Tamanho)

| Banco de Dados | Tamanho Atual |
|---|---|
| `infosinistros_production` | `424 GB` *(responsável por ~86% do disco total)* |
| `renacred_production` | `135 MB` |
| `postgres` | `7,5 MB` |
| **`autosinistros_production`** *(novo)* | A criar (isolado) |

---

## 3. Pontos de Atenção e Recomendações de Infraestrutura

> [!CAUTION]
> **1. Disco em 93% (`36 GB` livres em `/dev/sda2`):**
> O banco `infosinistros_production` consome `424 GB` de `493 GB`. Embora o **AutoSinistros** inicialmente ocupe poucos megabytes, builds Docker acumulam cache de camadas e logs. Recomenda-se:
> - Limpar imagens Docker antigas periodicamente (`docker image prune -f`);
> - Configurar rotação de logs no Docker (`max-size: 10m`, `max-file: 3`);
> - Planejar expansão de disco ou arquivamento/particionamento na VPS antes de atingir 95%.

> [!WARNING]
> **2. Portas `5432` (PostgreSQL) e `6379` (Redis) ouvindo em `0.0.0.0`:**
> Ambas estão em bind global (`0.0.0.0` / `::`). Certifique-se de que o firewall externo/UFW bloqueie acesso público às portas `5432`, `6379`, `3001`, `3002` e `3003`, deixando apenas `22`, `80` e `443` abertos para a internet.

> [!IMPORTANT]
> **3. DNS e SSL de `api.autosinistros.com.br` ainda não apontados:**
> - Criar registro DNS **`A`**: `api.autosinistros.com.br` → `209.50.245.165` (ou via Cloudflare Proxy com SSL Full/Strict).
> - Emitir certificado SSL válido para `api.autosinistros.com.br` (ou via Let's Encrypt / Cloudflare Origin Certificate) e atualizar os caminhos `ssl_certificate` e `ssl_certificate_key` em [nginx-autosinistros.conf](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/Autosinistro/nginx-autosinistros.conf).

---

## 4. Hospedagem do Frontend (Vercel)

- **Projeto:** `autosinistro` (`autosinistro.vercel.app`)
- **Repositório Git:** `https://github.com/sistemawebrenavist/autosinistro.git` (branch `main`)
- **Build & Output:**
  - Root Directory: `.` (raiz)
  - Framework: `Vite`
  - Build Command: `npm run build`
  - Output Directory: `dist`
  - SPA Rewrites: [vercel.json](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/Autosinistro/vercel.json)
- **Variável de Ambiente (Tipo: Configuração):**
  - `VITE_API_URL=https://api.autosinistros.com.br`
- **Domínios White Label:** adicionar domínios personalizados em *Vercel → Settings → Domains*; o frontend identifica a marca/cores automaticamente via `GET /api/public/brand`.

---

## 5. Runbook de Provisionamento Inicial na VPS

1. **Criar usuário e banco isolado no PostgreSQL:**
   ```sql
   CREATE USER autosinistros_user WITH PASSWORD '<SENHA_FORTE_GERADA>';
   CREATE DATABASE autosinistros_production OWNER autosinistros_user ENCODING 'UTF8';
   GRANT ALL PRIVILEGES ON DATABASE autosinistros_production TO autosinistros_user;
   ```
2. **Clonar o repositório em `/opt/autosinistros`:**
   ```bash
   git clone https://github.com/sistemawebrenavist/autosinistro.git /opt/autosinistros
   ```
3. **Criar `/opt/autosinistros/server/.env`** baseado em [server/.env.example](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/Autosinistro/server/.env.example) com `NODE_ENV=production`, `PORT=3003`, `DATABASE_URL`, `JWT_SECRET` e `JWT_EXPIRES_IN=12h`.
4. **Executar o deploy:**
   ```bash
   chmod +x /opt/autosinistros/deploy.sh
   /opt/autosinistros/deploy.sh
   ```
5. **Inserir manualmente o primeiro Super Administrador via SQL** seguindo [server/docs/insert-superadmin.sql.example](file:///c:/Users/Henrique%20-%20PC/Desktop/Projetos%20Dev/Autosinistro/server/docs/insert-superadmin.sql.example).
6. **Validar saúde:**
   ```bash
   curl -s http://127.0.0.1:3003/health
   ```
