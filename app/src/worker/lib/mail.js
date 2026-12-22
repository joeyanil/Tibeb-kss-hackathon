// Email through Brevo. Turns on by itself when the secret BREVO_API_KEY exists; without it nothing is sent
// (accounts are confirmed automatically, see auth.js). The sender address must be verified inside Brevo.
export const mailOn = env => !!env.BREVO_API_KEY && !!env.MAIL_FROM;

export async function sendMail(env, { to, subject, text, html }) {
  if (!mailOn(env)) return false;
  const m = /^(.*)<([^>]+)>\s*$/.exec(env.MAIL_FROM), email = (m ? m[2] : env.MAIL_FROM).trim(), name = ((m && m[1].trim()) || env.SCHOOL_NAME || 'Tibeb KSS').replace(/"/g, '');
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { name, email }, to: [{ email: to }], subject, textContent: text, ...(html ? { htmlContent: html } : {}) })
  });
  if (!r.ok) throw new Error('mail ' + r.status);
  return true;
}

// The logo in every email. Mail apps load it from a web address, so it must be one they can always reach.
// 1. EMAIL_LOGO_URL (a plain variable) wins if it is set.  2. Otherwise the logo is put once into Brevo's own image
// gallery (Brevo fetches it from the site) and that address is remembered.  3. If that fails, the site's own address is used.
export async function emailLogo(env, origin) {
  const own = origin + '/img/email-logo.png';
  if (env.EMAIL_LOGO_URL) return env.EMAIL_LOGO_URL;
  if (!mailOn(env) || /localhost|127\.0\.0\.1/.test(origin)) return own;
  try {
    const row = await env.DB.prepare("SELECT v FROM settings WHERE k = 'email_logo'").first();
    if (row && row.v) return row.v;
    const r = await fetch('https://api.brevo.com/v3/emailCampaigns/images', {
      method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ imageUrl: own, name: 'tibeb-logo.png' })
    });
    const j = r.ok ? await r.json().catch(() => null) : null;
    if (j && j.url) { await env.DB.prepare("INSERT OR REPLACE INTO settings (k, v) VALUES ('email_logo', ?)").bind(j.url).run(); return j.url; }
  } catch (e) {}
  return own;
}
