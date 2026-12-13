# Script de Automacao de Deploy VPS AutoSinistros
# Executa git push e aciona o script de build/restart na VPS via SSH

$VPS_USER = "root"
$VPS_HOST = "209.50.245.165"

Write-Host "======================================================" -ForegroundColor Cyan
Write-Host "     INICIANDO DEPLOY NA VPS - AUTOSINISTROS API      " -ForegroundColor Cyan
Write-Host "======================================================" -ForegroundColor Cyan

$gitStatus = git status --porcelain
if ($gitStatus) {
    Write-Host "`n[!] Ha arquivos modificados que ainda nao foram commitados:" -ForegroundColor Yellow
    git status -s
    $confirm = Read-Host "`nDeseja prosseguir mesmo assim? (S/N)"
    if ($confirm -ne 'S' -and $confirm -ne 's') {
        Write-Host "Deploy cancelado pelo usuario." -ForegroundColor Red
        exit 1
    }
}

Write-Host "`n[1/3] Enviando alteracoes para o repositorio remoto (git push origin main)..." -ForegroundColor Yellow
git push origin main
if ($LASTEXITCODE -ne 0) {
    Write-Host "Falha ao enviar alteracoes para o Git." -ForegroundColor Red
    exit 1
}

Write-Host "`n[2/3] Conectando via SSH a VPS ($VPS_HOST) e executando deploy..." -ForegroundColor Yellow
$remoteCommand = "chmod +x /opt/autosinistros/deploy.sh; /opt/autosinistros/deploy.sh"
ssh -o StrictHostKeyChecking=no "$VPS_USER@$VPS_HOST" $remoteCommand
if ($LASTEXITCODE -ne 0) {
    Write-Host "`nErro durante o deploy na VPS." -ForegroundColor Red
    exit 1
}

Write-Host "`n[3/3] Validando saude externa (https://api.autosinistros.com.br/health)..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "https://api.autosinistros.com.br/health" -Method Get -TimeoutSec 10
    Write-Host "API Online: $($health | ConvertTo-Json -Compress)" -ForegroundColor Green
} catch {
    Write-Host "Aviso: nao foi possivel consultar https://api.autosinistros.com.br/health ($($_.Exception.Message))" -ForegroundColor DarkYellow
}
