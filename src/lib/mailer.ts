// Envoi d'e-mails transactionnels via l'API Brevo (offre gratuite : 300 e-mails par jour).
// Variables d'environnement (serveur uniquement) :
//   BREVO_API_KEY      clé API Brevo (commence par « xkeysib- », différente de la clé SMTP)
//   MAIL_FROM_EMAIL    adresse d'expédition validée dans Brevo (Expéditeurs et IP)
//   MAIL_FROM_NAME     nom affiché (facultatif, « SafeBox » par défaut)
export const mailConfigured = () => Boolean(process.env.BREVO_API_KEY && process.env.MAIL_FROM_EMAIL);

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function sendMail(to: string, subject: string, html: string, text: string) {
  if (!mailConfigured()) return false;
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: process.env.MAIL_FROM_EMAIL, name: process.env.MAIL_FROM_NAME || "SafeBox" },
        to: [{ email: to }], subject, htmlContent: html, textContent: text,
      }),
    });
    return r.ok;
  } catch { return false; }
}

// Gabarit sobre, compatible avec les clients de messagerie (mise en page en tableau, styles en ligne).
export function layout(title: string, bodyHtml: string, footerHtml: string) {
  return `<!doctype html><html><body style="margin:0;background:#f4f5f4;font-family:Arial,Helvetica,sans-serif;color:#18201c">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border:1px solid #dfe4e1;border-radius:8px" cellspacing="0" cellpadding="0">
<tr><td style="padding:22px 24px 6px;font-size:13px;color:#0f8f66;font-weight:bold;letter-spacing:.04em">SAFEBOX</td></tr>
<tr><td style="padding:0 24px 8px;font-size:20px;font-weight:bold">${esc(title)}</td></tr>
<tr><td style="padding:8px 24px 20px;font-size:15px;line-height:1.55">${bodyHtml}</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #e8ecea;font-size:12px;color:#6b7771">${footerHtml}</td></tr>
</table></td></tr></table></body></html>`;
}
