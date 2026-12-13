interface HeroReportDeckProps {
  previewPlate?: string;
}

export function HeroReportDeck(_props: HeroReportDeckProps) {
  return (
    <div className="relative mx-auto w-full max-w-[650px] select-none">
      <img
        src="/landing/hero-report-volvo.png"
        alt="Relatório Veicular Completo AutoSinistros com histórico de sinistro, leilão, gravame e débitos"
        loading="eager"
        decoding="async"
        className="h-auto w-full object-contain drop-shadow-[0_14px_24px_rgba(11,42,74,0.12)]"
      />
    </div>
  );
}
