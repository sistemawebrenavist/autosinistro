#!/usr/bin/env bash
# ==============================================================================
# Script Oficial de Deploy na VPS - AutoSinistros API
# Executado na VPS em: /opt/autosinistros/deploy.sh
# ==============================================================================

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${BLUE}======================================================${NC}"
echo -e "${BLUE}   AUTOSINISTROS - INICIANDO DEPLOY NA VPS            ${NC}"
echo -e "${BLUE}======================================================${NC}"
echo -e "Data/Hora: $(date '+%Y-%m-%d %H:%M:%S')"

APP_DIR="/opt/autosinistros"
SERVER_DIR="/opt/autosinistros/server"
NGINX_CONF_DEST="/etc/icontainer/apps/openresty/openresty/conf/conf.d/api.autosinistros.com.br.conf"

cd "$APP_DIR"

echo -e "\n${YELLOW}[1/6] Atualizando código-fonte via Git...${NC}"
git fetch origin main
git reset --hard origin/main
CURRENT_COMMIT=$(git log -1 --oneline)
echo -e "${GREEN}✓ Código atualizado para: ${CURRENT_COMMIT}${NC}"

echo -e "\n${YELLOW}[2/6] Verificando configuração do OpenResty...${NC}"
if [ -f "$APP_DIR/nginx-autosinistros.conf" ]; then
    cp "$APP_DIR/nginx-autosinistros.conf" "$NGINX_CONF_DEST"
    docker exec ic-openresty-H2ty openresty -t
    docker exec ic-openresty-H2ty openresty -s reload
    echo -e "${GREEN}✓ OpenResty recarregado com sucesso.${NC}"
else
    echo -e "${YELLOW}! nginx-autosinistros.conf não encontrado, mantendo configuração atual.${NC}"
fi

echo -e "\n${YELLOW}[3/6] Reconstruindo imagem Docker (autosinistros-api)...${NC}"
cd "$SERVER_DIR"

if [ ! -f "$SERVER_DIR/.env" ]; then
    echo -e "${RED}ERRO: Arquivo $SERVER_DIR/.env não encontrado! Configure as variáveis antes de continuar.${NC}"
    exit 1
fi

docker compose build
echo -e "${GREEN}✓ Imagem Docker compilada com sucesso.${NC}"

echo -e "\n${YELLOW}[4/6] Reiniciando container autosinistros-api (:3003)...${NC}"
docker rm -f autosinistros-api 2>/dev/null || true
docker compose -p autosinistros up -d --force-recreate
echo -e "${GREEN}✓ Container iniciado.${NC}"

echo -e "\n${YELLOW}[5/6] Aplicando migrações Prisma no banco autosinistros_production...${NC}"
docker exec autosinistros-api npx prisma migrate deploy
echo -e "${GREEN}✓ Migrações aplicadas.${NC}"

echo -e "\n${YELLOW}[6/6] Validando saúde da API...${NC}"
sleep 3

HEALTH_RESPONSE=$(curl -s http://127.0.0.1:3003/health || echo "FAIL")

if [[ "$HEALTH_RESPONSE" == *"online"* ]]; then
    echo -e "${GREEN}✓ Healthcheck OK: ${HEALTH_RESPONSE}${NC}"
    docker ps | grep autosinistros-api
    exit 0
else
    echo -e "${RED}✗ Falha no Healthcheck. Resposta: ${HEALTH_RESPONSE}${NC}"
    docker logs --tail 30 autosinistros-api
    exit 1
fi
