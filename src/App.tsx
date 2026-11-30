import React, {useEffect, useState} from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MapPin,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import {DigitalPass} from './components/DigitalPass';
import {RsvpForm} from './components/RsvpForm';
import {SpinassiLogo} from './components/SpinassiLogo';
import type {RsvpConfirmation, TicketLookupResult} from './types';

const HERO_IMAGE = '/src/assets/images/spinassi_atelier_hero_1796062205009.jpg';
const EXPERIENCE_IMAGE = '/src/assets/images/spinassi_cacao_pouring_1796062205224.jpg';

export default function App() {
  const [confirmation, setConfirmation] = useState<RsvpConfirmation | null>(null);
  const [isTicketRoute, setIsTicketRoute] = useState(false);
  const [ticketLookup, setTicketLookup] = useState<TicketLookupResult | null>(null);
  const [ticketLookupError, setTicketLookupError] = useState<string | null>(null);
  const [loadingTicketLookup, setLoadingTicketLookup] = useState(false);
  const [confirmingEntry, setConfirmingEntry] = useState(false);
  const [confirmEntryError, setConfirmEntryError] = useState<string | null>(null);

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [expImgFailed, setExpImgFailed] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ticketParam = params.get('ticket');
    const sigParam = params.get('sig') || '';

    if (ticketParam) {
      setIsTicketRoute(true);
      setLoadingTicketLookup(true);
      fetch(
        `/api/ticket/${encodeURIComponent(ticketParam)}?sig=${encodeURIComponent(sigParam)}`
      )
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || 'Convite não encontrado.');
          }
          setTicketLookup(data as TicketLookupResult);
        })
        .catch((err: unknown) => {
          setTicketLookupError(
            err instanceof Error ? err.message : 'Não foi possível validar o convite.'
          );
        })
        .finally(() => {
          setLoadingTicketLookup(false);
        });
    }
  }, []);

  const handleConfirmEntry = async () => {
    if (!ticketLookup) return;
    setConfirmingEntry(true);
    setConfirmEntryError(null);
    try {
      const res = await fetch(
        `/api/ticket/${encodeURIComponent(ticketLookup.ticketCode)}/confirm`,
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({sig: ticketLookup.signature}),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setConfirmEntryError(data.error || 'Não foi possível confirmar a entrada.');
        return;
      }
      setTicketLookup(data as TicketLookupResult);
    } catch {
      setConfirmEntryError('Erro de conexão ao confirmar a entrada.');
    } finally {
      setConfirmingEntry(false);
    }
  };

  const handleRsvpSuccess = (result: RsvpConfirmation) => {
    setTicketLookup(null);
    setTicketLookupError(null);
    setIsTicketRoute(false);
    setConfirmation(result);
    const el = document.getElementById('confirmacao');
    if (el) {
      el.scrollIntoView({behavior: 'smooth'});
    }
  };

  const clearTicketQueryAndReset = () => {
    setConfirmation(null);
    setTicketLookup(null);
    setTicketLookupError(null);
    setConfirmEntryError(null);
    setIsTicketRoute(false);
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  // Dedicated QR Code Confirmation Landing Page when scanning the QR Code
  if (isTicketRoute) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#26140E]">
        <header className="border-b border-[#E6DFD6] bg-white">
          <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
            <span className="font-serif text-xl font-bold tracking-tight text-[#26140E] whitespace-nowrap">
              Spinassi Chocolate
            </span>
            <button
              type="button"
              onClick={clearTicketQueryAndReset}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#5D483E] hover:text-[#26140E] transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Página do Evento</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 py-10">
          <div className="w-full max-w-lg">
            {loadingTicketLookup ? (
              <div className="p-10 rounded-xl border border-[#DDD4C8] bg-white text-center space-y-3">
                <QrCode className="w-8 h-8 mx-auto text-[#3B1E14]" aria-hidden="true" />
                <p className="text-sm font-medium text-[#26140E]">
                  Validando QR Code da Spinassi Chocolate...
                </p>
              </div>
            ) : ticketLookupError ? (
              <div className="p-8 rounded-xl border border-[#A63A2B]/30 bg-white text-center space-y-5">
                <AlertCircle className="w-10 h-10 mx-auto text-[#A63A2B]" aria-hidden="true" />
                <div className="space-y-1.5">
                  <h1 className="font-serif text-3xl font-semibold text-[#26140E]">
                    QR Code não validado
                  </h1>
                  <p className="text-sm text-[#8F2B1D]">{ticketLookupError}</p>
                </div>
                <button
                  type="button"
                  onClick={clearTicketQueryAndReset}
                  className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#3B1E14] text-[#FAF8F5] text-sm font-semibold hover:bg-[#26140E] transition-colors cursor-pointer"
                >
                  Ir para Confirmação de Presença
                </button>
              </div>
            ) : ticketLookup ? (
              <div className="rounded-xl border border-[#DDD4C8] bg-white overflow-hidden">
                <div className="bg-white px-6 py-6 text-center border-b-2 border-[#C89B3C]">
                  <SpinassiLogo variant="crest" className="mx-auto" />
                </div>

                <div className="p-6 sm:p-8 text-center space-y-6">
                  <div className="space-y-2">
                    <p className="text-xs font-medium tracking-wider uppercase text-[#8B6420]">
                      Confraternização dos Guias · Recepção
                    </p>
                    <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#26140E] text-balance">
                      {ticketLookup.fullName}
                    </h1>
                    <p className="text-sm text-[#5D483E] tabular-nums">
                      {ticketLookup.email} · {ticketLookup.phone}
                    </p>
                    <p className="font-mono text-sm font-semibold text-[#26140E] tabular-nums pt-1">
                      {ticketLookup.ticketCode}
                    </p>
                  </div>

                  {ticketLookup.checkedIn ? (
                    <div className="p-5 rounded-xl border border-[#2E5A36]/30 bg-[#F3F8F4] space-y-2">
                      <div className="inline-flex items-center justify-center gap-2 text-base font-semibold text-[#24472B]">
                        <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                        <span>
                          {ticketLookup.alreadyCheckedIn
                            ? 'Presença já confirmada anteriormente'
                            : 'Presença confirmada na entrada!'}
                        </span>
                      </div>
                      {ticketLookup.checkedInAt && (
                        <p className="text-xs text-[#37633F] tabular-nums">
                          Check-in registrado em{' '}
                          {new Date(ticketLookup.checkedInAt).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="inline-flex items-center gap-2 text-sm font-medium text-[#2E5A36]">
                        <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Convite válido · Aguardando confirmação na entrada</span>
                      </div>

                      {confirmEntryError && (
                        <p className="text-xs text-[#A63A2B]">{confirmEntryError}</p>
                      )}

                      <button
                        type="button"
                        onClick={handleConfirmEntry}
                        disabled={confirmingEntry}
                        className="w-full min-h-[52px] inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#2E5A36] text-white text-base font-semibold hover:bg-[#23472A] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {confirmingEntry ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                            <span>Confirmando entrada...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                            <span>Confirmar Presença Agora</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  <div className="pt-2 border-t border-[#EFEAE3]">
                    <button
                      type="button"
                      onClick={clearTicketQueryAndReset}
                      className="text-xs font-medium text-[#5D483E] hover:text-[#26140E] underline underline-offset-4 cursor-pointer"
                    >
                      Voltar para a página principal
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#26140E]">
      {/* Top Navigation Bar — Pure Landing Page 3-Zone Header */}
      <header className="no-print sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E6DFD6]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#inicio"
            className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#26140E] whitespace-nowrap shrink-0"
          >
            Spinassi Chocolate
          </a>

          <nav
            aria-label="Navegação da página"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5D483E]"
          >
            <a
              href="#inicio"
              className="hover:text-[#26140E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              O Encontro
            </a>
            <a
              href="#experiencia"
              className="hover:text-[#26140E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Experiência
            </a>
            <a
              href="#confirmacao"
              className="hover:text-[#26140E] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Confirmar
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <a
              href="#confirmacao"
              className="px-4 py-2.5 rounded-lg bg-[#3B1E14] text-[#FAF8F5] text-xs sm:text-sm font-semibold hover:bg-[#26140E] transition-colors whitespace-nowrap shrink-0"
            >
              Confirmar Presença
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section id="inicio" className="max-w-6xl mx-auto px-6 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-7">
              <div>
                <SpinassiLogo variant="crest" />
              </div>

              <div className="space-y-4">
                <p className="text-xs font-medium tracking-wider uppercase text-[#8B6420]">
                  Campos do Jordão · Confraternização dos Guias
                </p>
                <h1
                  className="font-serif font-semibold tracking-tight text-[#26140E] leading-[1.08] text-balance"
                  style={{fontSize: 'clamp(2.25rem, 4vw, 3.6rem)'}}
                >
                  Confraternização dos Guias Spinassi Chocolate
                </h1>
                <p className="text-base text-[#5D483E] leading-relaxed max-w-xl">
                  Um encontro especial preparado para celebrar a parceria com nossos
                  guias em Campos do Jordão. Confirme sua presença abaixo para registrar
                  seu convite, notificar nossa equipe e gerar seu QR Code exclusivo.
                </p>
              </div>

              <div className="pt-1">
                <a
                  href="#confirmacao"
                  className="min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-[#3B1E14] text-[#FAF8F5] text-sm font-semibold hover:bg-[#26140E] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Confirmar Minha Presença</span>
                  <ArrowDown className="w-4 h-4" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[320px] lg:min-h-[480px] rounded-xl overflow-hidden border border-[#E6DFD6] bg-[#26140E]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Trufas artesanais e barras de chocolate de origem Spinassi Chocolate em ambiente de atelier à luz de velas"
                    className="w-full h-full lg:h-full object-cover block"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#3B1E14] to-[#1B0D09] text-[#FAF4E8]">
                    <SpinassiLogo variant="crest" />
                    <p className="mt-6 font-serif text-xl italic text-[#E9DEC9]">
                      Confraternização dos Guias · Campos do Jordão
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width 4-Column Event Information Strip */}
        <section className="border-y border-[#E6DFD6] bg-white">
          <div className="max-w-6xl mx-auto px-6 py-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#8B6420]">Encontro</p>
              <p className="text-sm font-semibold text-[#26140E]">Confraternização dos Guias</p>
              <p className="text-xs text-[#5D483E]">Exclusivo para guias parceiros</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#8B6420]">Localização</p>
              <p className="text-sm font-semibold text-[#26140E]">Campos do Jordão · SP</p>
              <p className="text-xs text-[#5D483E]">Rua Doutor Ribeiro C Winter de Almeida, 40</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#8B6420]">Confirmação</p>
              <p className="text-sm font-semibold text-[#26140E]">E-mail e WhatsApp</p>
              <p className="text-xs text-[#5D483E]">Notificação instantânea registrada</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#8B6420]">Credenciamento</p>
              <p className="text-sm font-semibold text-[#26140E]">QR Code de Entrada</p>
              <p className="text-xs text-[#5D483E]">Página direta de check-in ao escanear</p>
            </div>
          </div>
        </section>

        {/* Brand Experience Section */}
        <section id="experiencia" className="max-w-6xl mx-auto px-6 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5">
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#E6DFD6] bg-[#26140E]">
                {!expImgFailed ? (
                  <img
                    src={EXPERIENCE_IMAGE}
                    alt="Preparo artesanal de chocolate temperado sendo derramado sobre pralines de avelã"
                    className="w-full h-full object-cover block"
                    referrerPolicy="no-referrer"
                    onError={() => setExpImgFailed(true)}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 bg-[#26140E] text-[#FAF4E8]">
                    <SpinassiLogo variant="compact" />
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-8">
              <div className="space-y-3">
                <p className="text-xs font-medium tracking-wider uppercase text-[#8B6420]">
                  Onde o cacau vira arte
                </p>
                <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#26140E] text-balance">
                  Celebração preparada para nossos guias parceiros
                </h2>
              </div>

              <div className="divide-y divide-[#E6DFD6] border-y border-[#E6DFD6]">
                <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                  <span className="sm:col-span-4 font-serif text-lg font-semibold text-[#26140E]">
                    01. Confirmação Rápida
                  </span>
                  <p className="sm:col-span-8 text-sm text-[#5D483E] leading-relaxed">
                    Informe seu nome completo, endereço de e-mail e número de telefone
                    com DDD em um único formulário direto.
                  </p>
                </div>

                <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                  <span className="sm:col-span-4 font-serif text-lg font-semibold text-[#26140E]">
                    02. E-mail e WhatsApp
                  </span>
                  <p className="sm:col-span-8 text-sm text-[#5D483E] leading-relaxed">
                    Assim que você confirma, o sistema registra sua presença e dispara a
                    notificação para nossa equipe por e-mail e WhatsApp.
                  </p>
                </div>

                <div className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6">
                  <span className="sm:col-span-4 font-serif text-lg font-semibold text-[#26140E]">
                    03. QR Code de Check-in
                  </span>
                  <p className="sm:col-span-8 text-sm text-[#5D483E] leading-relaxed">
                    Ao escanear seu QR Code na entrada do evento, abre-se uma página
                    direta para confirmar sua chegada com segurança.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Confirmation Form & QR Code Result Section */}
        <section
          id="confirmacao"
          className="border-t border-[#E6DFD6] bg-white py-16 lg:py-24"
        >
          <div className="max-w-2xl mx-auto px-6">
            {confirmation ? (
              <DigitalPass
                confirmation={confirmation}
                onReset={clearTicketQueryAndReset}
              />
            ) : (
              <div className="space-y-8">
                <div className="text-center space-y-3">
                  <SpinassiLogo variant="compact" className="justify-center" />
                  <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#26140E] text-balance">
                    Confirme sua presença na Confraternização dos Guias
                  </h2>
                  <p className="text-sm sm:text-base text-[#5D483E] max-w-lg mx-auto">
                    Preencha os campos abaixo para confirmar sua participação, enviar a
                    notificação e gerar seu QR Code Spinassi Chocolate.
                  </p>
                </div>

                <div className="p-6 sm:p-8 rounded-xl border border-[#DDD4C8] bg-white">
                  <RsvpForm onSuccess={handleRsvpSuccess} />
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="no-print border-t border-[#E6DFD6] bg-[#FAF8F5] py-10">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <SpinassiLogo variant="compact" />
            <p className="flex items-center gap-1.5 text-xs text-[#5D483E]">
              <MapPin className="w-3.5 h-3.5 text-[#8B6420] shrink-0" aria-hidden="true" />
              <span>Rua Doutor Ribeiro C Winter de Almeida, 40, Campos do Jordão, São Paulo, 12460-000</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#5D483E]">
            <a href="#inicio" className="hover:text-[#26140E] transition-colors">
              O Encontro
            </a>
            <a href="#experiencia" className="hover:text-[#26140E] transition-colors">
              Experiência
            </a>
            <a href="#confirmacao" className="hover:text-[#26140E] transition-colors">
              Confirmar Presença
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
