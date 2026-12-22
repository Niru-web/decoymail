import test from "node:test";
import assert from "node:assert/strict";
import { compareWithReal, EXAMPLE_REAL_EMAIL, learnRealEmail, siteOf } from "./realEmail.ts";

const PASS = "Authentication-Results: mx.google.com; spf=pass; dkim=pass; dmarc=pass";
const email = (from, body, extra = PASS) => `From: ${from}\nSubject: Hello\n${extra}\n\n${body}`;
const sbi = learnRealEmail(EXAMPLE_REAL_EMAIL).real;
const status = (c, label) => c.rows.find((r) => r.label === label)?.status;

test("finds the main site of an address", () => {
  assert.equal(siteOf("alerts.sbi.co.in"), "sbi.co.in");
  assert.equal(siteOf("www.hdfc.bank.in"), "hdfc.bank.in");
  assert.equal(siteOf("mail.amazon.in"), "amazon.in");
  assert.equal(siteOf("185.23.44.10"), "185.23.44.10");
});

test("learns a real email", () => {
  assert.deepEqual(sbi, {
    name: "SBI", site: "sbi.co.in", linkSites: ["onlinesbi.sbi"], greeting: "Dear Niru", asks: [],
  });
  assert.equal(learnRealEmail(email("Zomato <order@mailer.zomato.com>", "Hi Niru, enjoy")).real.name, "Zomato");
});

test("does not save emails that may be fake", () => {
  for (const bad of [
    "Dear Niru, your statement is ready",
    email("SBI <a@sbi.co.in>", "Hi", "X: 1"),
    email("SBI <a@sbi.co.in>", "Hi", PASS.replace("dmarc=pass", "dmarc=fail")),
    // The sender can write a second, fake result below Gmail's own
    email("SBI <a@sbi.co.in>", "Hi", `${PASS.replace("dmarc=pass", "dmarc=fail")}\n${PASS}`),
    email("SBI <a@sbi-kyc.in>", "Hi"),
    email("SBI <someone@gmail.com>", "Hi"),
  ]) assert.ok("error" in learnRealEmail(bad), bad);
});

test("a fake SBI email is different in every way", () => {
  const c = compareWithReal(
    email("SBI Alerts <alerts@onlinesbi-kyc.in>", "Dear Customer, enter the OTP at https://sbi-kyc-update.in/verify", "Reply-To: x@gmail.com"),
    [sbi]
  );
  assert.equal(c.verdict, "different");
  for (const label of ["Sent from", "Replies go to", "Links open", "Calls you", "Asks you for"])
    assert.equal(status(c, label), "different", label);
  assert.equal(status(c, "Sender check"), "unsure");
});

test("a forged sender address is caught", () => {
  const c = compareWithReal(email("SBI <alerts@sbi.co.in>", "Dear Niru, hello", PASS.replace("dmarc=pass", "dmarc=fail")), [sbi]);
  assert.equal(status(c, "Sent from"), "same");
  assert.equal(c.verdict, "different");
});

test("a real address in the display name does not count", () => {
  const c = compareWithReal(email('"alerts@sbi.co.in" <x@evil.com>', "Dear SBI customer"), [sbi]);
  assert.equal(status(c, "Sent from"), "different");
});

test("another real email from the same bank is not called different", () => {
  assert.equal(compareWithReal(EXAMPLE_REAL_EMAIL, [sbi]).verdict, "same");
  // New link, and a different address that SBI really owns
  assert.equal(compareWithReal(email("SBI <a@sbi.co.in>", "Dear Niru, see https://survey.example.com"), [sbi]).verdict, "unsure");
  assert.equal(compareWithReal(email("SBI <a@alerts.sbi.bank.in>", "Dear Niru, hello"), [sbi]).verdict, "unsure");
});

test("Google's shared gmail.com is not treated as Google itself", () => {
  const google = learnRealEmail(email("Google <no-reply@accounts.google.com>", "Hi Niru")).real;
  assert.equal(compareWithReal(email("Google Support <help@gmail.com>", "Hi Niru"), [google]).verdict, "different");
});

test("works without headers, and stays quiet when the company is only mentioned", () => {
  assert.equal(compareWithReal("Your SBI account is blocked. Share your OTP.", [sbi]).verdict, "different");
  assert.equal(compareWithReal(email("Priya <priya@gmail.com>", "I paid the fees with SBI yesterday"), [sbi]), null);
  assert.equal(compareWithReal("hello", [sbi]), null);
});
