import test from "node:test";
import assert from "node:assert/strict";
import { EMPTY_PROFILE } from "./myLife.ts";
import { whatSenderKnows } from "./senderKnows.ts";

const me = { ...EMPTY_PROFILE, brands: ["sbi", "amazon"], name: "Niru Kumari R", last4: { sbi: "4321" } };
const check = (body, from = "SBI Alerts <a@sbi.co.in>", profile = me) =>
  whatSenderKnows(`From: ${from}\nSubject: Hello\n\n${body}`, profile);
const statuses = (...args) => check(...args)?.facts.map((f) => f.status);
const number = (body) => statuses(body)[1];

test("a mass email shows nothing about you", () => {
  const r = check("Dear Customer, your account will be blocked today.");
  assert.equal(r.brand, "SBI");
  assert.deepEqual(r.facts.map((f) => f.status), ["missing", "missing"]);
  assert.match(r.facts[0].emailShows, /Dear Customer/);
});

test("finds your name and number", () => {
  assert.deepEqual(statuses("Dear NIRU K, your statement for account XX4321 is ready."), ["shown", "shown"]);
  assert.equal(statuses("வணக்கம் நிரு, hello", undefined, { ...me, name: "நிரு" })[0], "shown");
});

test("your email address, a link or the sender's name is not your name", () => {
  assert.equal(statuses("Dear niru@gmail.com, see https://evil.com/niru")[0], "missing");
  assert.equal(statuses("Dear Customer", "Niru from SBI <a@evil.com>")[0], "missing");
  assert.equal(statuses("Dear Nirupama")[0], "missing");
});

test("reads account numbers the way banks write them", () => {
  for (const s of ["A/cXX4321", "A/c XX4321 is", "XXXX XXXX 4321", "****4321.", "card ending 4321", "ending in 4321",
    "account no. 00012344321", "Account Number: 4321", "a/c x4321, thanks"]) assert.equal(number(s), "shown", s);
});

test("amounts and other numbers are not account numbers", () => {
  for (const s of ["Rs 4321 debited", "Ref 9984321", "call 9876544321", "Netflix 4321", "account credited with Rs.4321",
    "card 4321.50"]) assert.equal(number(s), "missing", s);
});

test("a different account number is a question, not a yes", () => {
  const r = check("Dear Niru, your account XX9999 is blocked");
  assert.equal(r.facts[1].status, "other");
  assert.match(r.facts[1].emailShows, /9999/);
});

test("only checks companies you use, and only what you saved", () => {
  assert.equal(check("Dear Customer", "HDFC Bank <a@hdfcbank.com>"), null);
  assert.equal(check("Hi Niru, notes for class", "Priya <priya@gmail.com>"), null);
  assert.equal(check("Dear Customer", undefined, { ...EMPTY_PROFILE, brands: ["sbi"] }), null);
  // Amazon has no bank account number
  assert.deepEqual(statuses("Hello Customer", "Amazon <a@amazon.in>"), ["missing"]);
});
