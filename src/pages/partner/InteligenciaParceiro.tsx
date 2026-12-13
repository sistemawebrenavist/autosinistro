import { VehicleIntelligenceView } from '@/components/common/VehicleIntelligenceView';

export function InteligenciaParceiro() {
  return (
    <VehicleIntelligenceView
      endpoint="/api/partner/intelligence"
      title="Inteligência Veicular e Geográfica"
      subtitle="Conheça o perfil dos veículos pesquisados pelos seus clientes, ocorrências e distribuição por estado e cidade."
    />
  );
}
