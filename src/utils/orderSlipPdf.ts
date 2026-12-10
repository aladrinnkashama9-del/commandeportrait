import { jsPDF } from 'jspdf';
import {
  formatColorStyleLabel,
  getOrderFinancials,
  PORTALAD_LOGO_PATH,
} from '../data/catalog';
import { ConfirmedOrder, DashboardContacts } from '../types/portalad';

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

export async function generateOrderSlipPdf(
  order: ConfirmedOrder,
  contacts: DashboardContacts,
  photoUrl: string
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 15;
  const contentWidth = pageWidth - margin * 2;

  const [logoAsset, photoAsset] = await Promise.all([
    loadRasterImageForPdf(PORTALAD_LOGO_PATH, true),
    loadRasterImageForPdf(photoUrl, false),
  ]);

  let y = 15;

  // Top accent bar (PortAlad blue -> flame red)
  doc.setFillColor(11, 63, 214);
  doc.rect(margin, y, contentWidth * 0.65, 2, 'F');
  doc.setFillColor(232, 36, 18);
  doc.rect(margin + contentWidth * 0.65, y, contentWidth * 0.35, 2, 'F');
  y += 6;

  // Header left: Logo + Brand
  let headerTextX = margin;
  if (logoAsset) {
    doc.addImage(logoAsset.dataUrl, logoAsset.format, margin, y, 13, 13);
    headerTextX = margin + 16;
  }

  doc.setTextColor(11, 21, 56);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('PortAlad — Bon de Commande & Livraison', headerTextX, y + 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(80, 90, 110);
  const contactLine = [
    'Plateforme de Portrait, Cadres & Design HD',
    contacts.numero,
    contacts.email,
  ]
    .filter(Boolean)
    .join(' · ');
  const contactLines = doc.splitTextToSize(contactLine, 105) as string[];
  doc.text(contactLines, headerTextX, y + 10);

  // Header right: Order number, dates
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(11, 63, 214);
  doc.text(`#${order.orderNumber}`, pageWidth - margin, y + 5, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 105);
  doc.text(`Date : ${order.createdAt}`, pageWidth - margin, y + 10, {
    align: 'right',
  });

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(232, 36, 18);
  const deliveryHeader = doc.splitTextToSize(
    `Date de livraison client : ${order.estimatedDeliveryDate}`,
    65
  ) as string[];
  doc.text(deliveryHeader, pageWidth - margin, y + 15, { align: 'right' });

  y += Math.max(20, 15 + deliveryHeader.length * 4) + 3;

  // Header bottom rule
  doc.setDrawColor(11, 21, 56);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 7;

  // Two-column boxes: Client info (left) & HD Photo reference (right)
  const boxGap = 6;
  const leftBoxW = (contentWidth - boxGap) * 0.52;
  const rightBoxW = (contentWidth - boxGap) * 0.48;
  const rightBoxX = margin + leftBoxW + boxGap;

  const clientName = `${order.user.prenom} ${order.user.nom}`;
  const addressLines = doc.splitTextToSize(
    order.user.adresseReelle || '—',
    leftBoxW - 8
  ) as string[];
  const leftNeededH = 38 + addressLines.length * 4 + (order.user.telegramUsername ? 9 : 0);
  const boxH = Math.max(48, leftNeededH);

  // Left box
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, leftBoxW, boxH, 2, 2, 'S');

  let ly = y + 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('INFORMATIONS CLIENT & LIVRAISON', margin + 4, ly);
  ly += 6;

  doc.setFontSize(7.5);
  doc.text('Client', margin + 4, ly);
  ly += 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(11, 21, 56);
  doc.text(clientName, margin + 4, ly);
  ly += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Adresse réelle', margin + 4, ly);
  ly += 4;
  doc.setFontSize(8.5);
  doc.setTextColor(11, 21, 56);
  doc.text(addressLines, margin + 4, ly);
  ly += addressLines.length * 4 + 2;

  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('WhatsApp', margin + 4, ly);
  ly += 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(11, 21, 56);
  doc.text(order.user.whatsapp || '—', margin + 4, ly);

  if (order.user.telegramUsername) {
    ly += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Telegram : ${order.user.telegramUsername}`, margin + 4, ly);
  }

  // Right box
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(rightBoxX, y, rightBoxW, boxH, 2, 2, 'S');

  let ry = y + 6;
  const textAreaW = photoAsset ? rightBoxW - 30 : rightBoxW - 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('RÉFÉRENCE VISUELLE HD', rightBoxX + 4, ry);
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
  doc.text('Impression HD (300 DPI)', rightBoxX + 4, ry);
  ry += 5;

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Statut : ${order.status || 'En attente'}`, rightBoxX + 4, ry);

  if (photoAsset) {
    const maxImgW = 22;
    const maxImgH = boxH - 10;
    const ratio = Math.min(maxImgW / photoAsset.width, maxImgH / photoAsset.height);
    const drawW = photoAsset.width * ratio;
    const drawH = photoAsset.height * ratio;
    const imgX = rightBoxX + rightBoxW - drawW - 4;
    const imgY = y + 5;
    doc.addImage(photoAsset.dataUrl, photoAsset.format, imgX, imgY, drawW, drawH);
    doc.setDrawColor(203, 213, 225);
    doc.rect(imgX, imgY, drawW, drawH, 'S');
  }

  y += boxH + 8;

  // Specifications Table
  const colWidths = [55, 43, 44, 14, 24]; // sums to 180mm
  const headers = ['Description', 'Dimensions', 'Cadre', 'Qté', 'Total'];
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 9, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(11, 21, 56);
  let cx = margin;
  headers.forEach((h, i) => {
    const colW = colWidths[i];
    if (i > 0) {
      doc.line(cx, y, cx, y + 9);
    }
    const align = i === 3 ? 'center' : i === 4 ? 'right' : 'left';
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

  // Table Row
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const descLines = doc.splitTextToSize(
    `${order.creationType}\nCouleur / Rendu : ${formatColorStyleLabel(
      order.colorStyle,
      order.customColorNote
    )}`,
    colWidths[0] - 5
  ) as string[];
  const dimLines = doc.splitTextToSize(order.dimensionsLabel, colWidths[1] - 5) as string[];
  const frameLines = doc.splitTextToSize(order.frameName, colWidths[2] - 5) as string[];
  const maxLines = Math.max(descLines.length, dimLines.length, frameLines.length, 1);
  const rowH = Math.max(12, maxLines * 4.5 + 6);

  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, rowH, 'S');

  const fin = getOrderFinancials(order);
  cx = margin;
  const rowValues = [
    descLines,
    dimLines,
    frameLines,
    [String(order.quantity)],
    [`${fin.itemsSubtotalUsd.toFixed(2).replace('.', ',')} $`],
  ];
  rowValues.forEach((lines, i) => {
    const colW = colWidths[i];
    if (i > 0) {
      doc.line(cx, y, cx, y + rowH);
    }
    doc.setFont('helvetica', i === 4 || i === 0 ? 'bold' : 'normal');
    doc.setTextColor(11, 21, 56);
    const align = i === 3 ? 'center' : i === 4 ? 'right' : 'left';
    const textX =
      align === 'center'
        ? cx + colW / 2
        : align === 'right'
        ? cx + colW - 3
        : cx + 3;
    doc.text(lines, textX, y + 6, { align });
    cx += colW;
  });

  y += rowH;

  // Delivery fee row
  const delRowH = 8.5;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, delRowH, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Frais de livraison${fin.deliveryZoneName ? ` (${fin.deliveryZoneName})` : ''}`,
    margin + contentWidth - colWidths[4] - 3,
    y + 5.6,
    { align: 'right' }
  );
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(11, 21, 56);
  doc.text(
    fin.deliveryFeeUsd > 0
      ? `+${fin.deliveryFeeUsd.toFixed(2).replace('.', ',')} $`
      : 'Offerte (0,00 $)',
    pageWidth - margin - 3,
    y + 5.6,
    { align: 'right' }
  );
  y += delRowH;

  // Total row
  const totalRowH = 9.5;
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, totalRowH, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(11, 21, 56);
  doc.text('TOTAL À PAYER', margin + contentWidth - colWidths[4] - 3, y + 6.3, {
    align: 'right',
  });
  doc.setTextColor(11, 63, 214);
  doc.text(
    `${fin.totalPriceUsd.toFixed(2).replace('.', ',')} $`,
    pageWidth - margin - 3,
    y + 6.3,
    { align: 'right' }
  );

  y += totalRowH + 6;

  // Notes if present
  if (order.notes && order.notes.trim()) {
    const noteLines = doc.splitTextToSize(
      `Instructions client : ${order.notes.trim()}`,
      contentWidth - 8
    ) as string[];
    const noteH = noteLines.length * 4.5 + 6;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(margin, y, contentWidth, noteH, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(noteLines, margin + 4, y + 5.5);
    y += noteH + 6;
  }

  // Signature Boxes
  const sigW = (contentWidth - 8) / 2;
  const sigH = 28;
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, sigW, sigH, 2, 2, 'S');
  doc.roundedRect(margin + sigW + 8, y, sigW, sigH, 2, 2, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(11, 21, 56);
  doc.text('Visa Atelier / Livreur PortAlad', margin + 4, y + 6);
  doc.text('Accusé de réception Client', margin + sigW + 12, y + 6);

  doc.setDrawColor(148, 163, 184);
  doc.line(margin + 4, y + 19, margin + sigW - 4, y + 19);
  doc.line(margin + sigW + 12, y + 19, margin + contentWidth - 4, y + 19);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Date & signature au départ', margin + 4, y + 23.5);
  doc.text(
    'Reçu conforme le ____ / ____ / ________ · Signature',
    margin + sigW + 12,
    y + 23.5
  );

  doc.save(`Bon_de_commande_${order.orderNumber}.pdf`);
}
