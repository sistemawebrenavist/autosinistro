import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Building2,
  CarFront,
  Check,
  CheckCircle2,
  Database,
  FileDown,
  FileText,
  Mail,
  MessageCircle,
  Search,
  ShieldCheck,
  Tag,
  User,
  X,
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

const VERIFICATIONS_COL_1 = [
  'Histórico de venda direta / remarketing (seguradoras)',
  'Histórico de operação/uso como viatura policial (PM, PC, PF, GM)',
  'Histórico de ex-frota pública',
  'Histórico de ex-frota de locadora',
  'Histórico de ex-frota de entidade religiosa',
  'Histórico de ex-frota de segurança privada',
  'Histórico de venda direta / remarketing por bancos / financeiras',
  'Histórico de comercialização em lojas de salvados',
  'Histórico de restrição para emissão de apólice de seguros',
  'Histórico de boletins de roubo e furto e ocorrências diversas',
  'Histórico de notificação/oferta em edital eletrônico de leilão',
  'Histórico de acidentes de trânsito',
  'Histórico de acidentes de trânsito detalhado',
  'Indenização integral por cia seguradora',
  'Histórico de danos e avarias',
  'Suspeita de chassi adulterado',
  'Histórico de alguns proprietários pagantes do DPVAT',
  'Veículo utilizado para cometimento de crimes',
];

const VERIFICATIONS_COL_2 = [
  'Histórico de recuperado de sinistro (BRF)',
  'Histórico de sinistro recuperado (ACT)',
  'Histórico de KM',
  'Histórico de laudo cautelar',
  'Histórico de frota de empresa privada',
  'Indicador de exposição a sinistro e integridade de componentes',
  'Banco de imagens de flagrantes de trânsito',
  'Histórico de atendimento a sinistros',
  'Indício de uso como táxi/PCD',
  'Histórico de demanda judicial básico',
  'Histórico de demanda judicial detalhado',
  'Histórico de emissão de certificado de segurança veicular (CSV)',
  'Histórico de circulação',
  'Histórico de movimentação / alteração de cadastro',
  'Verificação de alteração de características',
  'Indício de grandes frotistas',
  'BIN Fabril',
  'Histórico de valor de mercado (FIPE)',
];

const CATEGORY_CARD_META: Record<
  CatalogProduct['category'],
  {
    shortPrefix: string;
    shortTitle: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    bullets: string[];
  }
> = {
  VEHICLE_ESSENTIAL: {
    shortPrefix: 'Relatório Veicular',
    shortTitle: 'Essencial',
    icon: CarFront,
    bullets: [
      'Histórico de sinistro',
      'Roubo e furto',
      'Leilão',
      'Gravame e restrições',
      'Principais alertas',
    ],
  },
  VEHICLE_COMPLETE: {
    shortPrefix: 'Relatório Veicular',
    shortTitle: 'Completo',
    icon: CarFront,
    badge: 'Relatório completo com mais de 36 verificações',
    bullets: [
      'Todas as consultas do Essencial',
      'Histórico detalhado de acidentes',
      'Indenização por seguradora',
      'Frotas (locadora, pública, privada, etc.)',
      'Demais 31 verificações exclusivas',
    ],
  },
  CREDIT_PF: {
    shortPrefix: 'Relatório de Crédito',
    shortTitle: 'CPF',
    icon: User,
    bullets: [
      'Análise de crédito completa',
      'Restrições e anotações',
      'Ações judiciais',
      'Protestos',
      'Score e perfil de risco',
    ],
  },
  CREDIT_PJ: {
    shortPrefix: 'Relatório de Crédito',
    shortTitle: 'CNPJ',
    icon: Building2,
    bullets: [
      'Análise de crédito da empresa',
      'Restrições e anotações',
      'Ações judiciais',
      'Protestos',
      'Score e perfil de risco',
    ],
  },
};

