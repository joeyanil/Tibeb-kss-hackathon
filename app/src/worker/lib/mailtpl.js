// The emails Tibeb sends. One design for all of them, with wording written for each case:
//   codes: 'join' (student sign-up), 'teacher' (teacher sign-up)  — a password reset is a link, never a code
//   links: 'verify' (confirm an email address), 'reset' (choose a new password)
// Every email comes as { subject, text, html }. The plain text is always sent too, for mail apps that block designs.
// Layout is tables with inline styles on purpose: that is what every mail app (Gmail, Outlook, phone apps) draws the same way.

const C = { navy: '#0A1D6B', blue: '#1A47C9', blue100: '#DCE6FB', blue50: '#EEF2FC', gold: '#F5B316', ink: '#0B1233', ink2: '#444B6C', ink3: '#575E7D', bg: '#EEECE5', line: '#E2DFD4' };
const FONT = "-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
const MONO = "'SFMono-Regular',Menlo,Consolas,'Courier New',monospace";
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const names = env => ({ school: env.SCHOOL_NAME || 'Kilinto Secondary School', brand: 'Tibeb ' + (env.SCHOOL_SHORT || 'KSS') });
const hello = n => (n && String(n).trim() ? 'Hi ' + String(n).trim() + ',' : '');

// ---- the words for each email
const CODE_COPY = {
  join: {
    subject: () => 'Your Tibeb verification code',
    chip: 'Student sign-up', title: 'Confirm your email',
    intro: () => 'Welcome to Tibeb. Use this verification code to finish signing up:',
    after: () => ['Didn’t try to sign up? Ignore this email.']
  },
  teacher: {
    subject: () => 'Your Tibeb teacher verification code',
    chip: 'Teacher sign-up', title: 'Confirm your teacher account',
    intro: n => 'You are invited to teach at ' + n.school + ' on Tibeb. Use this verification code to finish signing up:',
    after: () => ['Weren’t expecting this? Ignore this email.']
  }
};
const LINK_COPY = {
  verify: {
    subject: () => 'Confirm your email for Tibeb',
    chip: 'Email confirmation', title: 'Confirm your email',
    intro: () => '',
    button: 'Confirm my email', valid: 'This link works for 24 hours.',
    after: () => ['Didn’t create a Tibeb account? Ignore this email.']
  },
  reset: {
    subject: () => 'Reset your Tibeb password',
    chip: 'Password reset', title: 'Choose a new password',
    intro: () => '',
    button: 'Choose a new password', valid: 'This link works once, for 24 hours.',
    after: () => ['Didn’t ask for this? Ignore this email.']
  }
};

// ---- the shared design
function page({ env, origin, logo, preheader, chip, title, greeting, intro, mid, after }) {
  const n = names(env); logo = logo || origin + '/img/email-logo.png';
  const p = (txt, style) => '<p style="margin:0 0 14px;font-family:' + FONT + ';font-size:16px;line-height:25px;color:' + C.ink2 + ';' + (style || '') + '">' + txt + '</p>';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>' + esc(title) + '</title></head>' +
    '<body style="margin:0;padding:0;background:' + C.bg + ';" bgcolor="' + C.bg + '">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all;">' + esc(preheader) + '&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="' + C.bg + '"><tr><td align="center" style="padding:24px 12px;">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">' +
    // header: logo and name on navy, with a thin gold line under it
    '<tr><td bgcolor="' + C.navy + '" style="background:' + C.navy + ';border-radius:20px 20px 0 0;padding:22px 28px;">' +
    '<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>' +
    '<td width="56" style="width:56px;"><img src="' + esc(logo) + '" width="56" height="56" alt="" style="display:block;width:56px;height:56px;border:0;border-radius:28px;background:#FFFFFF;"></td>' +
    '<td style="padding-left:14px;font-family:' + FONT + ';"><div style="font-size:22px;line-height:26px;font-weight:800;color:#FFFFFF;">Tibeb <span style="color:' + C.gold + ';">' + esc(env.SCHOOL_SHORT || 'KSS') + '</span></div>' +
    '<div style="font-size:13px;line-height:18px;color:' + C.blue100 + ';">' + esc(n.school) + '</div></td></tr></table></td></tr>' +
    '<tr><td height="4" bgcolor="' + C.gold + '" style="height:4px;background:' + C.gold + ';font-size:0;line-height:0;">&nbsp;</td></tr>' +
    // body
    '<tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;padding:30px 28px 6px;">' +
    '<span style="display:inline-block;background:' + C.blue50 + ';color:' + C.blue + ';font-family:' + FONT + ';font-size:12px;line-height:16px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:5px 11px;border-radius:999px;">' + esc(chip) + '</span>' +
    '<h1 style="margin:16px 0 12px;font-family:' + FONT + ';font-size:26px;line-height:32px;font-weight:800;color:' + C.navy + ';">' + esc(title) + '</h1>' +
    (greeting ? p(esc(greeting), 'color:' + C.ink + ';font-weight:600;margin-bottom:6px;') : '') + (intro ? p(esc(intro), 'margin-bottom:6px;') : '') + '</td></tr>' +
    '<tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;padding:18px 28px 8px;">' + mid + '</td></tr>' +
    '<tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;padding:14px 28px 30px;border-radius:0 0 20px 20px;">' +
    after.map(t => p(esc(t), 'font-size:14px;line-height:22px;color:' + C.ink3 + ';margin-bottom:10px;')).join('') + '</td></tr>' +
    // footer
    '<tr><td align="center" style="padding:22px 16px 6px;font-family:' + FONT + ';font-size:12px;line-height:19px;color:' + C.ink3 + ';">' +
    '<b style="color:' + C.ink2 + ';">' + esc(n.school) + '</b> · Addis Ababa, Ethiopia</td></tr>' +
    '</table></td></tr></table></body></html>';
}

