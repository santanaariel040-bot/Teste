import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, {type Request, type Response} from 'express';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';
import {createServer as createViteServer} from 'vite';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const RSVPS_FILE = path.join(DATA_DIR, 'rsvps.json');

const SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const DEFAULT_NOTIFY_EMAIL = 'aribalelek@gmail.com';
const DEFAULT_NOTIFY_WHATSAPP = '5512991216029';

interface RsvpRecord {
  ticketCode: string;
  signature: string;
  fullName: string;
  email: string;
  phone: string;
  createdAt: string;
  checkedIn: boolean;
  checkedInAt: string | null;
  emailStatus: 'sent' | 'not_configured' | 'failed';
  emailProvider: string | null;
  emailError: string | null;
  whatsappStatus: 'sent' | 'not_configured' | 'failed';
  whatsappError: string | null;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) {
      return fallback;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile(filePath: string, data: unknown): void {
  ensureDataDir();
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  const tmpFile = `${resolved}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpFile, resolved);
}

function isValidEmail(email: string): boolean {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

function getNotifyEmail(): string {
  const envEmail = process.env.NOTIFY_EMAIL?.trim();
  if (envEmail && isValidEmail(envEmail)) {
    return envEmail;
  }
  return DEFAULT_NOTIFY_EMAIL;
}

function getNotifyWhatsapp(): string {
  const raw = process.env.NOTIFY_WHATSAPP?.trim() || '';
  const digits = raw.replace(/\D/g, '');
  if (!digits) {
    return DEFAULT_NOTIFY_WHATSAPP;
  }
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

function isValidPhone(phone: string): boolean {
  const digits = normalizePhone(phone);
  return digits.length >= 10 && digits.length <= 15;
}

function formatPhoneDisplay(phone: string): string {
  const digits = normalizePhone(phone);
  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return phone.trim();
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function generateTicketCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const block = (len: number) => {
    let out = '';
    const bytes = crypto.randomBytes(len);
    for (let i = 0; i < len; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  };
  return `SPN-${block(4)}-${block(4)}`;
}

function signTicket(ticketCode: string): string {
  return crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(ticketCode)
    .digest('hex')
    .slice(0, 16);
}

function getBaseUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\//i.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/+$/, '');
  }
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol;
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  return `${proto}://${Array.isArray(host) ? host[0] : host}`;
}

async function generateQrAssets(verifyUrl: string): Promise<{qrDataUrl: string; qrSvg: string}> {
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 480,
    margin: 2,
    color: {
      dark: '#26140E',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'H',
  });

  const qrSvg = await QRCode.toString(verifyUrl, {
    type: 'svg',
    margin: 1,
    color: {
      dark: '#26140E',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'H',
  });

  return {qrDataUrl, qrSvg};
}

async function sendConfirmationEmails(
  record: RsvpRecord,
  verifyUrl: string,
  qrDataUrl: string
): Promise<{
  status: 'sent' | 'not_configured' | 'failed';
  provider: string | null;
  error: string | null;
}> {
  const notifyRecipient = getNotifyEmail();
  const safeName = escapeHtml(record.fullName);
  const safeEmail = escapeHtml(record.email);
  const safePhone = escapeHtml(record.phone);
  const safeCode = escapeHtml(record.ticketCode);
  const safeVerifyUrl = escapeHtml(verifyUrl);
  const dateFormatted = new Date(record.createdAt).toLocaleString('pt-BR', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  });

  const organizerHtml = `
    <div style="font-family: Georgia, serif; background-color: #FAF8F5; padding: 32px; color: #26140E;">
      <div style="max-width: 580px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E6DFD6; border-radius: 12px; overflow: hidden;">
        <div style="background: #26140E; color: #FAF8F5; padding: 28px 32px; text-align: center;">
          <p style="margin: 0 0 6px; font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; color: #D4AF37;">Spinassi Chocolate · Confraternização dos Guias</p>
          <h1 style="margin: 0; font-size: 26px; font-weight: 600;">Nova Confirmação de Presença</h1>
        </div>
        <div style="padding: 28px 32px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 15px; line-height: 1.6;">
          <p style="margin-top: 0;">Um guia confirmou presença na Confraternização dos Guias e recebeu seu QR Code de acesso.</p>
          <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
            <tr>
              <td style="padding: 10px 0; border-bottom: 1px solid #EFEAE3; color: #6E584E; width: 150px;">Nome completo</td>
              <td style="padding: 10px 0; border-bottom: 1px solid #EFEAE3; font-weight: 600;">${safeName}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; border-bottom: 1px solid #EFEAE3; color: #6E584E;">E-mail</td>
              <td style="padding: 10px 0; border-bottom: 1px solid #EFEAE3;">${safeEmail}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; border-bottom: 1px solid #EFEAE3; color: #6E584E;">Telefone</td>
              <td style="padding: 10px 0; border-bottom: 1px solid #EFEAE3;">${safePhone}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; border-bottom: 1px solid #EFEAE3; color: #6E584E;">Código do QR</td>
              <td style="padding: 10px 0; border-bottom: 1px solid #EFEAE3; font-family: monospace; font-weight: 600;">${safeCode}</td>
            </tr>
            <tr>
              <td style="padding: 10px 0; color: #6E584E;">Confirmado em</td>
              <td style="padding: 10px 0;">${escapeHtml(dateFormatted)}</td>
            </tr>
          </table>
          <div style="text-align: center; margin-top: 24px;">
            <a href="${safeVerifyUrl}" style="display: inline-block; background: #3B1E14; color: #FFFFFF; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600; font-size: 14px;">Abrir Página de Confirmação do QR</a>
          </div>
        </div>
      </div>
    </div>
  `;

  const guestHtml = `
    <div style="font-family: Georgia, serif; background-color: #FAF8F5; padding: 32px; color: #26140E;">
      <div style="max-width: 580px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E6DFD6; border-radius: 12px; overflow: hidden;">
        <div style="background: #26140E; color: #FAF8F5; padding: 28px 32px; text-align: center;">
          <p style="margin: 0 0 6px; font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; color: #D4AF37;">Spinassi Chocolate · Confraternização dos Guias</p>
          <h1 style="margin: 0; font-size: 26px; font-weight: 600;">Presença Confirmada</h1>
        </div>
        <div style="padding: 28px 32px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 15px; line-height: 1.6; text-align: center;">
          <p style="margin-top: 0;">Olá, <strong>${safeName}</strong>. Sua presença na Confraternização dos Guias está confirmada! Apresente o QR Code abaixo na entrada do evento.</p>
          <div style="margin: 24px auto; padding: 16px; display: inline-block; border: 1px solid #E6DFD6; border-radius: 12px; background: #FFFFFF;">
            <img src="cid:spinassi-qr" alt="QR Code de Acesso Spinassi Chocolate" width="220" height="220" style="display: block;" />
          </div>
          <p style="margin: 8px 0 4px; font-family: monospace; font-size: 16px; font-weight: 600; letter-spacing: 0.08em;">${safeCode}</p>
          <p style="margin: 0 0 8px; font-size: 13px; color: #6E584E;">${safeEmail} · ${safePhone}</p>
          <p style="margin: 0; font-size: 12px; color: #8B6420;">Rua Doutor Ribeiro C Winter de Almeida, 40 · Campos do Jordão, SP · 12460-000</p>
        </div>
      </div>
    </div>
  `;

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  if (resendApiKey) {
    try {
      const fromAddress = process.env.SMTP_USER?.trim() || 'Spinassi Chocolate <onboarding@resend.dev>';
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [notifyRecipient],
          subject: `[Spinassi Chocolate] Guia Confirmado: ${record.fullName} (${record.ticketCode})`,
          html: organizerHtml,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        return {
          status: 'failed',
          provider: 'resend',
          error: `Falha ao enviar via Resend (${res.status}): ${errBody.slice(0, 140)}`,
        };
      }

      return {status: 'sent', provider: 'resend', error: null};
    } catch (err) {
      return {
        status: 'failed',
        provider: 'resend',
        error: err instanceof Error ? err.message : 'Erro ao conectar ao serviço Resend.',
      };
    }
  }

  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (smtpUser && smtpPass) {
    try {
      const smtpHost =
        process.env.SMTP_HOST?.trim() ||
        (smtpUser.toLowerCase().endsWith('@gmail.com') ? 'smtp.gmail.com' : '');
      const smtpPort = Number(process.env.SMTP_PORT) || 465;

      if (!smtpHost) {
        return {
          status: 'failed',
          provider: 'smtp',
          error: 'SMTP_HOST não definido para servidor de e-mail personalizado.',
        };
      }

      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      const base64Data = qrDataUrl.replace(/^data:image\/png;base64,/, '');

      await transporter.sendMail({
        from: `"Spinassi Chocolate" <${smtpUser}>`,
        to: notifyRecipient,
        replyTo: record.email,
        subject: `[Spinassi Chocolate] Guia Confirmado: ${record.fullName} (${record.ticketCode})`,
        html: organizerHtml,
      });

      if (record.email.toLowerCase() !== notifyRecipient.toLowerCase()) {
        await transporter.sendMail({
          from: `"Spinassi Chocolate" <${smtpUser}>`,
          to: record.email,
          subject: `Seu QR Code — Confraternização dos Guias Spinassi (${record.ticketCode})`,
          html: guestHtml,
          attachments: [
            {
              filename: `${record.ticketCode}.png`,
              content: Buffer.from(base64Data, 'base64'),
              cid: 'spinassi-qr',
            },
          ],
        });
      }

      return {status: 'sent', provider: 'smtp', error: null};
    } catch (err) {
      return {
        status: 'failed',
        provider: 'smtp',
        error: err instanceof Error ? err.message : 'Falha no envio SMTP.',
      };
    }
  }

  return {
    status: 'not_configured',
    provider: null,
    error: null,
  };
}

