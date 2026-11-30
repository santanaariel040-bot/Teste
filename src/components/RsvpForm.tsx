import React, {useState} from 'react';
import {AlertCircle, ArrowRight, Loader2, Mail, Phone, User} from 'lucide-react';
import type {RsvpConfirmation} from '../types';

interface RsvpFormProps {
  onSuccess: (confirmation: RsvpConfirmation) => void;
}

function formatBrazilianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export const RsvpForm: React.FC<RsvpFormProps> = ({onSuccess}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<{
    fullName?: string;
    email?: string;
    phone?: string;
    submit?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): boolean => {
    const nextErrors: typeof errors = {};
    const trimmedName = fullName.trim().replace(/\s+/g, ' ');
    const trimmedEmail = email.trim();
    const phoneDigits = phone.replace(/\D/g, '');

    if (trimmedName.length < 3 || !trimmedName.includes(' ')) {
      nextErrors.fullName = 'Informe seu nome completo (nome e sobrenome).';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      nextErrors.email = 'Informe um endereço de e-mail válido.';
    }

    if (phoneDigits.length < 10 || phoneDigits.length > 11) {
      nextErrors.phone = 'Informe um número de telefone válido com DDD.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatBrazilianPhone(e.target.value);
    setPhone(formatted);
    if (errors.phone) {
      setErrors((prev) => ({...prev, phone: undefined}));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setErrors({});

    try {
      const response = await fetch('/api/rsvp', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          fullName: fullName.trim().replace(/\s+/g, ' '),
          email: email.trim(),
          phone: phone.trim(),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrors({submit: data.error || 'Não foi possível confirmar sua presença.'});
        return;
      }

      onSuccess(data as RsvpConfirmation);
    } catch {
      setErrors({submit: 'Erro de conexão ao enviar sua confirmação. Tente novamente.'});
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="space-y-2">
        <label htmlFor="rsvp-full-name" className="block text-sm font-medium text-[#26140E]">
          Nome completo
        </label>
        <div className="relative">
          <User
            className="w-4 h-4 text-[#8C7467] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="rsvp-full-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            placeholder="Ex.: Maria Clara Spinassi"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (errors.fullName) setErrors((prev) => ({...prev, fullName: undefined}));
            }}
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? 'error-full-name' : undefined}
            className={`w-full min-h-[48px] pl-11 pr-4 py-3 bg-[#FAF8F5] border rounded-lg text-[15px] text-[#26140E] placeholder:text-[#9D8A7E] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B68A35] ${
              errors.fullName ? 'border-[#A63A2B]' : 'border-[#DDD4C8] hover:border-[#B68A35]'
            }`}
          />
        </div>
        {errors.fullName && (
          <p id="error-full-name" className="flex items-center gap-1.5 text-xs text-[#A63A2B]">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.fullName}</span>
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="rsvp-email" className="block text-sm font-medium text-[#26140E]">
          E-mail
        </label>
        <div className="relative">
          <Mail
            className="w-4 h-4 text-[#8C7467] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="rsvp-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="nome@exemplo.com.br"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({...prev, email: undefined}));
            }}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'error-email' : undefined}
            className={`w-full min-h-[48px] pl-11 pr-4 py-3 bg-[#FAF8F5] border rounded-lg text-[15px] text-[#26140E] placeholder:text-[#9D8A7E] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B68A35] ${
              errors.email ? 'border-[#A63A2B]' : 'border-[#DDD4C8] hover:border-[#B68A35]'
            }`}
          />
        </div>
        {errors.email && (
          <p id="error-email" className="flex items-center gap-1.5 text-xs text-[#A63A2B]">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.email}</span>
          </p>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="rsvp-phone" className="block text-sm font-medium text-[#26140E]">
          Número de telefone
        </label>
        <div className="relative">
          <Phone
            className="w-4 h-4 text-[#8C7467] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="rsvp-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            placeholder="(12) 99999-9999"
            value={phone}
            onChange={handlePhoneChange}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'error-phone' : undefined}
            className={`w-full min-h-[48px] pl-11 pr-4 py-3 bg-[#FAF8F5] border rounded-lg text-[15px] text-[#26140E] font-mono tabular-nums placeholder:font-sans placeholder:text-[#9D8A7E] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B68A35] ${
              errors.phone ? 'border-[#A63A2B]' : 'border-[#DDD4C8] hover:border-[#B68A35]'
            }`}
          />
        </div>
        {errors.phone && (
          <p id="error-phone" className="flex items-center gap-1.5 text-xs text-[#A63A2B]">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{errors.phone}</span>
          </p>
        )}
      </div>

      {errors.submit && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-lg border border-[#A63A2B]/30 bg-[#FDF3F2] text-sm text-[#8F2B1D]"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <span>{errors.submit}</span>
        </div>
      )}

      <div className="pt-2">
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#3B1E14] text-[#FAF8F5] text-sm font-semibold hover:bg-[#26140E] active:scale-[0.99] transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3B1E14]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Confirmando e gerando QR Code...</span>
            </>
          ) : (
            <>
              <span>Confirmar Presença e Gerar QR Code</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </form>
  );
};
