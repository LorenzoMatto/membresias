import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { QR_PERSONAL_TTL_SECONDS } from '@loyalty/shared';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { redis } from '../../lib/redis.js';

export interface QrPersonalPayload {
  tipo: 'qr_personal';
  clienteId: string;
  comercioId: string;
  nonce: string;
  iat?: number;
  exp?: number;
}

export function getPublicPortalUrl(slug: string): string {
  const base = env.APP_DOMAIN.replace(/\/$/, '');
  // El QR que imprime el comercio representa la activación presencial.
  return `${base}/a/${slug}`;
}

export async function generarQRPublicoPng(slug: string): Promise<Buffer> {
  const url = getPublicPortalUrl(slug);
  return QRCode.toBuffer(url, {
    type: 'png',
    width: 512,
    margin: 2,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

export async function generarQRPublicoDataUrl(slug: string): Promise<string> {
  const url = getPublicPortalUrl(slug);
  return QRCode.toDataURL(url, {
    width: 512,
    margin: 2,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });
}

export async function generarQRPublicoPdf(options: {
  comercioNombre: string;
  programaNombre?: string | null;
  descripcionRecompensa?: string | null;
  slug: string;
}): Promise<Buffer> {
  const qrBuffer = await generarQRPublicoPng(options.slug);
  const url = getPublicPortalUrl(options.slug);

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc
      .rect(36, 36, doc.page.width - 72, doc.page.height - 72)
      .lineWidth(2)
      .stroke('#4f46e5');

    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(26)
      .text(options.comercioNombre, { align: 'center' });

    doc.moveDown(0.5);
    doc
      .fillColor('#4f46e5')
      .font('Helvetica-Bold')
      .fontSize(16)
      .text(options.programaNombre ?? 'Programa de Fidelización Digital', { align: 'center' });

    if (options.descripcionRecompensa) {
      doc.moveDown(0.4);
      doc
        .fillColor('#334155')
        .font('Helvetica')
        .fontSize(13)
        .text(`Recompensa: ${options.descripcionRecompensa}`, { align: 'center' });
    }

    doc.moveDown(1.5);
    const qrSize = 280;
    const x = (doc.page.width - qrSize) / 2;
    doc.image(qrBuffer, x, doc.y, { width: qrSize, height: qrSize });

    doc.y += qrSize + 24;
    doc
      .fillColor('#0f172a')
      .font('Helvetica-Bold')
      .fontSize(15)
      .text('Escanea este código QR con la cámara de tu celular', { align: 'center' });

    doc.moveDown(0.4);
    doc
      .fillColor('#475569')
      .font('Helvetica')
      .fontSize(12)
      .text('Suma sellos digitales en cada visita sin descargar aplicaciones.', {
        align: 'center',
      });

    doc.moveDown(1.2);
    doc.fillColor('#64748b').font('Helvetica').fontSize(10).text(url, { align: 'center' });

    doc.end();
  });
}

export async function generarQRPersonalToken(
  app: FastifyInstance,
  clienteId: string,
  comercioId: string,
): Promise<{
  qrToken: string;
  qrDataUrl: string;
  expiresAt: string;
  ttlSeconds: number;
}> {
  const nonce = randomUUID();
  const qrToken = app.jwt.sign(
    {
      tipo: 'qr_personal',
      clienteId,
      comercioId,
      nonce,
    },
    {
      key: env.QR_TOKEN_SECRET,
      expiresIn: QR_PERSONAL_TTL_SECONDS,
    },
  );

  const qrDataUrl = await QRCode.toDataURL(qrToken, {
    width: 360,
    margin: 2,
    color: {
      dark: '#0f172a',
      light: '#ffffff',
    },
  });

  const expiresAt = new Date(Date.now() + QR_PERSONAL_TTL_SECONDS * 1000).toISOString();

  return {
    qrToken,
    qrDataUrl,
    expiresAt,
    ttlSeconds: QR_PERSONAL_TTL_SECONDS,
  };
}

export async function generarQRPersonalPng(qrToken: string): Promise<Buffer> {
  return QRCode.toBuffer(qrToken, {
    type: 'png',
    width: 360,
    margin: 2,
  });
}

export async function verificarQRPersonalToken(
  app: FastifyInstance,
  token: string,
): Promise<QrPersonalPayload> {
  try {
    const decoded = await app.jwt.verify<QrPersonalPayload>(token, {
      key: env.QR_TOKEN_SECRET,
    });
    if (
      decoded.tipo !== 'qr_personal' ||
      !decoded.clienteId ||
      !decoded.comercioId ||
      !decoded.nonce
    ) {
      throw new Error('Payload inválido');
    }
    return decoded;
  } catch {
    throw new AppError(400, 'QR no válido o expirado. Pide al cliente que actualice su tarjeta.');
  }
}

export async function consumirQRPersonalToken(payload: QrPersonalPayload): Promise<void> {
  const ttl = Math.floor((payload.exp ?? 0) - Date.now() / 1000);
  if (ttl <= 0) {
    throw new AppError(400, 'QR no válido o expirado.');
  }

  const result = await redis.set(`qr:used:${payload.nonce}`, '1', 'EX', ttl, 'NX');
  if (result !== 'OK') {
    throw new AppError(409, 'Este código QR ya fue utilizado. Pide al cliente que lo actualice.');
  }
}
