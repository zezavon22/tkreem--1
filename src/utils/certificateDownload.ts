import {
  CLASS_NAMES,
  PERIOD_LABELS,
  SECTION_LOGOS,
  SEM_LABELS,
  YEAR_LABELS,
} from "../data/initialStudents";
import type {
  CertificatePayload,
  ClassKey,
  PeriodKey,
  SemesterKey,
  YearKey,
} from "../types/portal";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapArabicText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

export async function downloadCertificateImage(
  payload: CertificatePayload,
  year: YearKey,
  semester: SemesterKey,
  period: PeriodKey,
  classKey: ClassKey
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const width = 2400;
  const height = 1700;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Background subtle gradient matching .certificate-frame
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, "rgba(252, 228, 236, 0.45)");
  grad.addColorStop(0.5, "#FFFFFF");
  grad.addColorStop(1, "rgba(243, 232, 255, 0.5)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Outer & Inner Gold Double Border
  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 14;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  ctx.strokeStyle = "rgba(212, 175, 55, 0.45)";
  ctx.lineWidth = 4;
  ctx.strokeRect(82, 82, width - 164, height - 164);

  // Decorative Gold Corners
  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 10;
  const cLen = 84;
  const m = 66;
  const corners: Array<[number, number, number, number]> = [
    [m, m, 1, 1],
    [width - m, m, -1, 1],
    [m, height - m, 1, -1],
    [width - m, height - m, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * cLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * cLen, cy);
    ctx.stroke();
  }

  // Center circular section emblem at top
  const logoKey =
    payload.template === "achievement"
      ? "achievers"
      : payload.template === "exhibition"
      ? "exhibition"
      : payload.template === "braah"
      ? "braah"
      : payload.section;
  const logoSrc = SECTION_LOGOS[logoKey];
  const logoImg = await loadImage(logoSrc);
  let yCursor = 165;

  if (logoImg) {
    const logoSize = 210;
    const centerX = width / 2;
    const centerY = yCursor + logoSize / 2;

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, logoSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = "#FFFFFF";
    ctx.fill();
    ctx.clip();

    const ratio = Math.min(
      (logoSize - 12) / logoImg.width,
      (logoSize - 12) / logoImg.height
    );
    const drawW = logoImg.width * ratio;
    const drawH = logoImg.height * ratio;
    ctx.drawImage(
      logoImg,
      centerX - drawW / 2,
      centerY - drawH / 2,
      drawW,
      drawH
    );
    ctx.restore();

    ctx.beginPath();
    ctx.arc(centerX, centerY, logoSize / 2, 0, Math.PI * 2);
    ctx.strokeStyle = "#D4AF37";
    ctx.lineWidth = 5;
    ctx.stroke();

    yCursor += logoSize + 60;
  } else {
    yCursor += 60;
  }

  ctx.direction = "rtl";
  ctx.textAlign = "center";

  // Ministry & School line
  ctx.fillStyle = "#6B21A8";
  ctx.font = '700 32px "Tajawal", sans-serif';
  ctx.fillText(
    "المملكة العربية السعودية · وزارة التعليم · المتوسطة السادسة والسبعون",
    width / 2,
    yCursor
  );
  yCursor += 56;

  // Section badge text
  ctx.fillStyle = "#D81B60";
  ctx.font = '800 34px "Tajawal", sans-serif';
  ctx.fillText(payload.badgeText, width / 2, yCursor);
  yCursor += 108;

  // Heading
  ctx.fillStyle = "#6B21A8";
  ctx.font = '700 92px "Amiri", serif';
  ctx.fillText(payload.heading, width / 2, yCursor);
  yCursor += 86;

  // Greeting line
  const introText =
    payload.introLine ??
    "تسرّ معلمة اللغة العربية بالمتوسطة السادسة والسبعين أن تتقدّم بخالص التهنئة والتقدير للطالبة المبدعة:";
  ctx.fillStyle = "#475569";
  ctx.font = '500 36px "Tajawal", sans-serif';
  ctx.fillText(introText, width / 2, yCursor);
  yCursor += 110;

  // Recipient Name
  ctx.fillStyle = "#D81B60";
  ctx.font = '700 84px "Amiri", serif';
  ctx.fillText(payload.recipientName, width / 2, yCursor);

  const nameWidth = Math.max(520, ctx.measureText(payload.recipientName).width + 140);
  ctx.strokeStyle = "#D4AF37";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(width / 2 - nameWidth / 2, yCursor + 28);
  ctx.lineTo(width / 2 + nameWidth / 2, yCursor + 28);
  ctx.stroke();
  yCursor += 92;

  // Class & Term line
  const className = CLASS_NAMES[classKey];
  ctx.fillStyle = "#6B21A8";
  ctx.font = '700 32px "Tajawal", sans-serif';
  ctx.fillText(
    `الصف: ${className}  ·  ${YEAR_LABELS[year]}  ·  ${SEM_LABELS[semester]} (${PERIOD_LABELS[period]})`,
    width / 2,
    yCursor
  );
  yCursor += 84;

  // Reason Paragraph (wrapped)
  ctx.fillStyle = "#334155";
  ctx.font = '500 34px "Tajawal", sans-serif';
  const lines = wrapArabicText(ctx, payload.reasonLine, 1860);
  for (const line of lines.slice(0, 3)) {
    ctx.fillText(line, width / 2, yCursor);
    yCursor += 56;
  }

  // Bottom signatures divider
  const sigTop = height - 290;
  ctx.strokeStyle = "rgba(244, 114, 182, 0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 680, sigTop);
  ctx.lineTo(width / 2 + 680, sigTop);
  ctx.stroke();

  // Right signature (Teacher)
  const teacherRoleTitle = payload.teacherTitle ?? "معلمة اللغة العربية";
  const rightX = width / 2 + 340;
  ctx.fillStyle = "#64748B";
  ctx.font = '700 28px "Tajawal", sans-serif';
  ctx.fillText(teacherRoleTitle, rightX, sigTop + 65);
  ctx.fillStyle = "#D81B60";
  ctx.font = '700 44px "Amiri", serif';
  ctx.fillText("أ. بسمة الردادي", rightX, sigTop + 130);

  // Left signature (Principal)
  const leftX = width / 2 - 340;
  ctx.fillStyle = "#64748B";
  ctx.font = '700 28px "Tajawal", sans-serif';
  ctx.fillText("قائدة المدرسة", leftX, sigTop + 65);
  ctx.fillStyle = "#6B21A8";
  ctx.font = '700 44px "Amiri", serif';
  ctx.fillText("أ. منال رحيم", leftX, sigTop + 130);

  // Export PNG Blob and trigger download
  const safeName = payload.recipientName.replace(/[\\/:*?"<>|]/g, "_").trim();
  const fileName = `شهادة_${safeName || "طالبة"}.png`;

  await new Promise<void>((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve();
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      resolve();
    }, "image/png");
  });
}
