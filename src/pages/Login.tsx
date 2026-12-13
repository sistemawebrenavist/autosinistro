import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Lock, LogIn, User, UserPlus, X } from 'lucide-react';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { useBrand } from '@/contexts/BrandContext';
import { getFriendlyErrorMessage } from '@/services/api';

export function Login() {
  const { login } = useAuth();
  const { brand } = useBrand();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const turnstileSiteKey = import.meta.env.VITE_CLOUDFLARE_TURNSTILE_SITE_KEY || '';
  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileRef = useRef<TurnstileInstance | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    if (turnstileSiteKey && !turnstileToken) {
      toast.warning('Aguarde a conclusão da verificação de segurança do Cloudflare.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password, turnstileToken || undefined);
      toast.success(`Bem-vindo(a), ${user.name}!`);
      if (user.role === 'SUPER_ADMIN') {
        navigate('/admin/painel', { replace: true });
      } else if (user.role === 'WHITE_LABEL_ADMIN' || user.role === 'REFERRAL_PARTNER') {
        navigate('/parceiro/painel', { replace: true });
      } else {
        navigate('/cliente/painel', { replace: true });
      }
    } catch (error) {
      setTurnstileToken('');
      turnstileRef.current?.reset();
      toast.error(
        getFriendlyErrorMessage(
          error,
          'E-mail ou senha inválidos. Confira seus dados e tente novamente.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecoverySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryEmail.trim()) return;
    toast.success(
      'Se este e-mail estiver cadastrado, nossa equipe enviará as instruções de redefinição.'
    );
    setRecoveryEmail('');
    setForgotModalOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-white">
      {/* Coluna Esquerda — Formulário de Acesso */}
      <div className="flex w-full flex-col justify-between bg-white px-6 py-8 sm:px-10 lg:w-[440px] lg:shrink-0 xl:w-[480px]">
        <div className="mx-auto w-full max-w-sm">
          {/* Logo clicável voltando para Home */}
          <div className="border-b border-slate-200 pb-6">
            <Link to="/" className="inline-block" aria-label={`Voltar para ${brand.siteName}`}>
              <img
                src={brand.logoUrl}
                alt={brand.siteName}
                className="h-16 w-auto max-w-[300px] object-contain"
              />
            </Link>
          </div>

          <div className="mt-8">
            <h1 className="text-3xl font-extrabold tracking-tight text-brand-navy">
              Acesse sua conta
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Consulte relatórios, histórico de veículos e muito mais.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="email" className="sr-only">
                Login ou e-mail
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Login ou e-mail"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="sr-only">
                Senha
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Senha"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition-colors hover:text-brand-navy"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setForgotModalOpen(true)}
                className="text-sm font-medium text-brand-navy underline underline-offset-2 transition-colors hover:text-brand-red"
              >
                Esqueci minha senha
              </button>
            </div>

            {turnstileSiteKey && (
              <div className="flex justify-center pt-1">
                <Turnstile
                  ref={turnstileRef}
                  siteKey={turnstileSiteKey}
                  onSuccess={(token) => setTurnstileToken(token)}
                  onExpire={() => setTurnstileToken('')}
                  onError={() => setTurnstileToken('')}
                  options={{ theme: 'light', size: 'normal', action: 'login' }}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || (Boolean(turnstileSiteKey) && !turnstileToken)}
              className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-b from-[#d91734] to-[#b50e28] px-4 text-base font-bold text-white shadow-md shadow-brand-red/25 transition-all hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <LogIn className="h-5 w-5" aria-hidden="true" />
              )}
              <span>{submitting ? 'Entrando...' : 'Entrar'}</span>
            </button>
          </form>

          <div className="mt-8 text-center">
            <p className="text-sm text-slate-600">Ainda não tem uma conta?</p>
            <Link
              to="/cadastro"
              className="mt-3 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-brand-navy/80 bg-white px-5 text-sm font-bold text-brand-navy transition-colors hover:bg-brand-navy hover:text-white"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Criar conta grátis</span>
            </Link>
          </div>
        </div>

        <p className="mt-8 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} {brand.siteName} • Todos os direitos reservados
        </p>
      </div>

      {/* Coluna Direita — Foto Comercial em Tela Cheia */}
      <div className="relative hidden flex-1 overflow-hidden bg-slate-100 lg:block">
        <img
          src="/landing/login-dealership.jpg"
          alt="Atendimento comercial com relatório veicular AutoSinistros"
          className="h-full w-full object-cover object-center"
        />
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-white/40 to-transparent"
          aria-hidden="true"
        />
      </div>

      {/* Modal de Recuperação de Senha */}
      {forgotModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          onClick={() => setForgotModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-brand-navy">Recuperar senha</h2>
              <button
                type="button"
                onClick={() => setForgotModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1.5 text-sm text-slate-600">
              Informe o e-mail cadastrado na sua conta para receber orientações de redefinição de
              senha.
            </p>
            <form onSubmit={handleRecoverySubmit} className="mt-4 space-y-4">
              <input
                type="email"
                required
                value={recoveryEmail}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                placeholder="seu@email.com.br"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/15"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setForgotModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-navy px-4 py-2 text-xs font-bold text-white hover:bg-brand-navy-hover"
                >
                  Enviar instruções
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