async function sendWhatsAppNotification(
  record: RsvpRecord,
  verifyUrl: string
): Promise<{
  status: 'sent' | 'not_configured' | 'failed';
  error: string | null;
}> {
  const notifyNumber = getNotifyWhatsapp();
  const messageText =
    `Spinassi Chocolate — Confraternização dos Guias\n\n` +
    `Nova presença confirmada!\n` +
    `Nome: ${record.fullName}\n` +
    `E-mail: ${record.email}\n` +
    `Telefone: ${record.phone}\n` +
    `Código QR: ${record.ticketCode}\n` +
    `Confirmar QR Code: ${verifyUrl}`;

  const cloudToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (cloudToken && phoneNumberId && notifyNumber) {
    try {
      const response = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cloudToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: notifyNumber,
            type: 'text',
            text: {body: messageText},
          }),
        }
      );

      if (!response.ok) {
        const errText = await response.text();
        return {
          status: 'failed',
          error: `Falha na API do WhatsApp (${response.status}): ${errText.slice(0, 140)}`,
        };
      }
      return {status: 'sent', error: null};
    } catch (err) {
      return {
        status: 'failed',
        error: err instanceof Error ? err.message : 'Erro ao conectar à API do WhatsApp.',
      };
    }
  }

  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL?.trim();
  if (webhookUrl) {
    if (!isSafeExternalHttpsUrl(webhookUrl)) {
      return {
        status: 'failed',
        error: 'WHATSAPP_WEBHOOK_URL precisa ser uma URL HTTPS pública válida.',
      };
    }

    try {
      const webhookToken = process.env.WHATSAPP_WEBHOOK_TOKEN?.trim();
      const headers: Record<string, string> = {'Content-Type': 'application/json'};
      if (webhookToken) {
        headers['Authorization'] = `Bearer ${webhookToken}`;
        headers['apikey'] = webhookToken;
      }

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          event: 'rsvp_confirmed',
          to: notifyNumber,
          number: notifyNumber,
          text: messageText,
          message: messageText,
          guest: {
            fullName: record.fullName,
            email: record.email,
            phone: record.phone,
            ticketCode: record.ticketCode,
            verifyUrl,
            createdAt: record.createdAt,
          },
        }),
      });

      if (!response.ok) {
        return {
          status: 'failed',
          error: `Webhook WhatsApp retornou status ${response.status}.`,
        };
      }
      return {status: 'sent', error: null};
    } catch (err) {
      return {
        status: 'failed',
        error: err instanceof Error ? err.message : 'Erro ao acionar webhook do WhatsApp.',
      };
    }
  }

  return {status: 'not_configured', error: null};
}

