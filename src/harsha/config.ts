export const WHATSAPP_PHONE = '919876543210';

export function getWhatsAppUrl(): string {
  const text = encodeURIComponent(
    'Hello Rohith Residences, I would like to book a site visit.'
  );
  return `https://wa.me/${WHATSAPP_PHONE}?text=${text}`;
}

export const COLORS = {
  bg: '#0B0B0C',
  concrete: '#8A8F98',
  bone: '#F2F0EB',
  red: '#D7261E',
} as const;
