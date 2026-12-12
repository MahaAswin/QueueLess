import type { ShopVerifiedPickupResponse } from '../types/otp.types';
import { formatOrderId, formatTimeLabel } from './formatters';

function escapePdfText(input: string): string {
  return input
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    // Keep standard printable ASCII for Type1 Helvetica compatibility
    .replace(/[^\x20-\x7E]/g, ' ');
}

function formatInrAscii(amount: number | string | undefined): string {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return 'Rs. 0.00';
  return `Rs. ${num.toFixed(2)}`;
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(0, maxLen - 3))}...`;
}

/**
 * Generates a standards-compliant PDF 1.4 binary Blob for a verified pickup bill.
 */
export function generateOrderBillPdfBlob(order: ShopVerifiedPickupResponse): Blob {
  const pageWidth = 595; // A4 width in pt
  const pageHeight = 842; // A4 height in pt
  const marginX = 48;
  const rightX = pageWidth - marginX;

  const lines: string[] = [];

  const drawText = (
    text: string,
    x: number,
    y: number,
    size = 10,
    bold = false,
    rgb: [number, number, number] = [0.12, 0.16, 0.22]
  ) => {
    const font = bold ? '/F2' : '/F1';
    lines.push('BT');
    lines.push(`${font} ${size} Tf`);
    lines.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg`);
    lines.push(`1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm`);
    lines.push(`(${escapePdfText(text)}) Tj`);
    lines.push('ET');
  };

  const drawLine = (x1: number, y1: number, x2: number, y2: number, width = 0.75) => {
    lines.push(`${width} w`);
    lines.push('0.85 0.82 0.75 RG');
    lines.push(`${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  };

  const drawRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    fillRgb: [number, number, number]
  ) => {
    lines.push(`${fillRgb[0]} ${fillRgb[1]} ${fillRgb[2]} rg`);
    lines.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };

  // Header Banner
  drawRect(marginX, pageHeight - 115, pageWidth - marginX * 2, 68, [0.059, 0.318, 0.196]);
  drawText('QueueLess', marginX + 18, pageHeight - 74, 20, true, [1, 1, 1]);
  drawText('OFFICIAL PICKUP BILL / RECEIPT', marginX + 18, pageHeight - 94, 10, false, [0.85, 0.96, 0.89]);
  drawText('STATUS: COLLECTED', rightX - 125, pageHeight - 82, 10, true, [1, 1, 1]);

  let y = pageHeight - 142;

  const orderRef = formatOrderId(order.orderId);
  const slotStart = order.pickupSlot?.finalStartTime || order.pickupSlot?.requestedStartTime;
  const slotEnd = order.pickupSlot?.finalEndTime || order.pickupSlot?.requestedEndTime;
  const slotWindow =
    slotStart && slotEnd
      ? `${formatTimeLabel(slotStart)} - ${formatTimeLabel(slotEnd)}`
      : 'Standard Pickup Window';
  const slotDate = order.pickupSlot?.finalPickupDate || order.pickupSlot?.pickupDate || 'Today';
  const generatedAt = new Date().toLocaleString('en-IN');

  // Shop & Order Metadata
  drawText(`Shop: ${order.shopName || 'QueueLess Partner'}`, marginX, y, 12, true, [0.059, 0.318, 0.196]);
  drawText(`Order Ref: ${orderRef}`, rightX - 165, y, 11, true);
  y -= 18;
  drawText(`Pickup Date: ${slotDate} (${slotWindow})`, marginX, y, 10, false, [0.35, 0.38, 0.43]);
  drawText(`Printed: ${generatedAt}`, rightX - 165, y, 9.5, false, [0.35, 0.38, 0.43]);
  y -= 14;
  drawLine(marginX, y, rightX, y);
  y -= 22;

  // Customer Details
  drawText('CUSTOMER DETAILS', marginX, y, 9.5, true, [0.059, 0.318, 0.196]);
  y -= 16;
  drawText(`Name: ${order.customer?.fullName || 'Customer'}`, marginX, y, 10.5, true);
  y -= 15;
  drawText(`Phone: ${order.customer?.phone || 'Not provided'}`, marginX, y, 10);
  drawText(`Email: ${order.customer?.email || '-'}`, marginX + 210, y, 10);
  y -= 16;
  drawLine(marginX, y, rightX, y);
  y -= 24;

  // Table Header
  drawRect(marginX, y - 6, pageWidth - marginX * 2, 22, [0.96, 0.95, 0.92]);
  drawText('ITEM', marginX + 8, y, 9.5, true, [0.059, 0.318, 0.196]);
  drawText('QTY', marginX + 260, y, 9.5, true, [0.059, 0.318, 0.196]);
  drawText('UNIT PRICE', marginX + 325, y, 9.5, true, [0.059, 0.318, 0.196]);
  drawText('SUBTOTAL', rightX - 78, y, 9.5, true, [0.059, 0.318, 0.196]);
  y -= 22;

  const items = order.items || [];
  for (const item of items) {
    if (y < 120) break; // Keep single-page receipt clean
    drawText(truncateText(item.productName || 'Item', 38), marginX + 8, y, 10);
    drawText(String(item.quantity ?? 1), marginX + 265, y, 10);
    drawText(formatInrAscii(item.unitPrice), marginX + 325, y, 10);
    drawText(formatInrAscii(item.subtotal), rightX - 78, y, 10, true);
    y -= 10;
    drawLine(marginX, y, rightX, y, 0.4);
    y -= 16;
  }

  // Total Box
  y -= 6;
  drawRect(marginX, y - 10, pageWidth - marginX * 2, 28, [0.94, 0.99, 0.96]);
  drawText('TOTAL ORDER AMOUNT', marginX + 10, y, 11, true, [0.059, 0.318, 0.196]);
  drawText(formatInrAscii(order.totalAmount), rightX - 95, y, 13, true, [0.059, 0.318, 0.196]);

  // Footer
  y -= 40;
  drawText(
    'Thank you for shopping with QueueLess! Actual order amount is settled directly with the shop.',
    marginX,
    Math.max(y, 48),
    9,
    false,
    [0.42, 0.45, 0.5]
  );

  const contentStream = lines.join('\n');

  // Assemble PDF 1.4 objects with byte offsets
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

/**
 * Opens the generated PDF bill in a new tab/window for immediate printing,
 * and falls back to downloading if popups are blocked.
 */
export function printOrderBillPdf(order: ShopVerifiedPickupResponse): void {
  const blob = generateOrderBillPdfBlob(order);
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url, '_blank', 'noopener,noreferrer');

  if (!printWindow) {
    downloadOrderBillPdf(order, blob, url);
    return;
  }

  setTimeout(() => {
    try {
      printWindow.focus();
      printWindow.print();
    } catch {
      // Browser PDF viewer handles print directly if cross-viewer restrictions apply
    }
  }, 500);

  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Downloads the generated bill as a .pdf file.
 */
export function downloadOrderBillPdf(
  order: ShopVerifiedPickupResponse,
  existingBlob?: Blob,
  existingUrl?: string
): void {
  const blob = existingBlob ?? generateOrderBillPdfBlob(order);
  const url = existingUrl ?? URL.createObjectURL(blob);
  const ref = formatOrderId(order.orderId).replace('#', '');
  const a = document.createElement('a');
  a.href = url;
  a.download = `QueueLess-Bill-${ref}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
