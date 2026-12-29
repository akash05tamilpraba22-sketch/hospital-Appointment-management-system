import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { Loader2 } from 'lucide-react';
import { useLanguage, type TranslationKey } from '../../context/LanguageContext';
import type { AppointmentStatus, Doctor, QueueStatus } from '../../types/models';

export function MediCareLogo({
  compact = false,
  inverted = false,
}: {
  compact?: boolean;
  inverted?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M16 3L5 7.5V15.4C5 22.1 9.6 27.9 16 29.5C22.4 27.9 27 22.1 27 15.4V7.5L16 3Z"
          fill={inverted ? '#F6E9EE' : '#521D32'}
        />
        <path
          d="M16 10.5V21.5M10.5 16H21.5"
          stroke={inverted ? '#521D32' : '#FFFFFF'}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      {!compact && (
        <span
          className={`text-base sm:text-lg font-bold tracking-tight ${
            inverted ? 'text-white' : 'text-[#521D32]'
          }`}
        >
          {t('brand')}
        </span>
      )}
    </span>
  );
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'text-[#B45309]',
  confirmed: 'text-[#A34F6B]',
  checked_in: 'text-[#6B2843]',
  completed: 'text-[#521D32]',
  rejected: 'text-[#9F1239]',
  cancelled: 'text-[#6B646D]',
  waiting: 'text-[#B45309]',
  called: 'text-[#A34F6B]',
  in_consultation: 'text-[#521D32]',
  skipped: 'text-[#6B646D]',
  success: 'text-[#521D32]',
  blocked: 'text-[#9F1239]',
  failure: 'text-[#9F1239]',
};

export function StatusText({ status }: { status: AppointmentStatus | QueueStatus | string }) {
  const { t } = useLanguage();
  const key = `status_${status}` as TranslationKey;
  const translated = t(key);
  const label = translated && translated !== key ? translated : status;
  const colorClass = STATUS_COLORS[status] || 'text-[#28242A]';
  return <span className={`text-xs font-semibold whitespace-nowrap ${colorClass}`}>{label}</span>;
}

export function StatMetric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail?: string;
}) {
  return (
    <div className="bg-white border border-[#E9DCE2] rounded-2xl p-5 shadow-[0_1px_3px_rgba(82,29,50,0.04)]">
      <p className="text-xs font-medium text-[#6B5F66]">{label}</p>
      <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#521D32] tabular-nums">
        {value}
      </p>
      {detail && <p className="mt-1.5 text-xs text-[#7D6F77]">{detail}</p>}
    </div>
  );
}

export function DoctorAvatar({
  doctor,
  size = 'md',
}: {
  doctor: Doctor;
  size?: 'sm' | 'md' | 'lg' | 'card';
}) {
  const initials = doctor.user.full_name
    .replace(/^Dr\.\s*/i, '')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const dimensions =
    size === 'sm'
      ? 'w-10 h-10 rounded-full text-xs'
      : size === 'md'
        ? 'w-14 h-14 rounded-xl text-sm'
        : size === 'lg'
          ? 'w-24 h-24 rounded-2xl text-xl'
          : 'w-full h-24 rounded-t-2xl text-xl';

  return (
    <div
      className={`${dimensions} bg-gradient-to-br from-[#521D32] to-[#A34F6B] text-white font-semibold flex items-center justify-center shrink-0 tracking-wide`}
      aria-label={doctor.user.full_name}
    >
      {initials}
    </div>
  );
}

export function QRCodeCanvas({ value, size = 180 }: { value: string; size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current || !value) return;
    void QRCode.toCanvas(canvasRef.current, value, {
      width: size,
      margin: 2,
      color: { dark: '#521D32', light: '#FFFFFF' },
    });
  }, [value, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      className="rounded-xl border border-[#E9DCE2] bg-white"
      aria-label="Appointment QR Check-In Code"
    />
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-[#E9DCE2] rounded-2xl px-6 py-12 text-center">
      <h3 className="text-base font-semibold text-[#521D32]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#6B5F66] max-w-md mx-auto leading-relaxed">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function LoadingState({ label }: { label?: string }) {
  const { t } = useLanguage();
  return (
    <div className="bg-white border border-[#E9DCE2] rounded-2xl px-6 py-12 flex items-center justify-center gap-3 text-sm text-[#6B5F66]">
      <Loader2 className="w-4 h-4 animate-spin text-[#A34F6B]" />
      <span>{label || t('loading')}</span>
    </div>
  );
}

export function AppointmentStatusChart({
  counts,
}: {
  counts: { label: string; value: number; barColor: string }[];
}) {
  const maxVal = Math.max(...counts.map((c) => c.value), 1);
  return (
    <div className="space-y-4">
      {counts.map((item) => {
        const pct = Math.round((item.value / maxVal) * 100);
        return (
          <div key={item.label}>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-[#28242A]">{item.label}</span>
              <span className="font-mono font-semibold text-[#521D32] tabular-nums">{item.value}</span>
            </div>
            <div className="h-2.5 w-full bg-[#F6E9EE] rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${item.barColor}`}
                style={{ width: `${Math.max(pct, item.value > 0 ? 6 : 0)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
