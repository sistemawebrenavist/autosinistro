import { FolderOpen } from 'lucide-react';

interface ModulePlaceholderProps {
  title: string;
  description: string;
}

export function ModulePlaceholder({ title, description }: ModulePlaceholderProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>

      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-brand-navy">
          <FolderOpen className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-base font-semibold text-slate-900">Nenhum dado cadastrado ainda</h2>
        <p className="mt-1 max-w-md text-sm text-slate-500">
          Esta área será alimentada exclusivamente com os registros reais salvos no banco de dados.
        </p>
      </div>
    </div>
  );
}