const codeBox = (code) =>
  '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="' + C.blue50 + '" style="background:' + C.blue50 + ';border:1px solid ' + C.blue100 + ';border-radius:16px;padding:20px 10px;">' +
  '<div style="font-family:' + MONO + ';font-size:38px;line-height:50px;font-weight:800;letter-spacing:9px;padding-left:9px;color:' + C.navy + ';">' + esc(code) + '</div>' +
  '<div style="font-family:' + FONT + ';font-size:13px;line-height:18px;color:' + C.ink2 + ';">Works for one day</div></td></tr></table>';

const button = (url, label, valid) =>
  '<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:4px auto 0;"><tr><td align="center" bgcolor="' + C.gold + '" style="background:' + C.gold + ';border-radius:14px;">' +
  '<a href="' + esc(url) + '" style="display:inline-block;padding:15px 30px;font-family:' + FONT + ';font-size:16px;line-height:20px;font-weight:700;color:' + C.navy + ';text-decoration:none;border-radius:14px;">' + esc(label) + '</a></td></tr></table>' +
  '<p style="margin:14px 0 4px;text-align:center;font-family:' + FONT + ';font-size:13px;line-height:20px;color:' + C.ink2 + ';">' + esc(valid) + '</p>' +
  '<p style="margin:0;text-align:center;font-family:' + FONT + ';font-size:12px;line-height:19px;color:' + C.ink3 + ';">Button not working? Copy this link:<br><a href="' + esc(url) + '" style="color:' + C.blue + ';word-break:break-all;">' + esc(url) + '</a></p>';

const textFoot = env => ['', '—', names(env).school + ', Addis Ababa, Ethiopia'];

// ---- the emails
export function codeEmail(env, origin, { kind, code, name, role, logo }) {
  const k = CODE_COPY[kind], n = names(env), intro = k.intro(n, role);
  const never = 'Never share this code with anyone. Tibeb staff will never ask you for it.';
  const after = [never].concat(k.after());
  return {
    subject: k.subject(code),
    html: page({ env, origin, logo, preheader: 'Use this code to finish signing up.', chip: k.chip, title: k.title, greeting: hello(name), intro, mid: codeBox(code), after }),
    text: [hello(name), intro, '', code, '', 'Works for one day.', ''].filter((l, i, a) => l || (i && a[i - 1])).concat(after, textFoot(env)).join('\n')
  };
}
export function linkEmail(env, origin, { kind, url, name, role, logo }) {
  const k = LINK_COPY[kind], n = names(env), intro = k.intro(n, role), after = k.after();
  return {
    subject: k.subject(),
    html: page({ env, origin, logo, preheader: k.title + '. ' + k.valid, chip: k.chip, title: k.title, greeting: hello(name), intro, mid: button(url, k.button, k.valid), after }),
    text: [n.brand + ' · ' + n.school, '', k.title, '', hello(name), intro, '', k.button + ':', url, '', k.valid, ''].filter((l, i, a) => l || (i && a[i - 1])).concat(after, textFoot(env)).join('\n')
  };
}
