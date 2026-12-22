import test from "node:test";
import assert from "node:assert/strict";
import { analyzeEmail } from "./analyzer.ts";
import { readableEmail } from "./readableEmail.ts";

const b64 = (s) => Buffer.from(s).toString("base64").replace(/.{76}/g, "$&\n");

// Shaped like Gmail's "Show original": noisy headers, two copies of the text, an attachment
const fullEmail = ({ from, html, auth = "pass", eol = "\r\n" }) =>
  [
    "Delivered-To: someone@example.com",
    "Received: by 2002:a05:6402:1 with SMTP id x1;",
    "        Tue, 22 Dec 2026 01:00:00 -0800 (PST)",
    "Authentication-Results: mx.google.com;",
    `       spf=${auth} smtp.mailfrom=x; dkim=${auth}; dmarc=${auth}`,
    `From: =?UTF-8?B?${b64("Alerts ✓")}?=`,
    ` <${from}>`,
    "Subject: =?UTF-8?Q?Your_order_=E2=82=B9499?=",
    "MIME-Version: 1.0",
    'Content-Type: multipart/mixed; boundary="outer"',
    "",
    "--outer",
    'Content-Type: multipart/alternative; boundary="inner"',
    "",
    "--inner",
    'Content-Type: text/plain; charset="UTF-8"',
    "",
    "Plain copy",
    "--inner",
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    b64(html),
    "--inner--",
    "--outer",
    "Content-Type: application/pdf",
    "Content-Transfer-Encoding: base64",
    'Content-Disposition: attachment; filename="bill.pdf"',
    "",
    b64("x".repeat(600_000)),
    "--outer--",
  ].join("\n").replace(/\n/g, eol);

test("a genuine shop email with attachment is small, readable and scores 0", () => {
  const link = (n) => `<a href="https://a.b.c.mail.amazon.in/x?id=${n}&amp;e=me@example.com">Item</a>`;
  const raw = fullEmail({
    from: "order-update@amazon.in",
    html: `<style>.password{}</style><img src="https://m.media-amazon.com/a.png">
      <p>Your order has shipped &#8377;499.</p>${Array.from({ length: 50 }, (_, i) => link(i)).join("")}
      <p>We will never ask you to share your password.</p>`,
  });
  const text = readableEmail(raw);
  assert.ok(raw.length > 700_000 && text.length < 10_000);
  assert.match(text, /^From: Alerts ✓ <order-update@amazon\.in>$/m);
  assert.match(text, /^Subject: Your order ₹499$/m);
  assert.match(text, /Your order has shipped ₹499\./);
  assert.ok(!text.includes("Plain copy") && !text.includes("Delivered-To"));
  const result = analyzeEmail(text);
  assert.deepEqual(result.findings, []);
  assert.equal(result.hasHeaders, true);
});

test("a phishing email hidden in base64 is caught", () => {
  const text = readableEmail(fullEmail({
    from: "alerts@sbi-kyc-update.in",
    auth: "fail",
    html: `<p>Enter your pass<b>word</b> <a href='https://sbi-kyc-update.in/login'>here</a></p>`,
  }));
  const labels = analyzeEmail(text).findings.map((f) => f.label);
  for (const label of [
    "Link imitates sbi but is not official",
    "Sender impersonates sbi",
    "Urgency / pressure language",
    "SPF authentication failed",
  ]) assert.ok(labels.includes(label), label);
});

test("quoted-printable text is decoded", () => {
  const text = readableEmail(
    "From: a@example.com\nContent-Type: text/plain\nContent-Transfer-Encoding: quoted-printable\n\nEnter your pass=\nword =E2=9C=93"
  );
  assert.match(text, /Enter your password ✓/);
});

test("text copied from the normal Gmail page is not changed", () => {
  for (const s of ["Offer\nShop <hi@example.com>\nto me\n\nHello", "Note: hi\n\nHello", "From: a@example.com"])
    assert.equal(readableEmail(s), s);
});

test("running it twice, or on a cut-off email, is fine", () => {
  const raw = fullEmail({ from: "a@example.com", html: "<p>Hello there</p>".repeat(20) });
  const once = readableEmail(raw);
  assert.equal(readableEmail(once), once);
  for (let n = 500; n < 1200; n++) readableEmail(raw.slice(0, n));
});

test("the '@' trick is flagged only before the site name", () => {
  const flagged = (url) => analyzeEmail(url).findings.some((f) => f.label === "'@' trick in URL");
  assert.equal(flagged("https://paypal.com@evil.example/login"), true);
  assert.equal(flagged("https://example.com/unsubscribe?e=me@example.com"), false);
});
