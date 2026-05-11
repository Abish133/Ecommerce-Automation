/**
 * Dynamic Invoice PDF Generator
 * Creates attractive, business-type-specific invoices using PDFKit.
 * Each business type (salon, grocery, fashion, restaurant, general) has its own theme.
 */
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const THEMES = {
  salon: {
    primary: '#C2185B',    // deep pink
    secondary: '#F8BBD9',  // light pink
    accent: '#AD1457',
    text: '#212121',
    label: 'Beauty & Wellness',
    tagline: 'Thank you for choosing us for your beauty needs!',
    icon: '💇',
  },
  grocery: {
    primary: '#2E7D32',    // deep green
    secondary: '#C8E6C9',  // light green
    accent: '#1B5E20',
    text: '#212121',
    label: 'Fresh Grocery',
    tagline: 'Thank you for shopping fresh with us!',
    icon: '🛒',
  },
  fashion: {
    primary: '#37474F',    // dark blue-grey
    secondary: '#ECEFF1',  // light grey
    accent: '#263238',
    text: '#212121',
    label: 'Fashion & Lifestyle',
    tagline: 'Style delivered to your door. Thank you for shopping with us!',
    icon: '👗',
  },
  restaurant: {
    primary: '#E65100',    // deep orange
    secondary: '#FFE0B2',  // light orange
    accent: '#BF360C',
    text: '#212121',
    label: 'Restaurant & Food',
    tagline: 'We hope you enjoyed your meal. Thank you for your order!',
    icon: '🍽️',
  },
  general: {
    primary: '#1565C0',    // deep blue
    secondary: '#BBDEFB',  // light blue
    accent: '#0D47A1',
    text: '#212121',
    label: 'Business',
    tagline: 'Thank you for your business!',
    icon: '📦',
  },
};

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

