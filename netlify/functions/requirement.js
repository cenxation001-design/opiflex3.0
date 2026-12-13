// Netlify function: receives the custom requirement form and emails it to the Opiflex team via Brevo.
// Reached on the website at /api/requirement (see netlify.toml).
const reply = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const clean = (v, max = 500) => String(v || '').trim().slice(0, max);

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return reply(405, { ok: false, error: 'Method not allowed.' });

  let d;
  try { d = JSON.parse(event.body || '{}'); }
  catch { return reply(400, { ok: false, error: 'Invalid request.' }); }

  const name = clean(d.name, 120);
  const email = clean(d.email, 200).toLowerCase();
  const phone = clean(d.phone, 30);
  const company = clean(d.company, 160);
  const service = clean(d.service, 120);
  const budget = clean(d.budget, 80);
  const details = clean(d.details, 4000);

  if (!name) return reply(400, { ok: false, error: 'Please enter your name.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { ok: false, error: 'Please enter a valid email address.' });
  if (!/^[+0-9 ()-]{8,20}$/.test(phone)) return reply(400, { ok: false, error: 'Please enter a valid phone number.' });

  const apiKey = process.env.BREVO_API_KEY;
  const sender = process.env.SENDER_EMAIL;
  const to = process.env.LEADS_EMAIL || 'support@opiflex.in';
  if (!apiKey || !sender) return reply(500, { ok: false, error: 'Email service is not configured yet.' });

  const text = ['New custom requirement from the website', '', `Name: ${name}`, `Email: ${email}`, `Phone: ${phone}`,
    `Company: ${company || '-'}`, `Service: ${service || '-'}`, `Budget: ${budget || '-'}`, '', 'Requirements:', details || '-'].join('\n');

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { email: sender, name: 'Opiflex Website' }, to: [{ email: to }], replyTo: { email, name },
      subject: `New requirement from ${name}`, textContent: text })
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    return reply(502, { ok: false, error: 'Could not send your requirements. Please try again.', status: res.status, detail: detail.slice(0, 400) });
  }
  return reply(200, { ok: true });
};
