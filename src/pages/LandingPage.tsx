import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CarFront,
  CheckCircle2,
  Database,
  FileDown,
  FileText,
  Gavel,
  Lock,
  Mail,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { useBrand } from '@/contexts/BrandContext';
import { LandingNavbar } from '@/components/landing/LandingNavbar';
import { HeroReportDeck } from '@/components/landing/HeroReportDeck';
import { formatCurrencyBrl, isValidPlate, maskPhone, maskPlate } from '@/utils/masks';

interface CatalogProduct {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  category: 'CREDIT_PF' | 'CREDIT_PJ' | 'VEHICLE_ESSENTIAL' | 'VEHICLE_COMPLETE';
  price: number;
}

interface ValidatedCoupon {
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
}

interface FaqRow {
  id: string;
  question: string;
  answer: string;
}

const REPORT_ITEMS = [
  {
    icon: CarFront,
    title: 'Sinistro e Acidente',
    desc: 'Indícios de colisão, danos estruturais e histórico de acionamento em seguradoras.',
  },
  {
    icon: Gavel,
    title: 'Passagem por Leilão',
    desc: 'Identifica se o veículo já foi ofertado em leilões de seguradoras, bancos ou frotas.',
  },
  {
    icon: AlertTriangle,
    title: 'Perda Total e Salvado',
    desc: 'Apontamentos de indenização integral, média ou grande monta e veículos reconstruídos.',
  },
  {
    icon: ShieldAlert,
    title: 'Roubo e Furto',
    desc: 'Verifica registros ativos ou histórico de ocorrência e recuperação.',
  },
  {
    icon: Lock,
    title: 'Gravame e Restrições',
    desc: 'Alienação fiduciária, bloqueios judiciais (Renajud) e restrições administrativas.',
  },
  {
    icon: FileText,
    title: 'Débitos e Documentação',
    desc: 'Conferência cadastral e indicativos de pendências antes de fechar a compra.',
  },
];