const CATEGORY_ORDER: CatalogProduct['category'][] = [
  'VEHICLE_ESSENTIAL',
  'VEHICLE_COMPLETE',
  'CREDIT_PF',
  'CREDIT_PJ',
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
  const [sampleModalOpen, setSampleModalOpen] = useState(false);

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
      const { data } = await api.get<{
        products: CatalogProduct[];
        company?: {
          legalName?: string;
          cnpj?: string;
          supportEmail?: string;
          supportPhone?: string;
        } | null;
      }>('/api/public/catalog', {
        params: { domain: window.location.hostname },
      });
      return data;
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

  const orderedProducts = [...(catalogQuery.data?.products || [])].sort(
    (a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)
  );

  const companyInfo = catalogQuery.data?.company;
  const supportEmail = brand.supportEmail || companyInfo?.supportEmail || '';
  const supportPhone = brand.supportPhone || companyInfo?.supportPhone || '';
  const whatsappDigits = supportPhone ? supportPhone.replace(/\D/g, '') : '';
  const whatsappHref = whatsappDigits
    ? `https://wa.me/55${whatsappDigits}?text=${encodeURIComponent('Olá! Gostaria de solicitar uma proposta empresarial da AutoSinistros.')}`
    : '#contato';

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <LandingNavbar activeSection={activeSection} onBuyClick={scrollToPlans} />

      {/* ================================================================
          1. HERO SECTION
         ================================================================ */}
      <section
        id="inicio"
        className="relative overflow-hidden bg-gradient-to-b from-white via-slate-50/40 to-white pb-14 pt-8 sm:pb-20 sm:pt-12"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-4">
            <div className="relative z-10 lg:col-span-5">
              <span className="inline-flex items-center rounded-full bg-[#FCE4E6] px-4 py-1 text-xs font-extrabold uppercase tracking-wider text-brand-red">
                Consulta Veicular
              </span>

              <h1 className="mt-4 text-[34px] font-black leading-[1.08] tracking-tight text-brand-navy sm:text-[44px]">
                Procurando um veículo
                <br />
                seminovo?
              </h1>

              <p className="mt-3 text-[26px] font-black leading-[1.12] tracking-tight text-brand-red sm:text-[32px]">
                Nunca compre carro usado
                <br className="hidden sm:inline" /> sem consultar a{' '}
                <span className="relative inline-block">
                  {brand.siteName}.
                  <svg
                    viewBox="0 0 220 14"
                    fill="none"
                    className="pointer-events-none absolute -bottom-2 left-0 w-full"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 10.5C64 2.5 154 2.5 217 8.5C154 5.5 64 6.5 3 13.5Z"
                      fill="currentColor"
                    />
                  </svg>
                </span>
              </p>

              <div className="mt-6 flex items-stretch gap-3.5 pl-1">
                <span
                  className="w-1.5 shrink-0 -skew-x-12 rounded-full bg-brand-red"
                  aria-hidden="true"
                />
                <p className="text-[17px] font-extrabold italic leading-[1.22] text-brand-navy sm:text-[20px]">
                  A {brand.siteName} possui{' '}
                  <strong className="font-black text-brand-red">milhões de informações</strong> de
                  veículos sinistrados.
                </p>
              </div>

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

            <div className="lg:col-span-7 lg:-mr-6">
              <HeroReportDeck previewPlate={plateInput} />
            </div>
          </div>

          {/* Faixa dos 4 Pilares de Confiança */}
          <div className="mt-8 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_12px_32px_rgba(11,42,74,0.07)] sm:mt-10 sm:p-6">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-slate-200">
              {[
                { icon: Database, text: 'Maior base de veículos sinistrados do Brasil' },
                { icon: Zap, text: 'Resultado em segundos' },
                { icon: ShieldCheck, text: 'Informações confiáveis' },
                { icon: FileDown, text: 'Laudo completo para download' },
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
          2. O QUE TEM NO RELATÓRIO (36 VERIFICAÇÕES OFICIAIS)
         ================================================================ */}
      <section id="relatorio" className="border-t border-slate-100 bg-slate-50/50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
            {/* Coluna Esquerda: Título + CTA + Mini-cards Antes/Depois */}
            <div className="lg:col-span-4">
              <span className="inline-flex items-center rounded-full bg-red-50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-brand-red">
                O que tem no relatório
              </span>

              <h2 className="mt-4 text-3xl font-extrabold leading-[1.15] tracking-tight text-brand-navy sm:text-4xl">
                Um relatório completo com{' '}
                <span className="text-brand-red">36 verificações</span> do veículo.
              </h2>

              <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                Consulte o histórico do veículo com uma análise profunda em 36 bases de dados,
                incluindo sinistro, leilão, roubo e furto, frota, seguradoras, demandas judiciais e
                muito mais.
              </p>

              <button
                type="button"
                onClick={() => setSampleModalOpen(true)}
                className="mt-6 inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-b from-[#d91734] to-[#b50e28] px-6 py-3 text-sm font-bold text-white shadow-md shadow-brand-red/20 transition-all hover:brightness-105 active:scale-[0.98]"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>Ver exemplo de relatório</span>
              </button>

              {/* Mini-cards inclinados Antes / Depois */}
              <div className="relative mt-8 flex items-end justify-center sm:justify-start">
                <div className="relative z-10 w-44 -rotate-[6deg] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="rounded bg-brand-navy px-2 py-0.5 text-center text-[7px] font-bold text-white">
                    RELATÓRIO VEICULAR COMPLETO
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    <span className="flex-1 rounded border border-brand-navy bg-slate-50 py-0.5 text-center font-mono text-xs font-extrabold text-slate-900">
                      {plateInput || 'ABC1D23'}
                    </span>
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  </div>
                  <div className="relative mt-1.5 overflow-hidden rounded-lg">
                    <span className="absolute left-1 top-1 rounded bg-brand-red px-1.5 py-0.5 text-[6.5px] font-bold uppercase text-white">
                      Antes (Sinistro)
                    </span>
                    <img
                      src="/landing/car-before-crash.jpg"
                      alt="Antes do reparo"
                      className="h-20 w-full object-cover"
                    />
                  </div>
                </div>

                <div className="-ml-6 mb-2 w-40 rotate-[3deg] rounded-2xl border border-slate-200 bg-white p-2 shadow-lg">
                  <div className="rounded bg-emerald-600 px-2 py-0.5 text-center text-[7px] font-bold uppercase text-white">
                    Depois (Reconstruído)
                  </div>
                  <img
                    src="/landing/car-after-rebuilt.jpg"
                    alt="Depois reconstruído"
                    className="mt-1.5 h-20 w-full rounded-lg object-cover"
                  />
                  <div className="mt-1.5 space-y-1">
                    <div className="h-1.5 w-3/4 rounded bg-slate-200" />
                    <div className="h-1.5 w-1/2 rounded bg-slate-100" />
                  </div>
                </div>
              </div>
            </div>

            {/* Coluna Direita: Card branco com as 36 verificações em 2 colunas */}
            <div className="lg:col-span-8">
              <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_12px_36px_rgba(11,42,74,0.06)] sm:p-8">
                <div className="grid grid-cols-1 gap-x-8 gap-y-2.5 md:grid-cols-2">
                  <ul className="space-y-2.5">
                    {VERIFICATIONS_COL_1.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-[13px] font-medium text-slate-800">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-brand-navy text-white">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <ul className="space-y-2.5">
                    {VERIFICATIONS_COL_2.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-[13px] font-medium text-slate-800">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded bg-brand-navy text-white">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          3. PLANOS E PREÇOS (4 CARDS OFICIAIS — PREÇOS DO POSTGRESQL)
         ================================================================ */}
      <section id="planos" className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold text-brand-navy sm:text-4xl">
              Planos{' '}
              <span className="relative inline-block">
                e
                <svg
                  viewBox="0 0 60 10"
                  fill="none"
                  className="pointer-events-none absolute -bottom-1 left-1/2 w-14 -translate-x-1/2 text-brand-red"
                  aria-hidden="true"
                >
                  <path
                    d="M2 7C18 2 42 2 58 7"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                </svg>
              </span>{' '}
              Preços
            </h2>
            <p className="mt-3 text-sm text-slate-600 sm:text-base">
              Escolha o relatório ideal para a sua necessidade.
            </p>
          </div>

          {/* Barra de Placa Selecionada + Cupom de Desconto */}
          <div className="mx-auto mt-7 flex max-w-3xl flex-col items-stretch justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center">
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
                  Digite a placa no topo ou escolha seu relatório abaixo.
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

          {/* Grid dos 4 Cards de Planos */}
          <div className="mt-10">
            {catalogQuery.isLoading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                Carregando planos disponíveis...
              </div>
            ) : !orderedProducts.length ? (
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
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {orderedProducts.map((prod) => {
                  const meta = CATEGORY_CARD_META[prod.category];
                  const Icon = meta.icon;
                  const finalPrice = computeDiscountedPrice(prod.price);
                  const hasDiscount = appliedCoupon && finalPrice < prod.price;
                  const [reais, centavos] = finalPrice
                    .toFixed(2)
                    .replace('.', ',')
                    .split(',');

                  return (
                    <div
                      key={prod.id}
                      className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_8px_28px_rgba(11,42,74,0.06)] transition-all hover:-translate-y-0.5 hover:shadow-[0_14px_34px_rgba(11,42,74,0.10)]"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50/70 text-brand-red">
                          <Icon className="h-6 w-6" aria-hidden="true" />
                        </div>
                        <div className="leading-tight">
                          <p className="text-xs font-semibold text-slate-600">{meta.shortPrefix}</p>
                          <h3 className="text-xl font-extrabold text-brand-navy">
                            {meta.shortTitle}
                          </h3>
                        </div>
                      </div>

                      {meta.badge && (
                        <div className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-center text-xs font-bold leading-snug text-brand-red">
                          {meta.badge}
                        </div>
                      )}

                      <ul className="mt-4 flex-1 space-y-2 text-[13px] font-medium text-slate-700">
                        {meta.bullets.map((bullet) => (
                          <li key={bullet} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 stroke-[2.8]" />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-6 text-center">
                        {hasDiscount && (
                          <p className="text-xs text-slate-400 line-through tabular-nums">
                            {formatCurrencyBrl(prod.price)}
                          </p>
                        )}
                        <div className="flex items-baseline justify-center gap-0.5 text-brand-navy tabular-nums">
                          <span className="text-sm font-bold">R$</span>
                          <span className="text-4xl font-extrabold tracking-tight">{reais}</span>
                          <span className="text-lg font-extrabold">,{centavos}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">por consulta</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleChooseProduct(prod)}
                        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#d91734] to-[#b50e28] px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-brand-red/25 transition-all hover:brightness-105 active:scale-[0.98]"
                      >
                        <span>Consultar agora</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Banner "MOSTRE O AUTOSINISTROS DELE." */}
          <div className="mt-10 flex flex-col items-center justify-center gap-4 rounded-2xl bg-red-50/80 px-6 py-5 text-center sm:flex-row sm:text-left">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-red text-white shadow-md shadow-brand-red/25">
              <CarFront className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="hidden h-10 w-px bg-brand-red/25 sm:block" aria-hidden="true" />
            <div>
              <p className="text-lg font-extrabold text-brand-navy sm:text-xl">
                Vai comprar um veículo seminovo?
              </p>
              <p className="text-sm font-semibold text-brand-navy sm:text-base">
                Peça ao proprietário:{' '}
                <strong className="font-extrabold uppercase text-brand-red">
                  “MOSTRE O {brand.siteName.toUpperCase()} DELE.”
                </strong>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          4. PARA EMPRESAS E PARCEIROS (BLOCO AZUL-MARINHO)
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
                    href={whatsappHref}
                    target={whatsappDigits ? '_blank' : undefined}
                    rel={whatsappDigits ? 'noreferrer' : undefined}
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
          5. DÚVIDAS FREQUENTES (quando houver itens cadastrados no banco)
         ================================================================ */}
      {faqQuery.data && faqQuery.data.length > 0 && (
        <section id="faq" className="border-t border-slate-100 bg-slate-50/60 py-14">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-2xl font-extrabold text-brand-navy">
              Perguntas Frequentes
            </h2>
            <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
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
          </div>
        </section>
      )}

      {/* ================================================================
          6. RODAPÉ INSTITUCIONAL OFICIAL (#contato)
         ================================================================ */}
      <footer id="contato" className="border-t border-slate-200 bg-white pt-10 pb-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-6 pb-8 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-slate-200">
            <div className="flex items-center">
              <img
                src={brand.logoUrl}
                alt={brand.siteName}
                className="h-14 w-auto max-w-[240px] object-contain"
              />
            </div>

            <div className="text-xs leading-relaxed text-slate-700 lg:pl-6">
              {companyInfo?.legalName ? (
                <>
                  <p>{brand.siteName} é um produto da</p>
                  <p className="font-bold text-brand-navy">{companyInfo.legalName}</p>
                  {companyInfo.cnpj && <p className="tabular-nums">CNPJ: {companyInfo.cnpj}</p>}
                </>
              ) : (
                <p className="font-medium text-brand-navy">
                  {brand.siteName} — Inteligência e Histórico Veicular
                </p>
              )}
            </div>

            <div className="space-y-2 text-sm lg:pl-6">
              {supportEmail && (
                <a
                  href={`mailto:${supportEmail}`}
                  className="flex items-center gap-2 font-medium text-brand-navy hover:text-brand-red"
                >
                  <Mail className="h-4 w-4 shrink-0 text-brand-navy" />
                  <span className="truncate">{supportEmail}</span>
                </a>
              )}
              {supportPhone && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 text-base font-bold text-brand-navy hover:text-brand-red tabular-nums"
                >
                  <MessageCircle className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{maskPhone(supportPhone)}</span>
                </a>
              )}
            </div>

            <div className="flex flex-col space-y-1 text-xs font-medium text-brand-navy lg:pl-6">
              <a href={faqQuery.data?.length ? '#faq' : '#relatorio'} className="hover:text-brand-red">
                Perguntas Frequentes
              </a>
              <a href="#contato" className="hover:text-brand-red">
                Termos de Uso
              </a>
              <a href="#contato" className="hover:text-brand-red">
                Política de Privacidade (LGPD)
              </a>
              <a href="#contato" className="hover:text-brand-red">
                Política de Cookies
              </a>
            </div>
          </div>

          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 pt-5 text-xs text-slate-600 sm:flex-row">
            <p className="font-medium text-brand-navy">
              Consulta de placa &nbsp;•&nbsp; Histórico veicular &nbsp;•&nbsp; Atendemos todo o Brasil
            </p>
            <p>© {new Date().getFullYear()} {brand.siteName}. Todos os direitos reservados.</p>
          </div>
        </div>
      </footer>

      {/* Modal de Exemplo de Relatório */}
      {sampleModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[1px]"
          onClick={() => setSampleModalOpen(false)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-bold text-brand-navy">
                  Exemplo — Relatório Veicular Completo (36 verificações)
                </h3>
                <p className="text-xs text-slate-500">
                  Demonstração ilustrativa dos blocos entregues no laudo em PDF
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSampleModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Fechar exemplo"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="bg-brand-red px-3 py-1 text-xs font-bold uppercase text-white">
                  Antes (Sinistro registrado)
                </div>
                <img
                  src="/landing/car-before-crash.jpg"
                  alt="Exemplo veículo sinistrado"
                  className="h-36 w-full object-cover"
                />
              </div>
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <div className="bg-emerald-600 px-3 py-1 text-xs font-bold uppercase text-white">
                  Depois (Reconstruído à venda)
                </div>
                <img
                  src="/landing/car-after-rebuilt.jpg"
                  alt="Exemplo veículo reconstruído"
                  className="h-36 w-full object-cover"
                />
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
              <p className="font-bold text-brand-navy">O laudo completo em PDF inclui:</p>
              <p className="mt-1 leading-relaxed">
                Identificação fabril (BIN), histórico de sinistros/acidentes, passagens por leilão,
                indenização integral, histórico de KM, laudo cautelar, ex-frota (locadora, pública,
                policial, privada), demandas judiciais, restrições de seguro, roubo/furto e tabela
                FIPE — tudo com código verificador digital.
              </p>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSampleModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  setSampleModalOpen(false);
                  scrollToPlans();
                }}
                className="rounded-lg bg-brand-red px-4 py-2 text-xs font-bold text-white hover:bg-brand-red-hover"
              >
                Escolher meu relatório
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
