// POST /api/lead → guarda los datos de la landing de anuncios en Google Sheets.
import { BookingError, GOALS } from "../_lib/booking.js";
import { CONTACTS, TIMES, saveLead } from "../_lib/leads.js";
import { normalizePhone } from "../_lib/phone.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid"];
const text = (value, max) => String(value ?? "").trim().slice(0, max);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });
  res.setHeader("Cache-Control", "no-store");

  const body = req.body && typeof req.body === "object" ? req.body : null;
  if (!body) return res.status(400).json({ error: "bad_request" });
  if (body.website) return res.status(400).json({ error: "bad_request" }); // campo trampa

  const utmIn = body.utm && typeof body.utm === "object" ? body.utm : {};
  const lead = {
    name: text(body.name, 80),
    company: text(body.company, 120),
    email: text(body.email, 200),
    goal: text(body.goal, 20),
    budget: text(body.budget, 60),
    contact: text(body.contact, 20),
    time: text(body.time, 20),
    page: text(body.page, 200),
    referrer: text(body.referrer, 300),
    utm: Object.fromEntries(UTM_KEYS.map((k) => [k, text(utmIn[k], 200)])),
    id: crypto.randomUUID(),
  };

  if (lead.name.length < 2 || lead.company.length < 2 || !EMAIL_RE.test(lead.email) || !GOALS[lead.goal] || !lead.budget || body.consent !== true ||
      !CONTACTS[lead.contact] || (lead.contact !== "email" && !TIMES[lead.time])) {
    return res.status(400).json({ error: "invalid_fields" });
  }
  if (lead.contact === "email") lead.time = "";
  lead.phone = normalizePhone(body.phone);
  if (!lead.phone) return res.status(400).json({ error: "invalid_phone" });

  try {
    return res.status(200).json(await saveLead(lead));
  } catch (err) {
    const code = err instanceof BookingError ? err.message : "unknown";
    console.error("lead_save_failed", code);
    return res.status(code === "not_configured" ? 503 : 502).json({ error: code });
  }
}
