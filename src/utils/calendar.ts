import { Language, OrderItem } from '../types';

function formatUtcIcs(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function getOrderCalendarTimes(order: OrderItem): { startMs: number; endMs: number } {
  const now = Date.now();
  let startMs = now;
  let endMs = now + 30 * 60000;

  if (order.taskExpireAt && order.taskExpireAt > now) {
    endMs = order.taskExpireAt;
    startMs = Math.max(now, order.taskExpireAt - 30 * 60000);
    if (endMs <= startMs) {
      endMs = startMs + 30 * 60000;
    }
  }

  return { startMs, endMs };
}

export function buildGoogleCalendarUrl(
  order: OrderItem,
  lang: Language,
  isFreeOrder: boolean,
  paymentLabel: string
): string {
  const { startMs, endMs } = getOrderCalendarTimes(order);
  const dates = `${formatUtcIcs(startMs)}/${formatUtcIcs(endMs)}`;
  const text = `[LOOP NCCU] ${order.taskTitle}`;
  const location = `國立政治大學 ${order.taskLocation}`;
  const priceText = isFreeOrder
    ? lang === 'zh'
      ? '0 元免費互助'
      : 'Free Mutual Aid'
    : `NT$ ${order.taskPrice} (${paymentLabel})`;
  const currentHref = typeof window !== 'undefined' ? window.location.href : '';
  const details =
    lang === 'zh'
      ? `政大圈圈 LOOP NCCU 校園任務行程\n任務項目：${order.taskTitle}\n金額／付款方式：${priceText}\n平台連結：${currentHref}`
      : `LOOP NCCU Campus Task\nTask: ${order.taskTitle}\nPayment: ${priceText}\nLink: ${currentHref}`;

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text,
    dates,
    location,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildOrderIcsContent(
  order: OrderItem,
  lang: Language,
  isFreeOrder: boolean,
  paymentLabel: string
): string {
  const { startMs, endMs } = getOrderCalendarTimes(order);
  const nowStamp = formatUtcIcs(Date.now());
  const dtStart = formatUtcIcs(startMs);
  const dtEnd = formatUtcIcs(endMs);
  const summary = `[LOOP NCCU] ${order.taskTitle}`;
  const location = `國立政治大學 ${order.taskLocation}`;
  const priceText = isFreeOrder
    ? lang === 'zh'
      ? '0 元免費互助'
      : 'Free Mutual Aid'
    : `NT$ ${order.taskPrice} (${paymentLabel})`;
  const currentHref = typeof window !== 'undefined' ? window.location.href : '';
  const description =
    lang === 'zh'
      ? `政大圈圈 LOOP NCCU 校園任務行程\n任務項目：${order.taskTitle}\n地點：${location}\n金額／付款方式：${priceText}\n平台連結：${currentHref}`
      : `LOOP NCCU Campus Task\nTask: ${order.taskTitle}\nLocation: ${location}\nPayment: ${priceText}\nLink: ${currentHref}`;

  const safeUid = `${order.id.replace(/[^a-zA-Z0-9_-]/g, '') || 'task'}@loop.nccu.edu.tw`;

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LOOP NCCU//Campus Mutual Aid//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${safeUid}`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

export function downloadOrderIcsFile(
  order: OrderItem,
  lang: Language,
  isFreeOrder: boolean,
  paymentLabel: string
): void {
  const icsContent = buildOrderIcsContent(order, lang, isFreeOrder, paymentLabel);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const safeSlug = order.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'task';

  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.setAttribute('download', `loop-nccu-${safeSlug}.ics`);
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, 5000);
}
