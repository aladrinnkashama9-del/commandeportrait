import { jsPDF } from 'jspdf';
import {
  formatColorStyleLabel,
  getOrderFinancials,
  PORTALAD_LOGO_PATH,
} from '../data/catalog';
import {
  ConfirmedOrder,
  DashboardContacts,
  DeliveryInvoice,
} from '../types/portalad';

interface LoadedImageAsset {
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

async function loadRasterImageForPdf(
  url: string,
  preferPng = false
): Promise<LoadedImageAsset | null> {
  if (!url) return null;
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image load error'));
      img.src = url;
    });

    const natW = img.naturalWidth || 1;
    const natH = img.naturalHeight || 1;
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const width = Math.max(1, Math.round(natW * scale));
    const height = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (!preferPng) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    const format = preferPng ? 'PNG' : 'JPEG';
    const dataUrl = preferPng
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.9);

    return { dataUrl, format, width, height };
  } catch {
    return null;
  }
}

export function buildFallbackDeliveryInvoice(
  order: ConfirmedOrder
): DeliveryInvoice {
  if (order.deliveryInvoice) return order.deliveryInvoice;
  const clean = (order.orderNumber || '').trim();
  const invoiceNumber = clean.startsWith('PA-')
    ? `FL-${clean.slice(3)}`
    : `FL-${clean || Date.now().toString(36).toUpperCase()}`;
  const now = new Date();
  return {
    invoiceNumber,
    generatedAt: now.toLocaleString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    generatedAtIso: now.toISOString(),
    orderNumber: order.orderNumber,
    clientFullName: `${order.user.prenom} ${order.user.nom}`.trim(),
    clientAddress: order.user.adresseReelle,
    clientWhatsapp: order.user.whatsapp,
    clientTelegram: order.user.telegramUsername,
    creationType: order.creationType,
    dimensionsLabel: order.dimensionsLabel,
    frameName: order.frameName,
    colorStyle: order.colorStyle,
    customColorNote: order.customColorNote,
    quantity: order.quantity,
    unitPriceUsd: order.unitPriceUsd,
    deliveryFeeUsd: order.deliveryFeeUsd,
    deliveryZoneName: order.deliveryZoneName,
    totalPriceUsd: order.totalPriceUsd,
    deliveryDate:
      order.estimatedDeliveryDate || order.requestedDeliveryDate || 'À convenir',
    notes: order.notes || undefined,
  };
}

function formatUsd(amount: number): string {
  return `${Number(amount || 0).toFixed(2).replace('.', ',')} $`;
}

