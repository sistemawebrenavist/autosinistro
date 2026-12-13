import { useRef, useState } from 'react';
import { Loader2, MapPin, Search } from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { isValidCep, maskCep, onlyDigits } from '@/utils/masks';

export interface AddressValue {
  zipCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
}

export const UF_OPTIONS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO',
  'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI',
  'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;

interface AddressCepFieldProps {
  value: AddressValue;
  onChange: (next: AddressValue) => void;
  disabled?: boolean;
  required?: boolean;
}

export function AddressCepField({
  value,
  onChange,
  disabled = false,
  required = true,
}: AddressCepFieldProps) {
  const [searching, setSearching] = useState(false);
  const numberInputRef = useRef<HTMLInputElement>(null);

  const lookupCep = async (rawCep: string) => {
    const digits = onlyDigits(rawCep);
    if (!isValidCep(digits)) return;

    setSearching(true);
    try {
      const { data } = await api.get<{
        cep: string;
        street: string;
        neighborhood: string;
        city: string;
        state: string;
      }>(`/api/utils/cep/${digits}`);

      onChange({
        ...value,
        zipCode: maskCep(data.cep || digits),
        street: data.street || value.street,
        neighborhood: data.neighborhood || value.neighborhood,
        city: data.city || value.city,
        state: data.state || value.state,
      });

      setTimeout(() => numberInputRef.current?.focus(), 50);
    } catch (error) {
      toast.warning(
        getFriendlyErrorMessage(
          error,
          'Não localizamos esse CEP automaticamente. Você pode preencher o endereço manualmente.'
        )
      );
    } finally {
      setSearching(false);
    }
  };

  const handleCepChange = (raw: string) => {
    const masked = maskCep(raw);
    onChange({ ...value, zipCode: masked });
    if (onlyDigits(masked).length === 8) {
      void lookupCep(masked);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/20 disabled:bg-slate-50 disabled:text-slate-500';

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
        <MapPin className="h-4 w-4 text-brand-navy" aria-hidden="true" />
        <span>Endereço e CEP</span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-4">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            CEP {required && <span className="text-brand-red">*</span>}
          </label>
          <div className="flex gap-1.5">
            <input
              type="text"
              inputMode="numeric"
              value={value.zipCode}
              onChange={(e) => handleCepChange(e.target.value)}
              placeholder="00000-000"
              disabled={disabled}
              required={required}
              className={`${inputClass} tabular-nums`}
            />
            <button
              type="button"
              onClick={() => void lookupCep(value.zipCode)}
              disabled={disabled || searching || !isValidCep(value.zipCode)}
              aria-label="Buscar endereço pelo CEP"
              className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50"
            >
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <div className="sm:col-span-6">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Logradouro {required && <span className="text-brand-red">*</span>}
          </label>
          <input
            type="text"
            value={value.street}
            onChange={(e) => onChange({ ...value, street: e.target.value })}
            placeholder="Rua, Avenida, Travessa..."
            disabled={disabled}
            required={required}
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Número {required && <span className="text-brand-red">*</span>}
          </label>
          <input
            ref={numberInputRef}
            type="text"
            value={value.number}
            onChange={(e) => onChange({ ...value, number: e.target.value })}
            placeholder="Nº ou S/N"
            disabled={disabled}
            required={required}
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-4">
          <label className="mb-1 block text-xs font-medium text-slate-700">Complemento</label>
          <input
            type="text"
            value={value.complement}
            onChange={(e) => onChange({ ...value, complement: e.target.value })}
            placeholder="Sala, bloco, apto..."
            disabled={disabled}
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Bairro {required && <span className="text-brand-red">*</span>}
          </label>
          <input
            type="text"
            value={value.neighborhood}
            onChange={(e) => onChange({ ...value, neighborhood: e.target.value })}
            placeholder="Bairro"
            disabled={disabled}
            required={required}
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            Cidade {required && <span className="text-brand-red">*</span>}
          </label>
          <input
            type="text"
            value={value.city}
            onChange={(e) => onChange({ ...value, city: e.target.value })}
            placeholder="Cidade"
            disabled={disabled}
            required={required}
            className={inputClass}
          />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-xs font-medium text-slate-700">
            UF {required && <span className="text-brand-red">*</span>}
          </label>
          <select
            value={value.state}
            onChange={(e) => onChange({ ...value, state: e.target.value })}
            disabled={disabled}
            required={required}
            className={inputClass}
          >
            <option value="">UF</option>
            {UF_OPTIONS.map((uf) => (
              <option key={uf} value={uf}>
                {uf}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
