import test from "node:test";
import assert from "node:assert/strict";
import { analyzeEmail } from "./analyzer.ts";
import { bankSaysNo } from "./officialWarnings.ts";

const flagsPassword = (email) =>
  analyzeEmail(email).findings.some((f) => f.detail.split(", ").includes("password"));

const SAFE = [
  "We do not need your GitHub account, password, token, or private customer data.",
  "We don't need your password.",
  "We don’t need your password.",
  "Never share your password with anyone.",
  "Our bank will never ask you to share your password.",
  "We will never ask for your OTP, PIN or\npassword.",
];

const REQUESTS = [
  "Enter your password here.",
  "Your password expires today.",
  "Reset your password now.",
  "We do not need your password. Enter your password below.",
  "We do not need your ID, just your password.",
  "We do not need your ID but send your password.",
  "If you do not send your password, we will close your account.",
  "Do not ignore this email. Send your password.",
  "Do not wait, confirm your password.",
  "We do not need your phone number\n\nPassword: ______",
];

for (const email of SAFE)
  test(`safe: ${JSON.stringify(email)}`, () => {
    assert.equal(flagsPassword(email), false);
    assert.equal(bankSaysNo(email), null);
  });

for (const email of REQUESTS)
  test(`flagged: ${JSON.stringify(email)}`, () => assert.equal(flagsPassword(email), true));

test("bank check still catches a real password request", () => {
  assert.ok(bankSaysNo("SBI: please enter your password to continue."));
});

test("knows when headers are missing", () => {
  assert.equal(analyzeEmail("Some Company <hi@example.com>\nto me\n\nHello").hasHeaders, false);
  assert.equal(analyzeEmail("From: Priya <priya@example.com>\nSubject: Hi\n\nHello").hasHeaders, true);
  assert.equal(analyzeEmail("Received: by 10.0.0.1\nFrom: Priya\n <priya@example.com>\n\nHello").hasHeaders, true);
});
