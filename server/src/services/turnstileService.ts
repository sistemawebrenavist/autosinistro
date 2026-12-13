import { env } from '../config/env';
import { logger } from '../utils/logger';

interface SiteverifyResponse {
  success: boolean;
  action?: string;
  hostname?: string;
  'error-codes'?: string[];
}

/**
 * Valida o token do Cloudflare Turnstile no servidor (siteverify).
 * Fail-closed quando TURNSTILE_SECRET_KEY estiver configurada no ambiente.
 */
export async function verifyTurnstileToken(params: {
  token?: string | null;
  expectedAction: 'login' | 'register';
  remoteIp?: string | null;
}): Promise<void> {
  if (!env.TURNSTILE_SECRET_KEY) {
    return;
  }

  const token = typeof params.token === 'string' ? params.token.trim() : '';
  if (!token || token.length > 2048) {
    throw Object.assign(
      new Error('Confirme a verificação de segurança do Cloudflare antes de continuar.'),
      { status: 403 }
    );
  }

  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token,
  });
  if (params.remoteIp) {
    body.set('remoteip', params.remoteIp);
  }

  let data: SiteverifyResponse;
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10000),
      body,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    data = (await response.json()) as SiteverifyResponse;
  } catch (err) {
    logger.error(`[TURNSTILE] Falha na comunicação com siteverify: ${(err as Error).message}`);
    throw Object.assign(
      new Error('Não foi possível validar a verificação de segurança. Tente novamente.'),
      { status: 403 }
    );
  }

  if (!data.success) {
    logger.warn(`[TURNSTILE] Rejeitado: ${(data['error-codes'] || []).join(', ')}`);
    throw Object.assign(
      new Error('Verificação de segurança expirada ou inválida. Tente novamente.'),
      { status: 403 }
    );
  }

  if (data.action && data.action !== params.expectedAction) {
    logger.warn(`[TURNSTILE] Action divergente: esperado=${params.expectedAction} recebido=${data.action}`);
    throw Object.assign(new Error('Verificação de segurança inválida para esta operação.'), {
      status: 403,
    });
  }

  if (env.TURNSTILE_ALLOWED_HOSTNAMES) {
    const allowed = new Set(
      env.TURNSTILE_ALLOWED_HOSTNAMES.split(',')
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean)
    );
    if (allowed.size > 0 && (!data.hostname || !allowed.has(data.hostname.toLowerCase()))) {
      logger.warn(`[TURNSTILE] Hostname não autorizado: ${data.hostname}`);
      throw Object.assign(new Error('Origem da verificação de segurança não autorizada.'), {
        status: 403,
      });
    }
  }
}