export function LandingPage() {
  const { brand } = useBrand();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [activeSection, setActiveSection] = useState('inicio');
  const [plateInput, setPlateInput] = useState('');
  const [selectedPlate, setSelectedPlate] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<ValidatedCoupon | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  // Rastreamento de link de indicação (?ref=...)
  useEffect(() => {
    const ref = searchParams.get('ref')?.trim();
    if (!ref) return;
    api
      .post<{ couponCode?: string | null }>('/api/public/referral-visit', { slug: ref })
      .then(({ data }) => {
        if (data?.couponCode) {
          setCouponInput(data.couponCode);
        }
      })
      .catch(() => {
        // Silencioso caso o link esteja inativo
      });
  }, [searchParams]);

  // Atualiza item ativo da navbar conforme scroll
  useEffect(() => {
    const ids = ['inicio', 'relatorio', 'planos', 'empresas', 'contato'];
    const handleScroll = () => {
      const scrollPos = window.scrollY + 140;
      for (let i = ids.length - 1; i >= 0; i--) {
        const el = document.getElementById(ids[i]);
        if (el && el.offsetTop <= scrollPos) {
          setActiveSection(ids[i]);
          break;
        }
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const catalogQuery = useQuery({
    queryKey: ['public', 'catalog', window.location.hostname],
    queryFn: async () => {
      const { data } = await api.get<{ products: CatalogProduct[] }>('/api/public/catalog', {
        params: { domain: window.location.hostname },
      });
      return data.products;
    },
  });

  const faqQuery = useQuery({
    queryKey: ['public', 'faq'],
    queryFn: async () => {
      const { data } = await api.get<{ items: FaqRow[] }>('/api/public/faq');
      return data.items;
    },
  });

  const scrollToPlans = () => {
    document.getElementById('planos')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePlateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = plateInput.trim();
    if (!cleaned) {
      toast.warning('Digite a placa do veículo antes de consultar.');
      return;
    }
    if (!isValidPlate(cleaned)) {
      toast.warning('Informe uma placa válida no padrão antigo (ABC-1234) ou Mercosul (ABC1D23).');
      return;
    }
    const formatted = maskPlate(cleaned);
    setSelectedPlate(formatted);
    toast.success(`Placa ${formatted} selecionada! Escolha abaixo o relatório desejado.`);
    scrollToPlans();
  };

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setValidatingCoupon(true);
    try {
      const { data } = await api.post<{ coupon: ValidatedCoupon }>('/api/public/validate-coupon', {
        code,
      });
      setAppliedCoupon(data.coupon);
      toast.success(`Cupom ${data.coupon.code} aplicado com sucesso!`);
    } catch (err) {
      setAppliedCoupon(null);
      toast.error(getFriendlyErrorMessage(err, 'Cupom inválido ou expirado.'));
    } finally {
      setValidatingCoupon(false);
    }
  };

  const computeDiscountedPrice = (price: number) => {
    if (!appliedCoupon) return price;
    if (appliedCoupon.discountType === 'PERCENTAGE') {
      return Math.max(0, Number((price * (1 - appliedCoupon.discountValue / 100)).toFixed(2)));
    }
    return Math.max(0, Number((price - appliedCoupon.discountValue).toFixed(2)));
  };

  const handleChooseProduct = (product: CatalogProduct) => {
    const params = new URLSearchParams();
    params.set('produto', product.code);
    if (selectedPlate) params.set('placa', selectedPlate);
    if (appliedCoupon?.code) params.set('cupom', appliedCoupon.code);
    navigate(`/login?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <LandingNavbar activeSection={activeSection} onBuyClick={scrollToPlans} />

      {/* ================================================================
          1. HERO SECTION (Fiel ao layout oficial)
         ================================================================ */}
      <section
        id="inicio"
        className="relative overflow-hidden bg-gradient-to-b from-white via-slate-50/40 to-white pb-14 pt-8 sm:pb-20 sm:pt-12"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
            {/* Coluna Esquerda */}
            <div className="lg:col-span-6">
              <span className="inline-flex items-center rounded-full bg-red-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-brand-red">
                Consulta Veicular
              </span>

              <h1 className="mt-4 text-3xl font-extrabold leading-[1.12] tracking-tight text-brand-navy sm:text-5xl">
                Procurando um veículo seminovo?
              </h1>

              <p className="mt-3 text-2xl font-extrabold leading-[1.18] tracking-tight text-brand-red sm:text-[34px]">
                Nunca compre carro usado sem consultar a{' '}
                <span className="relative inline-block">
                  {brand.siteName}.
                  <svg
                    viewBox="0 0 220 12"
                    fill="none"
                    className="pointer-events-none absolute -bottom-1.5 left-0 w-full"
                    aria-hidden="true"
                  >
                    <path
                      d="M2 9.5C58 2.5 162 2.5 218 8.5"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </p>

              <div className="mt-6 flex items-stretch gap-3">
                <span className="w-1 shrink-0 rounded-full bg-brand-red" aria-hidden="true" />
                <p className="text-base font-medium leading-snug text-brand-navy sm:text-lg">
                  A {brand.siteName} possui{' '}
                  <strong className="font-bold text-brand-red">milhões de informações</strong> de
                  veículos sinistrados.
                </p>
              </div>

              {/* Barra Flutuante de Consulta por Placa */}
              <form
                onSubmit={handlePlateSubmit}
                className="mt-7 flex flex-col gap-2.5 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-[0_12px_36px_rgba(11,42,74,0.10)] sm:flex-row sm:items-center sm:rounded-full sm:p-2"
              >
                <div className="flex flex-1 items-center gap-2.5 pl-3">
                  <div
                    className="flex h-7 w-10 shrink-0 items-center justify-center rounded border border-brand-navy/30 bg-slate-50 font-mono text-[9px] font-bold text-brand-navy"
                    aria-hidden="true"
                  >
                    BR
                  </div>
                  <label htmlFor="hero-plate-input" className="sr-only">
                    Digite a placa do veículo
                  </label>
                  <input
                    id="hero-plate-input"
                    type="text"
                    value={plateInput}
                    onChange={(e) => setPlateInput(maskPlate(e.target.value))}
                    placeholder="Digite a placa do veículo (ex.: ABC1D23)"
                    maxLength={8}
                    className="w-full bg-transparent py-2 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-base"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#d91734] to-[#b50e28] px-6 py-3 text-sm font-bold text-white shadow-md shadow-brand-red/25 transition-all hover:brightness-105 active:scale-[0.98] sm:rounded-full"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Consultar placa</span>
                </button>
              </form>
            </div>

            {/* Coluna Direita — Cartões em leque + SUV */}
            <div className="lg:col-span-6">
              <HeroReportDeck previewPlate={plateInput} />
            </div>
          </div>

          {/* Faixa Flutuante dos 4 Pilares de Confiança */}
          <div className="mt-8 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_12px_32px_rgba(11,42,74,0.07)] sm:mt-10 sm:p-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-slate-200">
              {[
                {
                  icon: Database,
                  text: 'Maior base de veículos sinistrados do Brasil',
                },
                {
                  icon: Zap,
                  text: 'Resultado em segundos',
                },
                {
                  icon: ShieldCheck,
                  text: 'Informações confiáveis',
                },
                {
                  icon: FileDown,
                  text: 'Laudo completo para download',
                },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.text}
                    className={`flex items-center gap-3.5 ${idx > 0 ? 'lg:pl-6' : ''}`}
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-brand-red">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold leading-snug text-brand-navy">
                      {item.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          2. O QUE TEM NO RELATÓRIO
         ================================================================ */}
      <section id="relatorio" className="border-t border-slate-100 bg-slate-50/60 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-red">
              Transparência antes da compra
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-brand-navy sm:text-3xl">
              O que você descobre no relatório veicular
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Reunimos em segundos os apontamentos mais importantes para você negociar com segurança
              e evitar prejuízos ocultos.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {REPORT_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-navy/5 text-brand-red">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-brand-navy">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================
          3. PLANOS E PREÇOS (100% dinâmico do PostgreSQL)
         ================================================================ */}
      <section id="planos" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-brand-red">
              Planos e preços
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-brand-navy sm:text-3xl">
              Escolha o relatório ideal para sua consulta
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Pagamento rápido via Pix ou cartão de crédito com liberação imediata do laudo em PDF.
            </p>
          </div>

          {/* Barra de Placa Selecionada + Cupom de Desconto */}
          <div className="mx-auto mt-8 flex max-w-3xl flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-sm">
              <CarFront className="h-4 w-4 text-brand-navy" />
              {selectedPlate ? (
                <span className="text-slate-700">
                  Placa selecionada:{' '}
                  <strong className="rounded bg-white px-2 py-0.5 font-mono text-brand-navy ring-1 ring-slate-200">
                    {selectedPlate}
                  </strong>
                </span>
              ) : (
                <span className="text-slate-600">
                  Digite sua placa no topo ou escolha um relatório abaixo.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-48">
                <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Cupom de desconto"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-8 pr-3 text-xs font-medium uppercase text-slate-900 focus:border-brand-navy focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={validatingCoupon || !couponInput.trim()}
                onClick={() => void handleApplyCoupon()}
                className="rounded-lg bg-brand-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-navy-hover disabled:opacity-50"
              >
                {validatingCoupon ? 'Validando...' : 'Aplicar'}
              </button>
            </div>
          </div>

          {appliedCoupon && (
            <p className="mt-3 text-center text-xs font-semibold text-status-positive">
              Cupom {appliedCoupon.code} ativo! Desconto aplicado automaticamente nos valores abaixo.
            </p>
          )}

          {/* Grid dinâmico de produtos */}
          <div className="mt-10">
            {catalogQuery.isLoading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Carregando planos disponíveis...
              </div>
            ) : !catalogQuery.data?.length ? (
              <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-10 text-center">
                <p className="text-sm font-semibold text-slate-900">
                  Catálogo de relatórios em atualização
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Assim que os produtos forem publicados no painel administrativo, os planos e
                  valores aparecerão automaticamente aqui.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {catalogQuery.data.map((prod) => {
                  const isFeatured = prod.category === 'VEHICLE_COMPLETE';
                  const finalPrice = computeDiscountedPrice(prod.price);
                  const hasDiscount = appliedCoupon && finalPrice < prod.price;

                  return (
                    <div
                      key={prod.id}
                      className={`relative flex flex-col rounded-2xl border bg-white p-6 transition-shadow ${
                        isFeatured
                          ? 'border-brand-red shadow-lg ring-1 ring-brand-red/20'
                          : 'border-slate-200 shadow-sm hover:shadow-md'
                      }`}
                    >
                      {isFeatured && (
                        <span className="absolute -top-3 left-6 rounded-full bg-brand-red px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                          Mais completo
                        </span>
                      )}

                      <h3 className="text-lg font-bold text-brand-navy">{prod.name}</h3>
                      <p className="mt-2 flex-1 text-sm text-slate-600">
                        {prod.description || 'Consulta completa com emissão imediata em PDF.'}
                      </p>

                      <div className="mt-6 border-t border-slate-100 pt-4">
                        {hasDiscount && (
                          <p className="text-xs text-slate-400 line-through tabular-nums">
                            {formatCurrencyBrl(prod.price)}
                          </p>
                        )}
                        <p className="text-3xl font-extrabold text-brand-navy tabular-nums">
                          {formatCurrencyBrl(finalPrice)}
                        </p>
                        <p className="text-xs text-slate-500">por consulta</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleChooseProduct(prod)}
                        className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                          isFeatured
                            ? 'bg-brand-red text-white hover:bg-brand-red-hover'
                            : 'bg-brand-navy text-white hover:bg-brand-navy-hover'
                        }`}
                      >
                        <span>Comprar relatório</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ================================================================
          4. PARA EMPRESAS & PARCEIROS WHITE LABEL
         ================================================================ */}
      <section id="empresas" className="bg-brand-navy py-16 text-white sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white/90">
                <Building2 className="h-3.5 w-3.5" />
                <span>Para empresas e parceiros</span>
              </span>
              <h2 className="mt-4 text-2xl font-extrabold sm:text-3xl">
                Soluções sob medida para revendas, frotas e operações White Label
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/80 sm:text-base">
                Oferecemos planos pós-pagos com faturamento mensal para Pessoa Jurídica, integração
                via API e estrutura White Label completa para você operar com sua própria marca e
                domínio.
              </p>

              <ul className="mt-6 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                {[
                  'Faturamento mensal pós-pago para PJ',
                  'Tabela de preços personalizada por volume',
                  'Integração via API com chaves dedicadas',
                  'Operação White Label com domínio e logo próprios',
                ].map((benefit) => (
                  <li key={benefit} className="flex items-center gap-2 text-white/90">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/15 bg-white/5 p-6 backdrop-blur-sm">
                <h3 className="text-lg font-bold text-white">Já é cliente ou parceiro?</h3>
                <p className="mt-1.5 text-sm text-white/75">
                  Acesse seu painel para gerenciar consultas, extratos, inteligência veicular e
                  repasses.
                </p>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                  <Link
                    to="/login"
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-red px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-red-hover"
                  >
                    <span>Acessar painel</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href="#contato"
                    className="inline-flex items-center justify-center rounded-xl border border-white/25 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                  >
                    Falar com comercial
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          5. CONTATO, FAQ E RODAPÉ
         ================================================================ */}
      <section id="contato" className="bg-slate-50/70 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-red">
                Atendimento
              </span>
              <h2 className="mt-2 text-2xl font-extrabold text-brand-navy">Fale com a equipe</h2>
              <p className="mt-2 text-sm text-slate-600">
                Tire dúvidas sobre relatórios veiculares, planos empresariais pós-pagos ou parceria
                White Label.
              </p>

              <div className="mt-6 space-y-3 text-sm">
                {brand.supportEmail && (
                  <a
                    href={`mailto:${brand.supportEmail}`}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-slate-800 hover:border-brand-navy"
                  >
                    <Mail className="h-5 w-5 text-brand-red" />
                    <span className="font-medium">{brand.supportEmail}</span>
                  </a>
                )}
                {brand.supportPhone && (
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-slate-800">
                    <Phone className="h-5 w-5 text-brand-red" />
                    <span className="font-medium tabular-nums">
                      {maskPhone(brand.supportPhone)}
                    </span>
                  </div>
                )}
                {!brand.supportEmail && !brand.supportPhone && (
                  <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
                    Os canais oficiais de atendimento aparecerão aqui assim que configurados em
                    Configurações da Empresa.
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              <h3 className="text-lg font-bold text-brand-navy">Dúvidas frequentes</h3>
              {!faqQuery.data?.length ? (
                <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                  Nenhuma dúvida frequente publicada ainda.
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
                  {faqQuery.data.map((item) => (
                    <details key={item.id} className="group p-5">
                      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-brand-navy">
                        <span>{item.question}</span>
                        <span className="ml-4 text-brand-red transition-transform group-open:rotate-45">
                          +
                        </span>
                      </summary>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.answer}</p>
                    </details>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <img
              src={brand.logoUrl}
              alt={brand.siteName}
              className="h-14 w-auto max-w-[260px] object-contain"
            />
          </div>
          <p className="text-center text-xs text-slate-500">
            © {new Date().getFullYear()} {brand.siteName} • Nunca compre veículo seminovo sem nos
            consultar.
          </p>
        </div>
      </footer>
    </div>
  );
}
