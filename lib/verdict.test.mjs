import test from "node:test";
import assert from "node:assert/strict";
import { analyzeEmail } from "./analyzer.ts";
import { readableEmail } from "./readableEmail.ts";
import { honestReport } from "./verdict.ts";

const verified = (email) => analyzeEmail(email).senderVerified;
const report = (verdict) => ({ verdict, summary: "Legitimate notification.", reasons: ["r"], advice: ["a"], nextMove: "x" });

const FROM = "From: HackerRank <hi@hackerrank.com>\n";
const BODY = "\n\nHi Bhavesh, your contest spot is saved.";

test("text only: sender is not verified", () => {
  assert.equal(verified("Hi Bhavesh, your contest spot is saved.\nThanks,\nHackerRank Team"), false);
});

test("a From line alone proves nothing, anyone can type it", () => {
  assert.equal(verified(FROM + "Subject: Contest" + BODY), false);
});

test("DMARC pass verifies the sender, also on a folded line and after clean-up", () => {
  const email = `Received: by 10.0.0.1\nAuthentication-Results: mx.google.com;\n       dkim=pass header.i=@hackerrank.com;\n       dmarc=pass (p=REJECT) header.from=hackerrank.com\n${FROM}Subject: Contest${BODY}`;
  assert.equal(verified(email), true);
  assert.equal(verified(email.replace(/\n/g, "\r\n")), true);
  assert.equal(verified(readableEmail(email)), true);
});

test("DKIM pass counts only for the sender's own domain", () => {
  const email = (d) => `Authentication-Results: mx.google.com; dkim=pass header.i=@${d}; spf=pass\n${FROM}Subject: Contest${BODY}`;
  assert.equal(verified(email("hackerrank.com")), true);
  assert.equal(verified(email("mail.hackerrank.com")), true);
  assert.equal(verified(email("evil.com")), false);
  assert.equal(verified(email("evilhackerrank.com")), false);
});

test("failed DMARC is not verified, even if DKIM passed", () => {
  assert.equal(
    verified(`Authentication-Results: mx.google.com; dkim=pass header.i=@hackerrank.com; dmarc=fail\n${FROM}Subject: Hi${BODY}`),
    false
  );
});

test("results typed by the scammer are ignored", () => {
  // In the message body
  assert.equal(verified(`${FROM}Subject: Hi${BODY}\n\nAuthentication-Results: mx.google.com; dmarc=pass`), false);
  // Below the real result from the mail provider
  assert.equal(
    verified(`Authentication-Results: mx.google.com; dmarc=fail\nAuthentication-Results: fake; dmarc=pass\n${FROM}Subject: Hi${BODY}`),
    false
  );
});

test("never says Safe or legitimate when the sender is not verified", () => {
  for (const verdict of ["Safe", "safe", "Unverified", "Legitimate", undefined]) {
    const r = honestReport(report(verdict), false);
    assert.equal(r.verdict, "Unverified");
    assert.doesNotMatch(r.summary, /legitimate/i);
    assert.equal(r.nextMove, "");
  }
});

test("other verdicts stay as they are", () => {
  assert.deepEqual(honestReport(report("Safe"), true), report("Safe"));
  assert.deepEqual(honestReport(report("Phishing"), false), report("Phishing"));
  assert.deepEqual(honestReport(report("Suspicious"), false), report("Suspicious"));
});
