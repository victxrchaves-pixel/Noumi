// Leads de la landing de anuncios: cada persona que deja sus datos se guarda como una fila
// en una hoja de Google Sheets de noumiconsultant@gmail.com, aunque después no reserve llamada.
// Variables de entorno: las tres de Google de siempre y GOOGLE_SHEETS_ID (el id de la hoja, en su URL).
import { BookingError, GOALS, accessToken } from "./booking.js";

export const SHEET_RANGE = "Leads!A:R";

export const HEADERS = [
  "Fecha", "Nombre", "Empresa o marca", "Email", "Teléfono", "Qué necesita", "Inversión mensual",
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid",
  "Página", "Procedencia", "Consentimiento", "Id",
];

const madrid = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
});

export function leadRow(lead, now = new Date()) {
  const u = lead.utm || {};
  return [
    madrid.format(now), lead.name, lead.company, lead.email, lead.phone, GOALS[lead.goal] || lead.goal, lead.budget,
    u.utm_source || "", u.utm_medium || "", u.utm_campaign || "", u.utm_content || "", u.utm_term || "", u.gclid || "", u.fbclid || "",
    lead.page || "", lead.referrer || "", "Sí", lead.id,
  ];
}

export async function saveLead(lead) {
  const sheet = process.env.GOOGLE_SHEETS_ID;
  if (!sheet) throw new BookingError("not_configured");
  // RAW: lo que escribe la persona se guarda como texto, nunca como fórmula
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheet)}/values/${encodeURIComponent(SHEET_RANGE)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ values: [leadRow(lead)] }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new BookingError("upstream_error");
  return { ok: true, id: lead.id };
}
