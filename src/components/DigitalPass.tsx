import React, {useState} from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Mail,
  MessageCircle,
  Printer,
  RotateCcw,
  Send,
} from 'lucide-react';
import type {RsvpConfirmation} from '../types';
import {SpinassiLogo} from './SpinassiLogo';

interface DigitalPassProps {
  confirmation: RsvpConfirmation;
  onReset: () => void;
}

export const DigitalPass: React.FC<DigitalPassProps> = ({confirmation, onReset}) => {
  const [copied, setCopied] = useState(false);

  const formattedDate = new Date(confirmation.createdAt).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(confirmation.ticketCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadQrPng = () => {
    const qrImg = new Image();
    qrImg.onload = () => {
      const logoImg = new Image();
      const finishCanvas = (hasLogo: boolean) => {
        const canvas = document.createElement('canvas');
        canvas.width = 720;
        canvas.height = 960;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#FAF8F5';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, 210);

        ctx.fillStyle = '#C89B3C';
        ctx.fillRect(0, 208, canvas.width, 4);

        if (hasLogo) {
          const targetH = 156;
          const targetW = (logoImg.width / logoImg.height) * targetH;
          ctx.drawImage(
            logoImg,
            (canvas.width - targetW) / 2,
            26,
            targetW,
            targetH
          );
        } else {
          ctx.fillStyle = '#4A2511';
          ctx.font = 'italic bold 52px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('Spinassi', canvas.width / 2, 118);
        }

        ctx.textAlign = 'center';
        ctx.fillStyle = '#8B6420';
        ctx.font = '600 15px sans-serif';
        ctx.fillText('CONFRATERNIZAÇÃO DOS GUIAS · CONVITE DIGITAL', canvas.width / 2, 260);

        ctx.fillStyle = '#26140E';
        ctx.font = 'bold 30px Georgia, serif';
        ctx.fillText(confirmation.fullName, canvas.width / 2, 306);

        ctx.fillStyle = '#5D483E';
        ctx.font = '18px sans-serif';
        ctx.fillText(`${confirmation.email}  ·  ${confirmation.phone}`, canvas.width / 2, 342);

        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#DDD4C8';
        ctx.lineWidth = 2;
        ctx.fillRect(160, 382, 400, 400);
        ctx.strokeRect(160, 382, 400, 400);

        ctx.drawImage(qrImg, 185, 407, 350, 350);

        ctx.fillStyle = '#26140E';
        ctx.font = 'bold 28px monospace';
        ctx.fillText(confirmation.ticketCode, canvas.width / 2, 845);

        ctx.fillStyle = '#6E584E';
        ctx.font = '15px sans-serif';
        ctx.fillText(
          'Rua Doutor Ribeiro C Winter de Almeida, 40 · Campos do Jordão - SP',
          canvas.width / 2,
          890
        );

        const link = document.createElement('a');
        link.download = `spinassi-guias-qrcode-${confirmation.ticketCode}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      };

      logoImg.onload = () => finishCanvas(true);
      logoImg.onerror = () => finishCanvas(false);
      logoImg.src = '/assets/aistudio/cc93afce-d097-4da2-b208-575846692ce1_5cbb34e8.png';
    };
    qrImg.src = confirmation.qrDataUrl;
  };

  const mailtoSubject = encodeURIComponent(
    `[Spinassi Chocolate] Confraternização dos Guias — ${confirmation.fullName} (${confirmation.ticketCode})`
  );
  const mailtoBody = encodeURIComponent(
    `Olá,\n\nConfirmo minha presença na Confraternização dos Guias da Spinassi Chocolate.\n\n` +
      `Nome completo: ${confirmation.fullName}\n` +
      `E-mail: ${confirmation.email}\n` +
      `Telefone: ${confirmation.phone}\n` +
      `Código do QR Code: ${confirmation.ticketCode}\n` +
      `Link do convite: ${confirmation.verifyUrl}\n`
  );
  const mailtoHref = `mailto:${confirmation.notifyRecipient}?subject=${mailtoSubject}&body=${mailtoBody}`;

  const whatsappMessage = encodeURIComponent(
    `Olá! Confirmei minha presença na Confraternização dos Guias da Spinassi Chocolate.\n\n` +
      `Nome: ${confirmation.fullName}\n` +
      `E-mail: ${confirmation.email}\n` +
      `Telefone: ${confirmation.phone}\n` +
      `Código do QR Code: ${confirmation.ticketCode}`
  );
  const whatsappHref = confirmation.notifyWhatsapp
    ? `https://wa.me/${confirmation.notifyWhatsapp}?text=${whatsappMessage}`
    : `https://api.whatsapp.com/send?text=${whatsappMessage}`;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-[#DDD4C8] bg-white overflow-hidden">
        <div className="bg-white px-6 py-6 text-center border-b-2 border-[#C89B3C]">
          <SpinassiLogo variant="crest" className="mx-auto" />
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#2E5A36]">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Presença confirmada na Confraternização dos Guias</span>
            </div>
            <h3 className="font-serif text-3xl font-semibold text-[#26140E] text-balance">
              {confirmation.fullName}
            </h3>
            <p className="text-sm text-[#5D483E] tabular-nums">
              {confirmation.email} · {confirmation.phone}
            </p>
          </div>

          <div className="flex flex-col items-center justify-center py-4">
            <div className="p-4 rounded-xl border border-[#E6DFD6] bg-white">
              <img
                src={confirmation.qrDataUrl}
                alt={`QR Code do convite ${confirmation.ticketCode} para ${confirmation.fullName}`}
                className="w-52 h-52 sm:w-56 sm:h-56 block"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="mt-4 flex items-center gap-2">
              <span className="font-mono text-base font-semibold tracking-wider text-[#26140E] tabular-nums">
                {confirmation.ticketCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                title="Copiar código do convite"
                className="no-print p-2 rounded-md text-[#6E584E] hover:text-[#26140E] hover:bg-[#FAF8F5] transition-colors cursor-pointer"
                aria-label="Copiar código do convite"
              >
                {copied ? <Check className="w-4 h-4 text-[#2E5A36]" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <p className="mt-1 text-xs text-[#6E584E] tabular-nums">
              Emitido em {formattedDate}
            </p>
            <a
              href={confirmation.verifyUrl}
              className="no-print mt-2 text-xs font-medium text-[#8B6420] hover:underline underline-offset-4"
            >
              Abrir página de confirmação do QR Code
            </a>
          </div>

          {/* Email & WhatsApp Notifications Feedback */}
          <div className="border-t border-[#EFEAE3] pt-5 space-y-3">
            {confirmation.emailStatus === 'sent' ? (
              <div className="flex items-start gap-3 p-4 rounded-lg border border-[#2E5A36]/25 bg-[#F3F8F4] text-sm text-[#24472B]">
                <Mail className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Notificação por e-mail enviada</p>
                  <p className="text-xs mt-0.5 text-[#37633F]">
                    Seus dados foram enviados automaticamente para{' '}
                    <span className="font-medium">{confirmation.notifyRecipient}</span>.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-lg border border-[#E6DFD6] bg-[#FAF8F5] space-y-3">
                <div className="flex items-start gap-3 text-sm text-[#26140E]">
                  <Mail className="w-4 h-4 mt-0.5 shrink-0 text-[#8B6420]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Confirmação por e-mail</p>
                    <p className="text-xs mt-0.5 text-[#5D483E]">
                      {confirmation.emailStatus === 'failed'
                        ? `Não foi possível enviar automaticamente (${confirmation.emailError || 'verifique o servidor de e-mail'}). Clique abaixo para enviar agora:`
                        : `Clique abaixo caso deseje disparar a confirmação diretamente pelo seu aplicativo de e-mail para ${confirmation.notifyRecipient}:`}
                    </p>
                  </div>
                </div>
                <a
                  href={mailtoHref}
                  className="no-print inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg bg-[#C89B3C]/20 border border-[#C89B3C]/50 text-[#26140E] text-xs font-semibold hover:bg-[#C89B3C]/30 transition-colors whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Enviar Confirmação por E-mail</span>
                </a>
              </div>
            )}

            {confirmation.whatsappStatus === 'sent' ? (
              <div className="flex items-start gap-3 p-4 rounded-lg border border-[#2E5A36]/25 bg-[#F3F8F4] text-sm text-[#24472B]">
                <MessageCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Notificação enviada por WhatsApp</p>
                  <p className="text-xs mt-0.5 text-[#37633F]">
                    A equipe da Spinassi Chocolate recebeu sua confirmação automaticamente no WhatsApp{' '}
                    <span className="font-mono tabular-nums">(12) 99121-6029</span>.
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-lg border border-[#E6DFD6] bg-[#FAF8F5] space-y-3">
                <div className="flex items-start gap-3 text-sm text-[#26140E]">
                  <MessageCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#2E5A36]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Confirmar também via WhatsApp</p>
                    <p className="text-xs mt-0.5 text-[#5D483E]">
                      {confirmation.whatsappStatus === 'failed'
                        ? `O envio automático do WhatsApp falhou (${confirmation.whatsappError || 'erro na API'}). Você pode enviar agora para (12) 99121-6029 com 1 clique:`
                        : 'Envie sua mensagem de confirmação já preenchida para o WhatsApp (12) 99121-6029:'}
                    </p>
                  </div>
                </div>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="no-print inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[42px] px-4 py-2 rounded-lg bg-[#25D366]/15 border border-[#25D366]/45 text-[#1B4D2E] text-xs font-semibold hover:bg-[#25D366]/25 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Enviar Confirmação no WhatsApp</span>
                </a>
              </div>
            )}
          </div>

          <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <button
              type="button"
              onClick={handleDownloadQrPng}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#3B1E14] text-[#FAF8F5] text-sm font-semibold hover:bg-[#26140E] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Baixar QR Code</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#DDD4C8] bg-white text-[#26140E] text-sm font-medium hover:bg-[#FAF8F5] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Imprimir Convite</span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#DDD4C8] bg-white text-[#5D483E] text-sm font-medium hover:text-[#26140E] hover:bg-[#FAF8F5] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Nova Confirmação</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
