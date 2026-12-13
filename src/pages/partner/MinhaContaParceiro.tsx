import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Landmark, Lock, Save, UserCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { AddressCepField, AddressValue } from '@/components/common/AddressCepField';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import {
  formatDateTimeBr,
  maskBankAccount,
  maskBankAgency,
  maskCep,
  maskCpf,
  maskCpfCnpj,
  maskPhone,
  maskPixKey,
  onlyDigits,
  PixKeyType,
} from '@/utils/masks';

interface BankItem {
  code: number | null;
  ispb: string;
  name: string;
}

export function MinhaContaParceiro() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'pessoal' | 'comercial' | 'bancario' | 'seguranca'>('pessoal');

  const [address, setAddress] = useState<AddressValue>({
    zipCode: '',
    street: '',
    number: '',
    complement: '',
    neighborhood: '',
    city: '',
    state: '',
  });

  const [bankForm, setBankForm] = useState({
    bankHolderName: '',
    bankHolderDoc: '',
    bankCode: '',
    bankName: '',
    bankAgency: '',
    bankAccount: '',
    pixKeyType: 'CPF' as PixKeyType,
    pixKey: '',
  });

  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [confirmBankOpen, setConfirmBankOpen] = useState(false);

  const accountQuery = useQuery({
    queryKey: ['partner', 'account'],
    queryFn: async () => {
      const { data } = await api.get<{
        partner: Record<string, string | null>;
        accessLogs: Array<{ id: string; ipAddress?: string | null; success: boolean; createdAt: string }>;
      }>('/api/partner/account');
      return data;
    },
  });

  const banksQuery = useQuery({
    queryKey: ['utils', 'banks'],
    queryFn: async () => {
      const { data } = await api.get<{ banks: BankItem[] }>('/api/utils/banks');
      return data.banks;
    },
    staleTime: 1000 * 60 * 60,
  });

  useEffect(() => {
    const p = accountQuery.data?.partner;
    if (!p) return;
    setAddress({
      zipCode: p.zipCode ? maskCep(p.zipCode) : '',
      street: p.street || '',
      number: p.number || '',
      complement: p.complement || '',
      neighborhood: p.neighborhood || '',
      city: p.city || '',
      state: p.state || '',
    });
    setBankForm({
      bankHolderName: p.bankHolderName || p.responsibleName || '',
      bankHolderDoc: p.bankHolderDoc ? maskCpfCnpj(p.bankHolderDoc) : '',
      bankCode: p.bankCode || '',
      bankName: p.bankName || '',
      bankAgency: p.bankAgency || '',
      bankAccount: p.bankAccount || '',
      pixKeyType: (p.pixKeyType as PixKeyType) || 'CPF',
      pixKey: p.pixKey || '',
    });
  }, [accountQuery.data]);

  const p = accountQuery.data?.partner;
  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Minha Conta</h1>
        <p className="mt-1 text-sm text-slate-600">
          Mantenha seus dados cadastrais, conta bancária/Pix e segurança sempre atualizados.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'pessoal', label: 'Dados Pessoais', icon: UserCircle2 },
          { id: 'comercial', label: 'Dados Comerciais', icon: Building2 },
          { id: 'bancario', label: 'Dados Bancários e Pix', icon: Landmark },
          { id: 'seguranca', label: 'Segurança', icon: Lock },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium ${
                tab === t.id ? 'bg-brand-navy text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'pessoal' && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6">
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Responsável</dt>
              <dd className="font-semibold text-slate-900">{p?.responsibleName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">CPF</dt>
              <dd className="font-medium tabular-nums text-slate-900">
                {p?.responsibleCpf ? maskCpf(p.responsibleCpf) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">E-mail</dt>
              <dd className="font-medium text-slate-900">{p?.responsibleEmail || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Telefone</dt>
              <dd className="font-medium tabular-nums text-slate-900">
                {p?.responsiblePhone ? maskPhone(p.responsiblePhone) : '—'}
              </dd>
            </div>
          </dl>

          <AddressCepField value={address} onChange={setAddress} />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={async () => {
                try {
                  await api.put('/api/partner/account/address', address);
                  toast.success('Endereço atualizado.');
                  void queryClient.invalidateQueries({ queryKey: ['partner', 'account'] });
                } catch (err) {
                  toast.error(getFriendlyErrorMessage(err));
                }
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-hover"
            >
              <Save className="h-4 w-4" />
              <span>Salvar endereço</span>
            </button>
          </div>
        </div>
      )}

      {tab === 'comercial' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Nome da operação</dt>
              <dd className="font-semibold text-slate-900">{p?.siteName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Domínio próprio</dt>
              <dd className="font-medium text-brand-navy">{p?.customDomain || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">E-mail de atendimento</dt>
              <dd className="text-slate-900">{p?.supportEmail || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Telefone comercial</dt>
              <dd className="tabular-nums text-slate-900">
                {p?.supportPhone ? maskPhone(p.supportPhone) : '—'}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {tab === 'bancario' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Titular *</label>
              <input
                value={bankForm.bankHolderName}
                onChange={(e) => setBankForm({ ...bankForm, bankHolderName: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">CPF / CNPJ do titular *</label>
              <input
                value={bankForm.bankHolderDoc}
                onChange={(e) =>
                  setBankForm({ ...bankForm, bankHolderDoc: maskCpfCnpj(e.target.value) })
                }
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Banco (lista oficial)</label>
              <select
                value={bankForm.bankCode}
                onChange={(e) => {
                  const found = banksQuery.data?.find((b) => String(b.code || b.ispb) === e.target.value);
                  setBankForm({
                    ...bankForm,
                    bankCode: e.target.value,
                    bankName: found?.name || '',
                  });
                }}
                className={inputClass}
              >
                <option value="">Selecione o banco</option>
                {banksQuery.data?.map((b) => (
                  <option key={b.ispb} value={String(b.code || b.ispb)}>
                    {b.code ? `${String(b.code).padStart(3, '0')} — ${b.name}` : b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Agência</label>
                <input
                  value={bankForm.bankAgency}
                  onChange={(e) =>
                    setBankForm({ ...bankForm, bankAgency: maskBankAgency(e.target.value) })
                  }
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Conta</label>
                <input
                  value={bankForm.bankAccount}
                  onChange={(e) =>
                    setBankForm({ ...bankForm, bankAccount: maskBankAccount(e.target.value) })
                  }
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Tipo de chave Pix</label>
              <select
                value={bankForm.pixKeyType}
                onChange={(e) =>
                  setBankForm({ ...bankForm, pixKeyType: e.target.value as PixKeyType, pixKey: '' })
                }
                className={inputClass}
              >
                <option value="CPF">CPF</option>
                <option value="CNPJ">CNPJ</option>
                <option value="PHONE">Telefone</option>
                <option value="EMAIL">E-mail</option>
                <option value="RANDOM">Chave aleatória</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Chave Pix</label>
              <input
                value={bankForm.pixKey}
                onChange={(e) =>
                  setBankForm({
                    ...bankForm,
                    pixKey: maskPixKey(e.target.value, bankForm.pixKeyType),
                  })
                }
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setConfirmBankOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-hover"
            >
              <Save className="h-4 w-4" />
              <span>Salvar dados bancários</span>
            </button>
          </div>
        </div>
      )}

      {tab === 'seguranca' && (
        <div className="space-y-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.post('/api/auth/change-password', pwdForm);
                toast.success('Senha alterada com sucesso.');
                setPwdForm({ currentPassword: '', newPassword: '' });
              } catch (err) {
                toast.error(getFriendlyErrorMessage(err));
              }
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-6"
          >
            <h2 className="text-base font-semibold text-slate-900">Alterar senha</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="password"
                required
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                placeholder="Senha atual *"
                className={inputClass}
              />
              <input
                type="password"
                required
                minLength={8}
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                placeholder="Nova senha (mín. 8 caracteres) *"
                className={inputClass}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white"
              >
                Atualizar senha
              </button>
            </div>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-5 py-3">
              <h3 className="text-sm font-semibold text-slate-900">Histórico de acessos</h3>
            </div>
            <ul className="divide-y divide-slate-200 text-xs">
              {accountQuery.data?.accessLogs.map((log) => (
                <li key={log.id} className="flex items-center justify-between px-5 py-2.5">
                  <span className="tabular-nums text-slate-600">{formatDateTimeBr(log.createdAt)}</span>
                  <span className="font-mono text-slate-500">{log.ipAddress || '—'}</span>
                  <span className={log.success ? 'text-emerald-700' : 'text-brand-red'}>
                    {log.success ? 'Acesso autorizado' : 'Tentativa recusada'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <ConfirmModal
        open={confirmBankOpen}
        onOpenChange={setConfirmBankOpen}
        title="Confirmar alteração dos dados bancários?"
        description="Esta alteração será registrada na auditoria e passará a ser utilizada nas suas próximas solicitações de repasse."
        confirmLabel="Confirmar alteração"
        variant="warning"
        onConfirm={async () => {
          try {
            await api.put('/api/partner/account/bank', {
              ...bankForm,
              bankHolderDoc: onlyDigits(bankForm.bankHolderDoc),
            });
            toast.success('Dados bancários atualizados.');
            setConfirmBankOpen(false);
            void queryClient.invalidateQueries({ queryKey: ['partner', 'account'] });
          } catch (err) {
            toast.error(getFriendlyErrorMessage(err));
          }
        }}
      />
    </div>
  );
}
