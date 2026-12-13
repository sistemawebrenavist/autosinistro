import { useEffect, useRef, useState } from 'react';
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

const STAGE_WIDTH = 620;
const STAGE_HEIGHT = 430;

export function HeroReportDeck({ previewPlate }: HeroReportDeckProps) {
  const { brand } = useBrand();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(Math.min(1, width / STAGE_WIDTH));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const displayPlate = previewPlate.trim() ? previewPlate.toUpperCase() : 'ABC1D23';

  return (
    <div ref={wrapperRef} className="relative mx-auto w-full max-w-[620px] select-none">
      <div
        className="relative mx-auto overflow-visible"
        style={{
          width: `${Math.round(STAGE_WIDTH * scale)}px`,
          height: `${Math.round(STAGE_HEIGHT * scale)}px`,
        }}
      >
        <div
          className="relative origin-top-left"
          style={{
            width: `${STAGE_WIDTH}px`,
            height: `${STAGE_HEIGHT}px`,
            transform: `scale(${scale})`,
          }}
        >
          {/* Glow suave de estúdio atrás da composição */}
          <div
            className="pointer-events-none absolute -inset-4 rounded-full bg-gradient-to-tr from-slate-200/60 via-white to-red-50/40 blur-2xl"
            aria-hidden="true"
          />

          {/* Card 5 — DÉBITOS (extrema direita) */}
          <div
            aria-hidden="true"
            className="absolute left-[495px] top-[98px] z-[5] h-[210px] w-[100px] -rotate-[4deg] rounded-2xl border border-slate-200/90 bg-white p-2 shadow-md"
          >
            <p className="text-center text-[6.5px] font-extrabold tracking-wide text-brand-navy">
              AUTO<span className="text-brand-red">SINISTROS</span>
            </p>
            <div className="mt-1 rounded bg-brand-navy px-1.5 py-0.5 text-center text-[6.5px] font-bold text-white">
              DÉBITOS
            </div>
            <div className="mt-4 flex justify-center text-slate-400">
              <FileText className="h-7 w-7" />
            </div>
          </div>

          {/* Card 4 — GRAVAME */}
          <div
            aria-hidden="true"
            className="absolute left-[414px] top-[72px] z-[8] h-[238px] w-[112px] -rotate-[5deg] rounded-2xl border border-slate-200/90 bg-white p-2.5 shadow-lg"
          >
            <p className="text-center text-[7px] font-extrabold tracking-wide text-brand-navy">
              AUTO<span className="text-brand-red">SINISTROS</span>
            </p>
            <div className="mt-1.5 rounded bg-brand-navy px-1.5 py-0.5 text-center text-[7px] font-bold text-white">
              GRAVAME
            </div>
            <div className="mt-4 flex justify-center text-brand-navy">
              <Lock className="h-8 w-8" />
            </div>
          </div>

          {/* Card 3 — LEILÃO */}
          <div
            aria-hidden="true"
            className="absolute left-[316px] top-[46px] z-[11] h-[268px] w-[128px] -rotate-[6deg] rounded-2xl border border-slate-200 bg-white p-2.5 shadow-lg"
          >
            <p className="text-center text-[7.5px] font-extrabold tracking-wide text-brand-navy">
              AUTO<span className="text-brand-red">SINISTROS</span>
            </p>
            <div className="mt-1.5 rounded bg-brand-navy px-2 py-0.5 text-center text-[7.5px] font-bold text-white">
              LEILÃO
            </div>
            <div className="mt-4 flex justify-center text-amber-700">
              <Gavel className="h-9 w-9" />
            </div>
          </div>

          {/* Card 2 — HISTÓRICO DE SINISTRO */}
          <div
            aria-hidden="true"
            className="absolute left-[188px] top-[20px] z-[14] h-[305px] w-[152px] -rotate-[7deg] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl"
          >
            <p className="text-center text-[8px] font-extrabold tracking-wide text-brand-navy">
              AUTO<span className="text-brand-red">SINISTROS</span>
            </p>
            <div className="mt-1.5 rounded bg-brand-navy px-2 py-0.5 text-center text-[7.5px] font-bold text-white">
              HISTÓRICO DE SINISTRO
            </div>
            <ul className="mt-2.5 space-y-2 text-[9px] font-semibold text-slate-700">
              <li className="flex items-center gap-1.5">
                <CarFront className="h-3.5 w-3.5 shrink-0 text-brand-red" />
                <span>Sinistro / Acidente</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Gavel className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                <span>Leilão</span>
              </li>
              <li className="flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-brand-red" />
                <span>Perda Total</span>
              </li>
              <li className="flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-brand-red" />
                <span>Roubo e Furto</span>
              </li>
              <li className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span>Débitos e Restrições</span>
              </li>
            </ul>
          </div>

          {/* Card 1 (Frontal em Destaque) — RELATÓRIO VEICULAR COMPLETO */}
          <div className="absolute left-[8px] top-[14px] z-20 w-[214px] -rotate-[8deg] rounded-[24px] border-2 border-slate-200/90 bg-white p-2.5 shadow-2xl ring-1 ring-brand-red/20 transition-transform duration-300 hover:-rotate-[6deg]">
            <div className="flex items-center justify-center pb-1.5">
              <img
                src={brand.logoUrl}
                alt={brand.siteName}
                className="h-5 w-auto max-w-[130px] object-contain"
              />
            </div>

            <div className="rounded-md bg-brand-navy px-2 py-1 text-center text-[8px] font-bold tracking-wider text-white">
              RELATÓRIO VEICULAR COMPLETO
            </div>

            {/* Placa ao vivo + Check verde */}
            <div className="mt-2 flex items-center justify-between gap-1.5">
              <div className="flex-1 rounded-lg border-2 border-brand-navy bg-slate-50 px-2 py-0.5 text-center">
                <span className="block text-[6px] font-bold tracking-widest text-brand-navy">
                  BRASIL
                </span>
                <span className="font-mono text-[14px] font-extrabold tracking-widest text-slate-900">
                  {displayPlate}
                </span>
              </div>
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
                <Check className="h-4 w-4 stroke-[3]" />
              </div>
            </div>

            {/* ANTES (SINISTRO) */}
            <div className="relative mt-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <span className="absolute left-1.5 top-1.5 z-10 rounded-full bg-brand-red px-2 py-0.5 text-[7px] font-bold uppercase tracking-wide text-white shadow">
                Antes (Sinistro)
              </span>
              <img
                src="/landing/car-before-crash.jpg"
                alt="Veículo antes do reparo com sinistro"
                className="h-[82px] w-full object-cover"
              />
            </div>

            {/* Seta conectora */}
            <div className="relative -my-2 flex justify-end pr-2">
              <div className="z-20 flex h-5 w-5 items-center justify-center rounded-full bg-brand-red text-white shadow-md">
                <span className="text-[11px] font-bold leading-none">↓</span>
              </div>
            </div>

            {/* DEPOIS (RECONSTRUÍDO) */}
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <span className="absolute left-1.5 top-1.5 z-10 rounded-full bg-emerald-600 px-2 py-0.5 text-[7px] font-bold uppercase tracking-wide text-white shadow">
                Depois (Reconstruído)
              </span>
              <img
                src="/landing/car-after-rebuilt.jpg"
                alt="Veículo após reconstrução"
                className="h-[82px] w-full object-cover"
              />
            </div>
          </div>

          {/* SUV Azul-Marinho grande e proporcional à direita, alinhada à base do Card 1 */}
          <div className="pointer-events-none absolute bottom-[10px] left-[226px] z-30 w-[392px]">
            <img
              src="/landing/hero-suv.png"
              alt="SUV azul-marinho seminovo"
              className="w-full object-contain drop-shadow-[0_18px_20px_rgba(11,42,74,0.34)]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