async function startServer(): Promise<void> {
  ensureDataDir();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '256kb'}));

  app.post('/api/rsvp', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown>;
      const fullName = typeof body.fullName === 'string' ? body.fullName.trim().replace(/\s+/g, ' ') : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';

      if (fullName.length < 3 || fullName.length > 120) {
        res.status(400).json({error: 'Informe seu nome completo (mínimo 3 caracteres).'});
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({error: 'Informe um endereço de e-mail válido.'});
        return;
      }
      if (!isValidPhone(rawPhone)) {
        res.status(400).json({error: 'Informe um número de telefone válido com DDD.'});
        return;
      }

      const phone = formatPhoneDisplay(rawPhone);
      const rsvps = readJsonFile<RsvpRecord[]>(RSVPS_FILE, []);
      const ticketCode = generateTicketCode();
      const signature = signTicket(ticketCode);
      const createdAt = new Date().toISOString();

      const baseUrl = getBaseUrl(req);
      const verifyUrl = `${baseUrl}/?ticket=${encodeURIComponent(ticketCode)}&sig=${encodeURIComponent(signature)}`;
      const {qrDataUrl, qrSvg} = await generateQrAssets(verifyUrl);

      const newRecord: RsvpRecord = {
        ticketCode,
        signature,
        fullName,
        email,
        phone,
        createdAt,
        checkedIn: false,
        checkedInAt: null,
        emailStatus: 'not_configured',
        emailProvider: null,
        emailError: null,
        whatsappStatus: 'not_configured',
        whatsappError: null,
      };

      const [emailResult, whatsappResult] = await Promise.all([
        sendConfirmationEmails(newRecord, verifyUrl, qrDataUrl),
        sendWhatsAppNotification(newRecord, verifyUrl),
      ]);

      newRecord.emailStatus = emailResult.status;
      newRecord.emailProvider = emailResult.provider;
      newRecord.emailError = emailResult.error;
      newRecord.whatsappStatus = whatsappResult.status;
      newRecord.whatsappError = whatsappResult.error;

      rsvps.unshift(newRecord);
      writeJsonFile(RSVPS_FILE, rsvps);

      res.status(201).json({
        ticketCode: newRecord.ticketCode,
        signature: newRecord.signature,
        fullName: newRecord.fullName,
        email: newRecord.email,
        phone: newRecord.phone,
        createdAt: newRecord.createdAt,
        checkedIn: newRecord.checkedIn,
        checkedInAt: newRecord.checkedInAt,
        verifyUrl,
        qrDataUrl,
        qrSvg,
        emailStatus: newRecord.emailStatus,
        emailProvider: newRecord.emailProvider,
        emailError: newRecord.emailError,
        notifyRecipient: getNotifyEmail(),
        whatsappStatus: newRecord.whatsappStatus,
        whatsappError: newRecord.whatsappError,
        notifyWhatsapp: getNotifyWhatsapp(),
      });
    } catch {
      res.status(500).json({error: 'Não foi possível registrar a confirmação. Tente novamente.'});
    }
  });

  // Lookup ticket from scanned QR Code URL
  app.get('/api/ticket/:code', async (req: Request, res: Response) => {
    try {
      const code = String(req.params.code || '').trim().toUpperCase();
      const sig = typeof req.query.sig === 'string' ? req.query.sig.trim() : '';

      if (!/^SPN-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
        res.status(400).json({error: 'Código de convite inválido.'});
        return;
      }

      const rsvps = readJsonFile<RsvpRecord[]>(RSVPS_FILE, []);
      const record = rsvps.find((item) => item.ticketCode === code);
      if (!record) {
        res.status(404).json({error: 'Convite não encontrado na lista de confirmações.'});
        return;
      }

      if (!sig || !safeEqualStrings(sig, record.signature)) {
        res.status(403).json({error: 'Assinatura do QR Code inválida ou ausente.'});
        return;
      }

      const baseUrl = getBaseUrl(req);
      const verifyUrl = `${baseUrl}/?ticket=${encodeURIComponent(record.ticketCode)}&sig=${encodeURIComponent(record.signature)}`;
      const {qrDataUrl, qrSvg} = await generateQrAssets(verifyUrl);

      res.json({
        ticketCode: record.ticketCode,
        signature: record.signature,
        fullName: record.fullName,
        email: record.email,
        phone: record.phone,
        createdAt: record.createdAt,
        checkedIn: Boolean(record.checkedIn),
        checkedInAt: record.checkedInAt || null,
        verifyUrl,
        qrDataUrl,
        qrSvg,
      });
    } catch {
      res.status(500).json({error: 'Erro ao consultar o convite.'});
    }
  });

  // Confirm guest entry (Check-in) from QR Code landing page
  app.post('/api/ticket/:code/confirm', async (req: Request, res: Response) => {
    try {
      const code = String(req.params.code || '').trim().toUpperCase();
      const body = req.body as Record<string, unknown>;
      const sig =
        typeof body.sig === 'string'
          ? body.sig.trim()
          : typeof req.query.sig === 'string'
          ? req.query.sig.trim()
          : '';

      if (!/^SPN-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
        res.status(400).json({error: 'Código de convite inválido.'});
        return;
      }

      const rsvps = readJsonFile<RsvpRecord[]>(RSVPS_FILE, []);
      const index = rsvps.findIndex((item) => item.ticketCode === code);
      if (index === -1) {
        res.status(404).json({error: 'Convite não encontrado na lista de confirmações.'});
        return;
      }

      const record = rsvps[index];
      if (!sig || !safeEqualStrings(sig, record.signature)) {
        res.status(403).json({error: 'Assinatura do QR Code inválida ou ausente.'});
        return;
      }

      const alreadyCheckedIn = Boolean(record.checkedIn);
      if (!alreadyCheckedIn) {
        rsvps[index] = {
          ...record,
          checkedIn: true,
          checkedInAt: new Date().toISOString(),
        };
        writeJsonFile(RSVPS_FILE, rsvps);
      }

      const updated = rsvps[index];
      const baseUrl = getBaseUrl(req);
      const verifyUrl = `${baseUrl}/?ticket=${encodeURIComponent(updated.ticketCode)}&sig=${encodeURIComponent(updated.signature)}`;
      const {qrDataUrl, qrSvg} = await generateQrAssets(verifyUrl);

      res.json({
        ticketCode: updated.ticketCode,
        signature: updated.signature,
        fullName: updated.fullName,
        email: updated.email,
        phone: updated.phone,
        createdAt: updated.createdAt,
        checkedIn: true,
        checkedInAt: updated.checkedInAt,
        alreadyCheckedIn,
        verifyUrl,
        qrDataUrl,
        qrSvg,
      });
    } catch {
      res.status(500).json({error: 'Não foi possível confirmar a entrada.'});
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Spinassi Chocolate RSVP landing page running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