export async function generateDeliveryInvoicePdf(
  order: ConfirmedOrder,
  contacts: DashboardContacts,
  photoUrl: string
): Promise<void> {
  const invoice = buildFallbackDeliveryInvoice(order);
  const fin = getOrderFinancials({
    quantity: invoice.quantity,
    unitPriceUsd: invoice.unitPriceUsd,
    totalPriceUsd: invoice.totalPriceUsd,
    deliveryFeeUsd: invoice.deliveryFeeUsd ?? order.deliveryFeeUsd,
    deliveryZoneName: invoice.deliveryZoneName ?? order.deliveryZoneName,
  });
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  const [logoAsset, photoAsset] = await Promise.all([
    loadRasterImageForPdf(PORTALAD_LOGO_PATH, true),
    loadRasterImageForPdf(photoUrl, false),
  ]);

  let y = 14;

  // Top PortAlad accent bar
  doc.setFillColor(11, 63, 214);
  doc.rect(margin, y, contentWidth * 0.65, 2.2, 'F');
  doc.setFillColor(232, 36, 18);
  doc.rect(margin + contentWidth * 0.65, y, contentWidth * 0.35, 2.2, 'F');
  y += 6.5;

  // Left: Logo + Brand & Issuer Info
  let headerTextX = margin;
  if (logoAsset) {
    doc.addImage(logoAsset.dataUrl, logoAsset.format, margin, y, 13, 13);
    headerTextX = margin + 16;
  }

  doc.setTextColor(11, 21, 56);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('PortAlad — FACTURE DE LIVRAISON', headerTextX, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const issuerParts = [
    'Atelier de Portraits, Cadres & Design HD',
    contacts.numero ? `Tél : ${contacts.numero}` : '',
    contacts.email ? `E-mail : ${contacts.email}` : '',
    contacts.siteInternet || '',
  ].filter(Boolean);
  const issuerLines = doc.splitTextToSize(issuerParts.join(' · '), 100) as string[];
  doc.text(issuerLines, headerTextX, y + 10);

  // Right: Invoice metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(11, 63, 214);
  doc.text(`N° ${invoice.invoiceNumber}`, pageWidth - margin, y + 4.5, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Commande : #${invoice.orderNumber}`, pageWidth - margin, y + 9.5, {
    align: 'right',
  });
  doc.text(`Émise le : ${invoice.generatedAt}`, pageWidth - margin, y + 14, {
    align: 'right',
  });

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(180, 83, 9);
  doc.text('Statut : En cours de livraison', pageWidth - margin, y + 18.5, {
    align: 'right',
  });

  y += Math.max(22, 10 + issuerLines.length * 4) + 3;

  // Divider rule
  doc.setDrawColor(11, 21, 56);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // Two columns: Destinataire (left) & Colis / Visuel HD (right)
  const boxGap = 6;
  const leftBoxW = (contentWidth - boxGap) * 0.54;
  const rightBoxW = (contentWidth - boxGap) * 0.46;
  const rightBoxX = margin + leftBoxW + boxGap;

  const addressLines = doc.splitTextToSize(
    invoice.clientAddress || '—',
    leftBoxW - 8
  ) as string[];
  const deliveryDateLines = doc.splitTextToSize(
    `Livraison prévue : ${invoice.deliveryDate}`,
    leftBoxW - 8
  ) as string[];
  const leftNeededH =
    38 +
    addressLines.length * 4 +
    deliveryDateLines.length * 4 +
    (invoice.clientTelegram ? 5 : 0);
  const boxH = Math.max(52, leftNeededH);

  // Left Box: Client / Recipient
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, leftBoxW, boxH, 2, 2, 'S');

  let ly = y + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('FACTURÉ & LIVRÉ À', margin + 4, ly);
  ly += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(11, 21, 56);
  doc.text(invoice.clientFullName || '—', margin + 4, ly);
  ly += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Adresse de livraison :', margin + 4, ly);
  ly += 4;
  doc.setFontSize(8.5);
  doc.setTextColor(11, 21, 56);
  doc.text(addressLines, margin + 4, ly);
  ly += addressLines.length * 4 + 2.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`WhatsApp : ${invoice.clientWhatsapp || '—'}`, margin + 4, ly);
  ly += 4.5;

  if (invoice.clientTelegram) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`Telegram : ${invoice.clientTelegram}`, margin + 4, ly);
    ly += 4.5;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(232, 36, 18);
  doc.text(deliveryDateLines, margin + 4, ly);

  // Right Box: Colis / Reference
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(rightBoxX, y, rightBoxW, boxH, 2, 2, 'S');

  let ry = y + 6;
  const textAreaW = photoAsset ? rightBoxW - 30 : rightBoxW - 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('DÉTAILS DU COLIS', rightBoxX + 4, ry);
  ry += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  const fileLines = doc.splitTextToSize(
    `Fichier : ${order.sourceFileName}`,
    textAreaW
  ) as string[];
  doc.text(fileLines, rightBoxX + 4, ry);
  ry += fileLines.length * 4 + 2;

  if (order.imageWidthPx && order.imageHeightPx) {
    doc.text(
      `Résolution : ${order.imageWidthPx} × ${order.imageHeightPx} px`,
      rightBoxX + 4,
      ry
    );
    ry += 5;
  }

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(11, 63, 214);
  doc.text('Tirage HD (300 DPI)', rightBoxX + 4, ry);
  ry += 5;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Date commande : ${order.createdAt}`, rightBoxX + 4, ry);

  if (photoAsset) {
    const maxImgW = 22;
    const maxImgH = boxH - 10;
    const ratio = Math.min(
      maxImgW / photoAsset.width,
      maxImgH / photoAsset.height
    );
    const drawW = photoAsset.width * ratio;
    const drawH = photoAsset.height * ratio;
    const imgX = rightBoxX + rightBoxW - drawW - 4;
    const imgY = y + 5;
    doc.addImage(photoAsset.dataUrl, photoAsset.format, imgX, imgY, drawW, drawH);
    doc.setDrawColor(203, 213, 225);
    doc.rect(imgX, imgY, drawW, drawH, 'S');
  }

  y += boxH + 8;

  // Financial Invoice Table
  const colWidths = [64, 46, 14, 28, 28]; // sums to 180mm
  const headers = ['Désignation & Cadre', 'Format / Dimensions', 'Qté', 'P.U.', 'Montant'];

  doc.setFillColor(11, 21, 56);
  doc.setDrawColor(11, 21, 56);
  doc.rect(margin, y, contentWidth, 9, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  let cx = margin;
  headers.forEach((h, i) => {
    const colW = colWidths[i];
    const align = i === 2 ? 'center' : i >= 3 ? 'right' : 'left';
    const textX =
      align === 'center'
        ? cx + colW / 2
        : align === 'right'
        ? cx + colW - 3
        : cx + 3;
    doc.text(h.toUpperCase(), textX, y + 5.8, { align });
    cx += colW;
  });
  y += 9;

  // Item row
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const colorLabel = formatColorStyleLabel(
    invoice.colorStyle ?? order.colorStyle,
    invoice.customColorNote ?? order.customColorNote
  );
  const descLines = doc.splitTextToSize(
    `${invoice.creationType}\nCadre : ${invoice.frameName}\nCouleur / Rendu : ${colorLabel}`,
    colWidths[0] - 5
  ) as string[];
  const dimLines = doc.splitTextToSize(
    invoice.dimensionsLabel,
    colWidths[1] - 5
  ) as string[];
  const maxLines = Math.max(descLines.length, dimLines.length, 1);
  const rowH = Math.max(14, maxLines * 4.5 + 6);

  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, rowH, 'S');

  cx = margin;
  const rowValues = [
    descLines,
    dimLines,
    [String(invoice.quantity)],
    [formatUsd(invoice.unitPriceUsd)],
    [formatUsd(fin.itemsSubtotalUsd)],
  ];

  rowValues.forEach((lines, i) => {
    const colW = colWidths[i];
    if (i > 0) {
      doc.line(cx, y, cx, y + rowH);
    }
    doc.setFont('helvetica', i === 0 || i === 4 ? 'bold' : 'normal');
    doc.setTextColor(11, 21, 56);
    const align = i === 2 ? 'center' : i >= 3 ? 'right' : 'left';
    const textX =
      align === 'center'
        ? cx + colW / 2
        : align === 'right'
        ? cx + colW - 3
        : cx + 3;
    doc.text(lines, textX, y + 6, { align });
    cx += colW;
  });

  y += rowH + 6;

  // Totals Summary Box (Right aligned)
  const totalsW = 84;
  const totalsX = pageWidth - margin - totalsW;
  const hasZoneLine = Boolean(fin.deliveryZoneName);
  const totalsBoxH = hasZoneLine ? 29 : 25;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(totalsX, y, totalsW, totalsBoxH, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Sous-total articles :', totalsX + 4, y + 6.5);
  doc.text(formatUsd(fin.itemsSubtotalUsd), totalsX + totalsW - 4, y + 6.5, {
    align: 'right',
  });

  doc.text('Frais de livraison :', totalsX + 4, y + 12);
  doc.text(
    fin.deliveryFeeUsd > 0 ? `+${formatUsd(fin.deliveryFeeUsd)}` : 'Offerte (0,00 $)',
    totalsX + totalsW - 4,
    y + 12,
    { align: 'right' }
  );

  let dividerY = y + 15.5;
  if (fin.deliveryZoneName) {
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Zone : ${fin.deliveryZoneName}`, totalsX + 4, y + 16.5);
    dividerY = y + 19.5;
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(totalsX + 3, dividerY, totalsX + totalsW - 3, dividerY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(11, 63, 214);
  doc.text('TOTAL FACTURE :', totalsX + 4, dividerY + 6);
  doc.text(formatUsd(fin.totalPriceUsd), totalsX + totalsW - 4, dividerY + 6, {
    align: 'right',
  });

  // Optional Delivery Instructions on left side next to totals
  if (invoice.notes && invoice.notes.trim()) {
    const noteW = contentWidth - totalsW - 6;
    const noteLines = doc.splitTextToSize(
      `Instructions de livraison : ${invoice.notes.trim()}`,
      noteW - 8
    ) as string[];
    const noteH = Math.max(totalsBoxH, noteLines.length * 4.5 + 6);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, noteW, noteH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(noteLines, margin + 4, y + 6);
    y += Math.max(totalsBoxH, noteH) + 8;
  } else {
    y += totalsBoxH + 8;
  }

  // Handoff & Signature Boxes
  const sigW = (contentWidth - 8) / 2;
  const sigH = 28;
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, sigW, sigH, 2, 2, 'S');
  doc.roundedRect(margin + sigW + 8, y, sigW, sigH, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(11, 21, 56);
  doc.text('Visa Livreur / Atelier PortAlad', margin + 4, y + 6);
  doc.text('Bon pour réception & Paiement Client', margin + sigW + 12, y + 6);

  doc.setDrawColor(148, 163, 184);
  doc.line(margin + 4, y + 19, margin + sigW - 4, y + 19);
  doc.line(margin + sigW + 12, y + 19, margin + contentWidth - 4, y + 19);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Remis en main propre pour livraison', margin + 4, y + 23.5);
  doc.text(
    'Livré le ____ / ____ / ________ · Signature client',
    margin + sigW + 12,
    y + 23.5
  );

  doc.save(`Facture_de_livraison_${invoice.invoiceNumber}.pdf`);
}
