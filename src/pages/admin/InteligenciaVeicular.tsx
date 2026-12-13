import { VehicleIntelligenceView } from '@/components/common/VehicleIntelligenceView';

export function InteligenciaVeicular() {
  return (
    <VehicleIntelligenceView
      endpoint="/api/admin/intelligence"
      title="Inteligência Veicular"
      subtitle="Estatísticas agregadas de ocorrências, marcas, modelos, anos e distribuição geográfica de toda a plataforma."
    />
  );
}
