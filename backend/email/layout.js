import { readFileSync } from 'node:fs';

// PNG of the inverse PublicEyeMark used by the sign-in screen. Embed it for offline clients.
const logo = readFileSync(new URL('./publiceye.png', import.meta.url));
const logoId = 'publiceye-mark@publiceye.local';
const table = 'role="presentation" border="0" cellpadding="0" cellspacing="0"';
const font = 'font-family:Arial,Helvetica,sans-serif;';
const wrap = 'overflow-wrap:anywhere;word-break:break-word;';
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = value => String(value).replace(/[&<>"']/g, c => entities[c]);

function header(section) {
  return `<tr><td bgcolor="#12304A" style="background-color:#12304A;padding:21px 6%;border-bottom:4px solid #0F998A">
    <table ${table} width="100%"><tr>
      <td width="38" valign="middle"><img alt="" width="30" height="35" src="cid:${logoId}" style="display:block;border:0"></td>
      <td valign="middle" style="${font}color:#FFFFFF;font-size:25px;letter-spacing:-1px;font-weight:bold">Public<span style="color:#98D8FF">Eye</span></td>
      <td align="right" valign="middle" style="${font}font-size:13px;line-height:18px;color:#D8E8F5;padding-left:10px">${escape(section)}</td>
    </tr></table>
  </td></tr>`;
}

function footer() {
  return `<tr><td bgcolor="#F4F7FA" align="center" style="${font}border-top:1px solid #DEE7EF;padding:19px 6%;font-size:13px;line-height:21px;color:#506477">
    <strong style="color:#12304A">PublicEye</strong> &nbsp;&middot;&nbsp; Civic issue reporting<br>Automated message. Please do not reply.
  </td></tr>`;
}

function badge(label, success) {
  const colors = success ? 'background-color:#E0F5F0;color:#08675F' : 'background-color:#E9F1FF;color:#134E9F';
  return `<span style="${font}${colors};display:inline-block;padding:5px 12px;border-radius:15px;font-weight:bold;font-size:13px;line-height:18px">${escape(label)}</span>`;
}

function button(label, url) {
  return `<table ${table}><tr><td bgcolor="#1659B7" align="center" style="background-color:#1659B7;border-radius:7px;mso-padding-alt:14px 26px">
    <a href="${escape(url)}" style="${font}display:inline-block;padding:14px 26px;font-size:16px;line-height:20px;font-weight:bold;color:#FFFFFF;text-decoration:none">${escape(label)}</a>
  </td></tr></table>`;
}

function information(title, message) {
  return `<table ${table} width="100%"><tr><td bgcolor="#EFF8F7" style="${font}${wrap}border-left:4px solid #0F766E;padding:15px 18px;font-size:15px;line-height:23px;color:#254354">
    <strong style="color:#0B655F">${escape(title)}</strong><br>${escape(message)}
  </td></tr></table>`;
}

// Accept text and a validated link only. Never interpolate caller-supplied HTML.
export function emailLayout({ subject, section, title, name, status, success, body, action, url, fallback, info }) {
  const link = new URL(url);
  if (link.protocol !== 'https:' && !(link.protocol === 'http:' && ['localhost','127.0.0.1'].includes(link.hostname))) {
    throw new Error('Invalid email link.');
  }
  const greeting = name?.trim() ? 'Hello ' + name.trim() + ',' : 'Hello,';
  const text = [title, status, greeting, ...body, action + '\n' + link.href,
    info.title + '\n' + info.message, 'PublicEye · Civic issue reporting\nAutomated message. Please do not reply.'].join('\n\n');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(subject)}</title></head>
<body style="margin:0;padding:0;background-color:#F4F7FA">
<table ${table} width="100%" bgcolor="#F4F7FA"><tr><td align="center" style="padding:24px 10px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table ${table} width="100%" bgcolor="#FFFFFF" style="max-width:600px;table-layout:fixed;border:1px solid #DBE5ED;border-radius:14px;border-spacing:0;overflow:hidden;background-color:#FFFFFF">
  ${header(section)}
  <tr><td align="left" style="${font}${wrap}padding:30px 6%;color:#172B3A;font-size:16px;line-height:25px">
    ${badge(status, success)}
    <h1 style="${font}font-weight:bold;font-size:26px;line-height:33px;letter-spacing:-0.5px;color:#12304A;margin:14px 0 20px">${escape(title)}</h1>
    <p style="margin:0 0 10px">${escape(greeting)}</p>
    ${body.map(line => '<p style="margin:0 0 18px">' + escape(line) + '</p>').join('')}
    ${button(action, link.href)}
    ${fallback ? `<p style="font-size:14px;line-height:21px;margin:18px 0 0;color:#506477">If the button doesn’t work, copy this link into your browser.</p>
    <a href="${escape(link.href)}" style="font-size:14px;line-height:21px;word-break:break-all;color:#1659B7;text-decoration:underline">${escape(link.href)}</a>` : ''}
    <div style="height:24px;font-size:1px;line-height:24px">&nbsp;</div>
    ${information(info.title, info.message)}
  </td></tr>
  ${footer()}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
  return { subject, text, html, attachments: [{ filename: 'publiceye.png', content: logo, cid: logoId,
    contentType: 'image/png', contentDisposition: 'inline' }] };
}