// Currency formatter for PDF. PDFKit's built-in Helvetica uses WinAnsi encoding
// and has no glyph for ₹ (U+20B9) — it renders as "¹". Use "Rs." so the output
// is correct without shipping a Unicode font file.
// If you later register a Unicode TTF (e.g. NotoSans), change RUPEE to '₹'.
const RUPEE = 'Rs.';
function money(n) {
  const v = Math.abs(Number(n) || 0);
  const formatted = v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${n < 0 ? '-' : ''}${RUPEE} ${formatted}`;
}

/**
 * Generate a dynamic invoice PDF
 * @param {object} order - Full order with customer, items, business included
 * @param {string} outputPath - Where to save the PDF
 */
async function generateInvoicePDF(order, outputPath) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 0, size: 'A4' });
    const stream = fs.createWriteStream(outputPath);
    doc.pipe(stream);

    const businessType = order.business.businessType || 'general';
    const theme = THEMES[businessType] || THEMES.general;
    const [pr, pg, pb] = hexToRgb(theme.primary);
    const [sr, sg, sb] = hexToRgb(theme.secondary);

    const W = 595, M = 40; // page width, margin
    let y = 0;

    // ── HEADER BAND ────────────────────────────────────────────────────────────
    doc.rect(0, 0, W, 120).fill(theme.primary);

    // Business name
    doc.font('Helvetica-Bold').fontSize(26).fillColor('#FFFFFF')
       .text(order.business.name, M, 28, { width: W - M * 2 - 120 });

    // Business type label
    doc.font('Helvetica').fontSize(11).fillColor('rgba(255,255,255,0.75)')
       .text(theme.label.toUpperCase(), M, 58, { characterSpacing: 1.5 });

    // Business contact — reserve right side for INVOICE badge
    const contactLine = [order.business.phone, order.business.email, order.business.address].filter(Boolean).join(' | ');
    if (contactLine) {
      doc.font('Helvetica').fontSize(9).fillColor('rgba(255,255,255,0.65)')
         .text(contactLine, M, 78, { width: W - M - 200, ellipsis: true, height: 12 });
    }

    // GST if available
    if (order.business.gstNumber) {
      doc.font('Helvetica').fontSize(9).fillColor('rgba(255,255,255,0.65)')
         .text(`GSTIN: ${order.business.gstNumber}`, M, 92, { width: W - M - 200, ellipsis: true });
    }

    // INVOICE label on right
    doc.font('Helvetica-Bold').fontSize(28).fillColor('rgba(255,255,255,0.2)')
       .text('INVOICE', W - 180, 22, { width: 140, align: 'right' });

    // ── INVOICE META BAND ──────────────────────────────────────────────────────
    doc.rect(0, 120, W, 60).fill(theme.secondary);

    const metaItems = [
      { label: 'Invoice No.', value: order.orderNumber },
      { label: 'Date',        value: new Date(order.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) },
      { label: 'Status',      value: order.status.toUpperCase() },
      { label: 'Payment',     value: (order.paymentMethod === 'cod' ? 'Cash on Delivery' : order.paymentMethod === 'online' ? 'Online' : order.paymentMethod).toUpperCase() },
    ];
    const colW = (W - M * 2) / metaItems.length;
    metaItems.forEach((item, i) => {
      const x = M + i * colW;
      doc.font('Helvetica').fontSize(8).fillColor('#666666').text(item.label.toUpperCase(), x, 130, { width: colW - 10, characterSpacing: 0.5 });
      doc.font('Helvetica-Bold').fontSize(10).fillColor(theme.accent).text(item.value, x, 143, { width: colW - 10 });
    });

    y = 198;

    // ── BILL TO / SHIP TO ──────────────────────────────────────────────────────
    doc.rect(M, y, (W - M * 2) / 2 - 8, 90).stroke('#E0E0E0');
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#999999')
       .text('BILL TO', M + 12, y + 10, { characterSpacing: 1 });
    doc.font('Helvetica-Bold').fontSize(12).fillColor(theme.text)
       .text(order.deliveryName || order.customer.name || order.customer.phone, M + 12, y + 24);
    doc.font('Helvetica').fontSize(10).fillColor('#555555')
       .text(order.deliveryPhone || order.customer.phone, M + 12, y + 42);
    if (order.customer.email) doc.text(order.customer.email, M + 12, y + 56);

    const shipX = M + (W - M * 2) / 2 + 8;
    doc.rect(shipX, y, (W - M * 2) / 2 - 8, 90).stroke('#E0E0E0');
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#999999')
       .text('SHIP TO', shipX + 12, y + 10, { characterSpacing: 1 });
    doc.font('Helvetica-Bold').fontSize(11).fillColor(theme.text)
       .text(order.deliveryName || order.customer.name || 'Customer', shipX + 12, y + 24);
    if (order.deliveryAddress) {
      doc.font('Helvetica').fontSize(9).fillColor('#555555')
         .text(order.deliveryAddress, shipX + 12, y + 40, { width: (W - M * 2) / 2 - 24 });
    }
    if (order.deliveryCity) doc.font('Helvetica').fontSize(9).fillColor('#555555').text(order.deliveryCity, shipX + 12, y + 70);

    y += 106;

    // ── ITEMS TABLE ────────────────────────────────────────────────────────────
    // Header — columns fit within content area [M .. W-M] (515px)
    doc.rect(M, y, W - M * 2, 28).fill(theme.primary);
    const cols = [
      { label: '#',       x: M + 6,   w: 22,  align: 'left'  },
      { label: 'ITEM',    x: M + 30,  w: 170, align: 'left'  },
      { label: 'DETAILS', x: M + 202, w: 95,  align: 'left'  },
      { label: 'QTY',     x: M + 300, w: 40,  align: 'right' },
      { label: 'PRICE',   x: M + 342, w: 75,  align: 'right' },
      { label: 'TOTAL',   x: M + 420, w: 89,  align: 'right' },
    ];
    cols.forEach(c => {
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#FFFFFF')
         .text(c.label, c.x, y + 9, { width: c.w, align: c.align, characterSpacing: 0.8 });
    });
    y += 28;

    // Rows — auto-expand height for wrapped item names
    order.items.forEach((item, idx) => {
      // Measure wrapped item name height (max 2 lines)
      const nameHeight = doc.font('Helvetica-Bold').fontSize(10).heightOfString(item.name, { width: cols[1].w, ellipsis: true });
      const rowH = Math.max(30, Math.min(48, nameHeight + 18));
      doc.rect(M, y, W - M * 2, rowH).fill(idx % 2 === 0 ? '#FAFAFA' : '#FFFFFF');

      const rowTop = y + Math.max(6, (rowH - 20) / 2);
      doc.font('Helvetica').fontSize(9).fillColor('#888888').text(`${idx + 1}`, cols[0].x, rowTop + 2, { width: cols[0].w });
      doc.font('Helvetica-Bold').fontSize(10).fillColor(theme.text).text(item.name, cols[1].x, rowTop, { width: cols[1].w, ellipsis: true, height: rowH - 8 });

      const details = [item.size, item.color, item.style].filter(Boolean).join(' / ');
      if (details) doc.font('Helvetica').fontSize(8).fillColor('#888888').text(details, cols[2].x, rowTop + 2, { width: cols[2].w, ellipsis: true });

      doc.font('Helvetica').fontSize(10).fillColor(theme.text).text(`${item.quantity}`, cols[3].x, rowTop + 2, { width: cols[3].w, align: 'right' });
      doc.font('Helvetica').fontSize(10).fillColor(theme.text).text(money(item.price), cols[4].x, rowTop + 2, { width: cols[4].w, align: 'right' });
      doc.font('Helvetica-Bold').fontSize(10).fillColor(theme.accent).text(money(item.price * item.quantity), cols[5].x, rowTop + 2, { width: cols[5].w, align: 'right' });

      doc.moveTo(M, y + rowH).lineTo(W - M, y + rowH).stroke('#E8E8E8');
      y += rowH;
    });

    y += 8;

    // ── TOTALS ─────────────────────────────────────────────────────────────────
    const totWidth = 210;
    const totX = W - M - totWidth;   // right-aligned totals block

    const totals = [
      { label: 'Subtotal',      value: order.subtotal,      color: '#555555', bold: false },
      ...(order.couponDiscount > 0 ? [{ label: 'Coupon',       value: -order.couponDiscount, color: '#2E7D32', bold: false }] : []),
      ...(order.discount > 0        ? [{ label: 'Discount',     value: -order.discount,       color: '#2E7D32', bold: false }] : []),
      ...(order.tax > 0             ? [{ label: 'Tax / GST',   value: order.tax,             color: '#555555', bold: false }] : []),
      { label: 'Delivery',      value: order.deliveryCharge || 0, color: '#555555', bold: false },
    ];
    totals.forEach(t => {
      doc.font('Helvetica').fontSize(10).fillColor(t.color).text(t.label, totX, y, { width: 100 });
      doc.font(t.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10).fillColor(t.color)
         .text(money(t.value), totX + 100, y, { width: totWidth - 100, align: 'right' });
      y += 18;
    });

    // Total band — flush with right margin, no overflow
    doc.rect(totX, y + 4, totWidth, 36).fill(theme.primary);
    doc.font('Helvetica-Bold').fontSize(13).fillColor('#FFFFFF')
       .text('TOTAL', totX + 12, y + 13, { width: 90 });
    doc.font('Helvetica-Bold').fontSize(15).fillColor('#FFFFFF')
       .text(money(order.total), totX + 102, y + 11, { width: totWidth - 114, align: 'right' });
    y += 52;

    // Return/Exchange info if applicable
    if (order.returnStatus || order.exchangeStatus || order.cancelReason) {
      y += 10;
      doc.rect(M, y, W - M * 2, 36).fill(order.cancelReason ? '#FFEBEE' : '#FFF3E0');
      const infoColor = order.cancelReason ? '#C62828' : '#E65100';
      const infoLabel = order.cancelReason ? '❌ CANCELLED' : order.returnStatus ? '🔄 RETURN INITIATED' : '🔁 EXCHANGE INITIATED';
      const infoReason = order.cancelReason || order.returnReason || order.exchangeReason || '';
      doc.font('Helvetica-Bold').fontSize(10).fillColor(infoColor).text(infoLabel, M + 12, y + 8);
      if (infoReason) doc.font('Helvetica').fontSize(9).fillColor(infoColor).text(`Reason: ${infoReason}`, M + 12, y + 22);
      y += 46;
    }

    // ── TERMS + SIGNATORY ─────────────────────────────────────────────────────
    y += 12;
    const halfW = (W - M * 2) / 2 - 8;

    // Left: terms box
    doc.rect(M, y, halfW, 78).stroke('#E0E0E0');
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#999999').text('TERMS & POLICY', M + 12, y + 10, { characterSpacing: 1 });
    doc.font('Helvetica').fontSize(8).fillColor('#666666').text(
      `• ${order.business.returnPolicyDays || 7}-day return | ${order.business.exchangePolicyDays || 7}-day exchange.\n• Items must be unused with original packaging.\n• Goods once sold will not be taken back after the policy window.\n• All disputes subject to local jurisdiction.`,
      M + 12, y + 24, { width: halfW - 24, lineGap: 2 }
    );

    // Right: signatory box
    const sigX = M + halfW + 16;
    doc.rect(sigX, y, halfW, 78).stroke('#E0E0E0');
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#999999').text('AUTHORISED SIGNATORY', sigX + 12, y + 10, { characterSpacing: 1 });
    doc.font('Helvetica').fontSize(8).fillColor('#AAAAAA').text('(Digital Signature)', sigX + 12, y + 58);
    doc.moveTo(sigX + 12, y + 54).lineTo(sigX + halfW - 12, y + 54).stroke('#CCCCCC');
    doc.font('Helvetica-Bold').fontSize(10).fillColor(theme.accent).text(`For ${order.business.name}`, sigX + 12, y + 38, { width: halfW - 24, ellipsis: true });

    y += 86;

    // Tracking info
    if (order.trackingId) {
      doc.font('Helvetica').fontSize(9).fillColor('#555555').text(`Tracking ID: ${order.trackingId}`, M, y);
      y += 14;
    }

    // Thank-you line + computer-generated note
    doc.font('Helvetica-Bold').fontSize(11).fillColor(theme.primary)
       .text(theme.tagline, M, y, { width: W - M * 2, align: 'center' });
    y += 16;
    doc.font('Helvetica').fontSize(8).fillColor('#AAAAAA')
       .text(`This is a computer-generated invoice — no signature required. For queries: ${order.business.phone || order.business.email || ''}`,
             M, y, { width: W - M * 2, align: 'center' });

    // Bottom accent strip — pinned to page bottom; push to new page if content overlaps
    const H = 842;
    const stripY = H - 36;
    if (y + 14 >= stripY - 8) doc.addPage();
    doc.rect(0, stripY, W, 36).fill(theme.primary);
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#FFFFFF').fillOpacity(0.7)
       .text(order.business.name.toUpperCase(), M, stripY + 13, { width: W - M * 2, align: 'center', characterSpacing: 2 });
    doc.fillOpacity(1);

    doc.end();
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
}

module.exports = { generateInvoicePDF };
