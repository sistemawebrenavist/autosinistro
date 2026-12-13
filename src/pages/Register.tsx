import React, { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import {
  Building2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  Search,
  Tag,
  User,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, AUTH_TOKEN_KEY, getFriendlyErrorMessage } from '@/services/api';
import { useAuth, AuthUser } from '@/contexts/AuthContext';
import { useBrand } from '@/contexts/BrandContext';
import {
  isValidCnpj,
  isValidCpf,
  maskCnpj,
  maskCpf,
  maskPhone,
  onlyDigits,
} from '@/utils/masks';

export function Register() {
  const { brand } = useBrand();
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [personType, setPersonType] = useState<'PF' | 'PJ'>('PF');
  const [document, setDocument] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [referralCode, setReferralCode] = useState(
    searchParams.get('cupom') || searchParams.get('ref') || ''
  );
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [loadingCnpj, setLoadingCnpj] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const turnstileSiteKey = import.meta.env.VITE_CLOUDFLARE_TURNSTILE_SITE_KEY || '';
  const [turnstileToken, setTurnstileToken] = useState('');
  const turnstileRef = useRef<TurnstileInstance | null>(null);

  const handleLookupCnpj = async () => {
    const digits = onlyDigits(document);
    if (!isValidCnpj(digits)) {
      toast.warning('Informe um CNPJ válido antes de consultar.');
      return;
    }
    setLoadingCnpj(true);
    try {
      const { data } = await api.get<{
        legalName: string;
        email: string;
        phone: string;
      }>(`/api/public/cnpj/${digits}`);
      if (data.legalName) setName(data.legalName);
      if (data.email && !email) setEmail(data.email);
      if (data.phone && !phone) setPhone(maskPhone(data.phone));
      toast.success('Dados da empresa preenchidos automaticamente.');
    } catch (err) {
      toast.warning(getFriendlyErrorMessage(err));
    } finally {
      setLoadingCnpj(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const cleanDoc = onlyDigits(document);
    if (personType === 'PF' && !isValidCpf(cleanDoc)) {
      toast.warning('Informe um CPF válido.');
      return;
    }
    if (personType === 'PJ' && !isValidCnpj(cleanDoc)) {
      toast.warning('Informe um CNPJ válido.');
      return;
    }
    if (password.length < 8) {
      toast.warning('A senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      toast.warning('As senhas digitadas não conferem.');
      return;
    }
    if (!acceptedTerms) {
      toast.warning('Aceite os Termos de Uso e Política de Privacidade para continuar.');
      return;
    }
    if (turnstileSiteKey && !turnstileToken) {
      toast.warning('Aguarde a conclusão da verificação de segurança do Cloudflare.');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await api.post<{ token: string; user: AuthUser }>('/api/auth/register', {
        personType,
        document: cleanDoc,
        name: name.trim(),
        email: email.trim(),
        phone: onlyDigits(phone) || null,
        password,
        referralCode: referralCode.trim() || null,
        domain: window.location.hostname,
        ...(turnstileToken ? { turnstileToken } : {}),
      });

      localStorage.setItem(AUTH_TOKEN_KEY, data.token);
      await refreshUser();
      toast.success(`Conta criada com sucesso! Bem-vindo(a), ${data.user.name}.`);
      navigate('/cliente/painel', { replace: true });
    } catch (err) {
      setTurnstileToken('');
      turnstileRef.current?.reset();
      toast.error(getFriendlyErrorMessage(err, 'Não foi possível concluir seu cadastro agora.'));
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/15';

  return (
    <div className="flex min-h-screen bg-white">
      {/* Coluna Esquerda — Formulário de Cadastro */}
      <div className="flex w-full flex-col justify-between bg-white px-6 py-7 sm:px-10 lg:w-[480px] lg:shrink-0 xl:w-[520px]">
        <div className="mx-auto w-full max-w-md">
          <div className="border-b border-slate-200 pb-5">
            <Link to="/" className="inline-block" aria-label={`Voltar para ${brand.siteName}`}>
              <img
                src={brand.logoUrl}
                alt={brand.siteName}
                className="h-14 w-auto max-w-[260px] object-contain"
              />
            </Link>
          </div>

          <div className="mt-6">
            <h1 className="text-2xl font-extrabold tracking-tight text-brand-navy sm:text-3xl">
              Criar conta grátis
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Cadastre-se em segundos para consultar histórico de veículos e crédito.
            </p>
          </div>

          {/* Seletor PF / PJ */}
          <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setPersonType('PF');
                setDocument('');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                personType === 'PF'
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>Pessoa Física (CPF)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPersonType('PJ');
                setDocument('');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                personType === 'PJ'
                  ? 'bg-brand-navy text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Empresa (CNPJ)</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {/* CPF / CNPJ */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                {personType === 'PJ' ? (
                  <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                ) : (
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                )}
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={document}
                  onChange={(e) =>
                    setDocument(
                      personType === 'PJ' ? maskCnpj(e.target.value) : maskCpf(e.target.value)
                    )
                  }
                  placeholder={personType === 'PJ' ? 'CNPJ (00.000.000/0000-00)' : 'CPF (000.000.000-00)'}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              {personType === 'PJ' && (
                <button
                  type="button"
                  onClick={() => void handleLookupCnpj()}
                  disabled={loadingCnpj}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-brand-navy hover:bg-slate-50 disabled:opacity-50"
                >
                  {loadingCnpj ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  <span>Buscar</span>
                </button>
              )}
            </div>

            {/* Nome / Razão social */}
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={personType === 'PJ' ? 'Razão social da empresa' : 'Nome completo'}
                className={inputClass}
              />
            </div>

            {/* E-mail e Telefone */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-mail"
                  className={inputClass}
                />
              </div>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(maskPhone(e.target.value))}
                  placeholder="WhatsApp / Telefone"
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>

            {/* Senha e Confirmar senha */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Senha (mín. 8 dígitos)"
                  className={`${inputClass} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-brand-navy"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirmar senha"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Cupom ou código de indicação (opcional) */}
            <div className="relative">
              <Tag className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                placeholder="Código de indicação ou cupom (opcional)"
                className={`${inputClass} uppercase`}
              />
            </div>

            <label className="flex items-start gap-2.5 pt-1 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-navy focus:ring-brand-navy"
              />
              <span>
                Li e concordo com os{' '}
                <Link to="/#contato" className="font-semibold text-brand-navy underline">
                  Termos de Uso
                </Link>{' '}
                e a{' '}
                <Link to="/#contato" className="font-semibold text-brand-navy underline">
                  Política de Privacidade (LGPD)
                </Link>
                .
              </span>
            </label>

            {turnstileSiteKey && (
              <div className="flex justify-center pt-1">
                <Turnstile
                  ref={turnstileRef}
                  siteKey={turnstileSiteKey}
                  onSuccess={(token) => setTurnstileToken(token)}
                  onExpire={() => setTurnstileToken('')}
                  onError={() => setTurnstileToken('')}
                  options={{ theme: 'light', size: 'normal', action: 'register' }}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || (Boolean(turnstileSiteKey) && !turnstileToken)}
              className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#d91734] to-[#b50e28] px-4 text-sm font-bold text-white shadow-md shadow-brand-red/25 transition-all hover:brightness-105 active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{submitting ? 'Criando sua conta...' : 'Criar conta grátis'}</span>
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Já possui uma conta?{' '}
            <Link
              to="/login"
              className="font-bold text-brand-navy underline underline-offset-2 hover:text-brand-red"
            >
              Entrar agora
            </Link>
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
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
    </div>
  );
}
