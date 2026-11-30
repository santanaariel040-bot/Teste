export interface RsvpConfirmation {
  ticketCode: string;
  signature: string;
  fullName: string;
  email: string;
  phone: string;
  createdAt: string;
  checkedIn: boolean;
  checkedInAt?: string | null;
  verifyUrl: string;
  qrDataUrl: string;
  qrSvg: string;
  emailStatus: 'sent' | 'not_configured' | 'failed';
  emailProvider: string | null;
  emailError: string | null;
  notifyRecipient: string;
  whatsappStatus: 'sent' | 'not_configured' | 'failed';
  whatsappError: string | null;
  notifyWhatsapp: string;
}

export interface TicketLookupResult {
  ticketCode: string;
  signature: string;
  fullName: string;
  email: string;
  phone: string;
  createdAt: string;
  checkedIn: boolean;
  checkedInAt: string | null;
  alreadyCheckedIn?: boolean;
  verifyUrl: string;
  qrDataUrl: string;
  qrSvg: string;
}
