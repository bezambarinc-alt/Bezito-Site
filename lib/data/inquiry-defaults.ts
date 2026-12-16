/**
 * Prefilled inquiry messages, one per intent (Tiwsday, 2026-12-15).
 * Shown in the drawer's Message field until the visitor starts typing, and
 * submitted as-is if they don't — so a product inquiry never stalls on a
 * required, empty message. Keys must match INQUIRY_INTENTS.
 * Return '' to leave the field empty (placeholder only).
 */
export function defaultInquiryMessage(intent: string, piece?: { title?: string; sku?: string }): string {
  const name = piece?.title ? `${piece.title}${piece.sku ? ` (${piece.sku})` : ''}` : ''
  switch (intent) {
    case 'A Piece from the Collection':
      return name
        ? `I'd like more information on ${name}, including price and availability.`
        : `I'd like more information on a piece from the collection, including price and availability.`
    case 'A Piece from the Archive':
      return name
        ? `I'm interested in ${name} from the Archive. Could you share price and availability?`
        : `I'm interested in a piece from the Archive. Could you share price and availability?`
    case 'Commission a Piece':
      return `I'd like to discuss commissioning a piece. I'm happy to share my ideas, stone and timeline.`
    case 'In Person Appointment':
      return name ? `I'd like to visit the atelier to see ${name}.` : `I'd like to arrange a visit to the atelier.`
    case 'Virtual Appointment':
      return name ? `I'd like a virtual consultation about ${name}.` : `I'd like to schedule a virtual consultation.`
    case 'Ring Sizing Appointment':
      return `I'd like to schedule a ring sizing.`
    case 'Repair & Cleaning':
      return `I have a piece that needs cleaning or repair.`
    case 'Authorized Retailers':
      return `I'd like to find an authorized retailer near me.`
    default:
      return '' // General Inquiry, Ring Resizing (no message field), none selected
  }
}
