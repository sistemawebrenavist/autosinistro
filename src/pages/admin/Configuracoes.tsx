import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building, CreditCard, Plus, Save, Users } from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { formatDateTimeBr, maskCnpj, maskPhone } from '@/utils/masks';
import { UserRole } from '@/contexts/AuthContext';

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  lastLoginAt?: string | null;
}

const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Administrador',
  WHITE_LABEL_ADMIN: 'Parceiro White Label',
  REFERRAL_PARTNER: 'Parceiro Indicador',
  CLIENT_ADMIN: 'Administrador do Cliente',
  CLIENT_USER: 'Operador do Cliente',
};

export function Configuracoes() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'company' | 'payment' | 'users'>('company');

  const [companyForm, setCompanyForm] = useState({
    legalName: '',
    cnpj: '',
    supportEmail: '',
    supportPhone: '',
    termsUrl: '',
  });

  const [paymentForm, setPaymentForm] = useState({
    infinitePayHandle: '',
    minRechargeAmount: '',
    payoutMinAmount: '',
  });

  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    password: '',
    role: 'SUPER_ADMIN' as UserRole,
  });

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'primary';
    action: () => Promise<void>;
  } | null>(null);

  const settingsQuery = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: async () => {
      const { data } = await api.get<{ settings: Record<string, Record<string, string>> }>(
        '/api/admin/settings'
      );
      return data.settings;
    },
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: async () => {
      const { data } = await api.get<{ users: AdminUserRow[] }>('/api/admin/users');
      return data.users;
    },
  });

  useEffect(() => {
    if (!settingsQuery.data) return;
    if (settingsQuery.data.company) {
      setCompanyForm({
        legalName: settingsQuery.data.company.legalName || '',
        cnpj: settingsQuery.data.company.cnpj || '',
        supportEmail: settingsQuery.data.company.supportEmail || '',
        supportPhone: settingsQuery.data.company.supportPhone || '',
        termsUrl: settingsQuery.data.company.termsUrl || '',
      });
    }
    if (settingsQuery.data.payment) {
      setPaymentForm({
        infinitePayHandle: settingsQuery.data.payment.infinitePayHandle || '',
        minRechargeAmount: settingsQuery.data.payment.minRechargeAmount || '',
        payoutMinAmount: settingsQuery.data.payment.payoutMinAmount || '',
      });
    }
  }, [settingsQuery.data]);

  const saveSettingMutation = useMutation({
    mutationFn: async ({ key, value }: { key: string; value: unknown }) => {
      await api.put('/api/admin/settings', { key, value });
    },
    onSuccess: () => {
      toast.success('Configurações salvas e registradas na auditoria.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const createUserMutation = useMutation({
    mutationFn: async () => {
      await api.post('/api/admin/users', newUser);
    },
    onSuccess: () => {
      toast.success('Usuário criado com sucesso.');
      setNewUser({ name: '', email: '', password: '', role: 'SUPER_ADMIN' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/20';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Configurações</h1>
        <p className="mt-1 text-sm text-slate-600">
          Parâmetros institucionais, meios de pagamento (InfinitePay) e perfis de acesso.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'company', label: 'Dados da Empresa', icon: Building },
          { id: 'payment', label: 'Pagamentos (InfinitePay)', icon: CreditCard },
          { id: 'users', label: 'Perfis de Acesso', icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium ${
                tab === t.id
                  ? 'bg-brand-navy text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'company' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingMutation.mutate({ key: 'company', value: companyForm });
          }}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Razão social</label>
              <input
                value={companyForm.legalName}
                onChange={(e) => setCompanyForm({ ...companyForm, legalName: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">CNPJ</label>
              <input
                value={companyForm.cnpj}
                onChange={(e) => setCompanyForm({ ...companyForm, cnpj: maskCnpj(e.target.value) })}
                placeholder="00.000.000/0000-00"
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">E-mail de atendimento</label>
              <input
                type="email"
                value={companyForm.supportEmail}
                onChange={(e) => setCompanyForm({ ...companyForm, supportEmail: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Telefone de atendimento</label>
              <input
                value={companyForm.supportPhone}
                onChange={(e) =>
                  setCompanyForm({ ...companyForm, supportPhone: maskPhone(e.target.value) })
                }
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Link de termos de uso e privacidade
              </label>
              <input
                type="url"
                value={companyForm.termsUrl}
                onChange={(e) => setCompanyForm({ ...companyForm, termsUrl: e.target.value })}
                placeholder="https://autosinistros.com.br/termos"
                className={inputClass}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saveSettingMutation.isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-hover"
            >
              <Save className="h-4 w-4" />
              <span>Salvar dados da empresa</span>
            </button>
          </div>
        </form>
      )}

      {tab === 'payment' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveSettingMutation.mutate({ key: 'payment', value: paymentForm });
          }}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Identificador InfinitePay (Handle)
              </label>
              <input
                value={paymentForm.infinitePayHandle}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, infinitePayHandle: e.target.value })
                }
                placeholder="sua-conta-infinitepay"
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Recarga mínima pré-pago (R$)
              </label>
              <input
                type="number"
                step="0.01"
                value={paymentForm.minRechargeAmount}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, minRechargeAmount: e.target.value })
                }
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Valor mínimo para solicitação de repasse (R$)
              </label>
              <input
                type="number"
                step="0.01"
                value={paymentForm.payoutMinAmount}
                onChange={(e) =>
                  setPaymentForm({ ...paymentForm, payoutMinAmount: e.target.value })
                }
                className={`${inputClass} tabular-nums`}
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saveSettingMutation.isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-hover"
            >
              <Save className="h-4 w-4" />
              <span>Salvar parâmetros financeiros</span>
            </button>
          </div>
        </form>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createUserMutation.mutate();
            }}
            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-5"
          >
            <input
              required
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              placeholder="Nome completo *"
              className={inputClass}
            />
            <input
              type="email"
              required
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              placeholder="E-mail *"
              className={inputClass}
            />
            <input
              type="password"
              required
              minLength={8}
              value={newUser.password}
              onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
              placeholder="Senha (mín. 8 caract.) *"
              className={inputClass}
            />
            <select
              value={newUser.role}
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
              className={inputClass}
            >
              {Object.entries(ROLE_LABELS).map(([role, label]) => (
                <option key={role} value={role}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={createUserMutation.isPending}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Criar usuário</span>
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Usuário</th>
                  <th className="px-4 py-3">Perfil de Acesso</th>
                  <th className="px-4 py-3">Último acesso</th>
                  <th className="px-4 py-3">Situação</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {usersQuery.data?.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{ROLE_LABELS[u.role]}</td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {formatDateTimeBr(u.lastLoginAt)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {u.isActive ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            title: u.isActive ? `Desativar acesso de "${u.name}"?` : `Reativar acesso de "${u.name}"?`,
                            description: u.isActive
                              ? 'Este usuário não conseguirá mais acessar o sistema até ser reativado.'
                              : 'Este usuário voltará a ter acesso com seu perfil configurado.',
                            confirmLabel: u.isActive ? 'Desativar' : 'Reativar',
                            variant: u.isActive ? 'danger' : 'primary',
                            action: async () => {
                              await api.patch(`/api/admin/users/${u.id}/toggle`);
                              toast.success('Situação do usuário atualizada.');
                              void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
                            },
                          })
                        }
                        className="rounded-lg px-2.5 py-1 text-xs font-medium text-brand-navy hover:bg-slate-100"
                      >
                        {u.isActive ? 'Desativar' : 'Reativar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {confirmState && (
        <ConfirmModal
          open={confirmState.open}
          onOpenChange={(open) => setConfirmState(open ? confirmState : null)}
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          variant={confirmState.variant}
          onConfirm={async () => {
            await confirmState.action();
            setConfirmState(null);
          }}
        />
      )}
    </div>
  );
}
