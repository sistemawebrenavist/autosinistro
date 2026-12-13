import {
  AlertTriangle,
  CarFront,
  Check,
  FileText,
  Gavel,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { useBrand } from '@/contexts/BrandContext';

interface HeroReportDeckProps {
  previewPlate: string;
}

export function HeroReportDeck({ previewPlate }: HeroReportDeckProps) {
  const { brand } = useBrand();
  const displayPlate = previewPlate.trim() ? previewPlate.toUpperCase() : 'ABC1D23';

  return (
    <div className="relative mx-auto w-full max-w-[620px] select-none pb-8 pt-2 sm:pb-12">
      {/* Glow suave atrás dos cartões */}
      <div
        className="pointer-events-none absolute -inset-4 rounded-full bg-gradient-to-tr from-slate-200/70 via-white to-red-50/50 blur-2xl"
        aria-hidden="true"
      />

      {/* Leque de 5 cartões em cascata */}
      <div className="relative flex items-start justify-center sm:justify-start">
        {/* Card 5 — DÉBITOS (fundo direita) */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute right-2 top-16 z-0 w-32 rotate-[12deg] rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-md"
        >
          <p className="text-[7px] font-bold tracking-wide text-brand-navy">
            AUTO<span className="text-brand-red">SINISTROS</span>
          </p>
          <div className="mt-1.5 rounded bg-brand-navy px-1.5 py-0.5 text-center text-[7px] font-bold text-white">
            DÉBITOS
          </div>
          <div className="mt-3 flex justify-center py-3 text-slate-400">
            <FileText className="h-7 w-7" />
          </div>
        </div>

        {/* Card 4 — GRAVAME */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute right-14 top-12 z-[1] w-36 rotate-[8deg] rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-md"
        >
          <p className="text-[7px] font-bold tracking-wide text-brand-navy">
            AUTO<span className="text-brand-red">SINISTROS</span>
          </p>
          <div className="mt-1.5 rounded bg-brand-navy px-1.5 py-0.5 text-center text-[7px] font-bold text-white">
            GRAVAME
          </div>
          <div className="mt-3 flex justify-center py-3 text-brand-navy">
            <Lock className="h-8 w-8" />
          </div>
        </div>

        {/* Card 3 — LEILÃO */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute right-28 top-8 z-[2] w-40 rotate-[4deg] rounded-2xl border border-slate-200/90 bg-white p-3 shadow-lg"
        >
          <p className="text-[8px] font-bold tracking-wide text-brand-navy">
            AUTO<span className="text-brand-red">SINISTROS</span>
          </p>
          <div className="mt-1.5 rounded bg-brand-navy px-2 py-0.5 text-center text-[8px] font-bold text-white">
            LEILÃO
          </div>
          <div className="mt-3 flex justify-center py-3 text-amber-700">
            <Gavel className="h-9 w-9" />
          </div>
        </div>

        {/* Card 2 — HISTÓRICO DE SINISTRO */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute left-36 top-5 z-[3] w-44 -rotate-[2deg] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl"
        >
          <p className="text-[8px] font-bold tracking-wide text-brand-navy">
            AUTO<span className="text-brand-red">SINISTROS</span>
          </p>
          <div className="mt-1.5 rounded bg-brand-navy px-2 py-0.5 text-center text-[8px] font-bold text-white">
            HISTÓRICO DE SINISTRO
          </div>
          <ul className="mt-2.5 space-y-1.5 text-[9px] font-medium text-slate-700">
            <li className="flex items-center gap-1.5">
              <CarFront className="h-3 w-3 shrink-0 text-brand-red" />
              <span>Sinistro / Acidente</span>
            </li>
            <li className="flex items-center gap-1.5">
              <Gavel className="h-3 w-3 shrink-0 text-amber-700" />
              <span>Leilão</span>
            </li>
            <li className="flex items-center gap-1.5">
              <AlertTriangle className="h-3 w-3 shrink-0 text-brand-red" />
              <span>Perda Total</span>
            </li>
            <li className="flex items-center gap-1.5">
              <ShieldAlert className="h-3 w-3 shrink-0 text-brand-red" />
              <span>Roubo e Furto</span>
            </li>
            <li className="flex items-center gap-1.5">
              <FileText className="h-3 w-3 shrink-0 text-slate-500" />
              <span>Débitos e Restrições</span>
            </li>
          </ul>
        </div>

        {/* Card 1 (Frontal em Destaque) — RELATÓRIO VEICULAR COMPLETO */}
        <div className="relative z-10 w-[238px] -rotate-[5deg] rounded-[24px] border-2 border-slate-200/90 bg-white p-3 shadow-2xl ring-1 ring-brand-red/15 transition-transform duration-300 hover:-rotate-[3deg] sm:ml-2 sm:w-[252px]">
          <div className="flex items-center justify-center pb-1.5">
            <img
              src={brand.logoUrl}
              alt={brand.siteName}
              className="h-5 w-auto max-w-[130px] object-contain"
            />
          </div>

          <div className="rounded-md bg-brand-navy px-2 py-1 text-center text-[9px] font-bold tracking-wider text-white">
            RELATÓRIO VEICULAR COMPLETO
          </div>

          {/* Placa ao vivo + Check verde */}
          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex-1 rounded-lg border-2 border-brand-navy bg-slate-50 px-2.5 py-1 text-center">
              <span className="block text-[7px] font-bold tracking-widest text-brand-navy">
                BRASIL
              </span>
              <span className="font-mono text-base font-extrabold tracking-widest text-slate-900">
                {displayPlate}
              </span>
            </div>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
              <Check className="h-4 w-4 stroke-[3]" />
            </div>
          </div>

          {/* ANTES (SINISTRO) */}
          <div className="relative mt-2.5 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <span className="absolute left-2 top-1.5 z-10 rounded-full bg-brand-red px-2 py-0.5 text-[8px] font-bold uppercase tracking-wide text-white shadow">
              Antes (Sinistro)
            </span>
            <img
              src="/landing/car-before-crash.jpg"
              alt="Veículo antes do reparo com sinistro"
              className="h-24 w-full object-cover"
            />
          </div>

          {/* Seta conectora curva */}
          <div className="relative -my-2 flex justify-end pr-2">
            <div className="z-20 flex h-6 w-6 items-center justify-center rounded-full bg-brand-red text-white shadow-md">
              <span className="text-xs font-bold leading-none">↓</span>
            </div>
          </div>

          {/* DEPOIS (RECONSTRUÍDO) */}
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            <span className="absolute left-2 top-1.5 z-10 rounded-full bg-emerald-600 px-2 py-0.5 text-[8px] font-bold uppercase tracking-wide text-white shadow">
              Depois (Reconstruído)
            </span>
            <img
              src="/landing/car-after-rebuilt.jpg"
              alt="Veículo após reconstrução"
              className="h-24 w-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* SUV Azul-Marinho em primeiro plano à direita (PNG com fundo transparente) */}
      <div className="pointer-events-none relative z-20 -mt-20 ml-auto w-[80%] sm:-mt-36 sm:w-[70%] md:-mt-40">
        <img
          src="/landing/hero-suv.png"
          alt="SUV azul-marinho seminovo"
          className="w-full object-contain drop-shadow-[0_18px_22px_rgba(11,42,74,0.28)]"
        />
      </div>
    </div>
  );
}
