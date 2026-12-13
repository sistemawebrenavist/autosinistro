import { useState } from 'react';
import * as AlertDialog from '@radix-ui/react-alert-dialog';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';

export type ConfirmVariant = 'danger' | 'warning' | 'primary';

export interface ConfirmModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  isLoading?: boolean;
  onConfirm: (reason?: string) => void | Promise<void>;
}

export function ConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  variant = 'danger',
  requireReason = false,
  reasonLabel = 'Motivo da ação',
  reasonPlaceholder = 'Descreva brevemente o motivo para registro na auditoria...',
  isLoading = false,
  onConfirm,
}: ConfirmModalProps) {
  const [reason, setReason] = useState('');

  const handleConfirm = async () => {
    if (requireReason && !reason.trim()) return;
    await onConfirm(requireReason ? reason.trim() : undefined);
    setReason('');
  };

  const icon =
    variant === 'danger' ? (
      <ShieldAlert className="h-5 w-5 text-brand-red" aria-hidden="true" />
    ) : variant === 'warning' ? (
      <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden="true" />
    ) : (
      <CheckCircle2 className="h-5 w-5 text-brand-navy" aria-hidden="true" />
    );

  const confirmClasses =
    variant === 'danger'
      ? 'bg-brand-red hover:bg-brand-red-hover text-white'
      : variant === 'warning'
        ? 'bg-amber-600 hover:bg-amber-700 text-white'
        : 'bg-brand-navy hover:bg-brand-navy-hover text-white';

  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] transition-opacity" />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-slate-200 bg-white p-6 shadow-xl focus:outline-none">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100">
              {icon}
            </div>
            <div className="flex-1">
              <AlertDialog.Title className="text-base font-semibold text-slate-900">
                {title}
              </AlertDialog.Title>
              <AlertDialog.Description className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {description}
              </AlertDialog.Description>
            </div>
          </div>

          {requireReason && (
            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                {reasonLabel} <span className="text-brand-red">*</span>
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={reasonPlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/20"
              />
            </div>
          )}

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <AlertDialog.Cancel asChild>
              <button
                type="button"
                disabled={isLoading}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-navy/30 disabled:opacity-50"
              >
                {cancelLabel}
              </button>
            </AlertDialog.Cancel>
            <button
              type="button"
              disabled={isLoading || (requireReason && !reason.trim())}
              onClick={handleConfirm}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${confirmClasses}`}
            >
              {isLoading ? 'Processando...' : confirmLabel}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
