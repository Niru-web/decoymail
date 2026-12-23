import test from "node:test";
import assert from "node:assert/strict";
import { analyzeEmail } from "./analyzer.ts";
import { checkJobScam, senderAddress } from "./jobScam.ts";
import { honestReport } from "./verdict.ts";

const TATA_TEXT = `Dear Candidate,

Congratulations! You have been shortlisted for a job at TATA with a high salary package.
Click here to schedule your interview and confirm your profile details at the earliest. Don't miss out!

HR Team`;
// Copied from the normal Gmail page
const TATA_SPAM = `You are shortlisted\nInbox\nFound Jobs <info@foundjobs.in>\n10:02 AM\nto me\n\n${TATA_TEXT}`;

const labels = (email) => checkJobScam(email).findings.map((f) => f.label);

test("TATA job from another address: always warned, higher score, Suspicious", () => {
  const r = analyzeEmail(TATA_SPAM);
  assert.deepEqual(r.fakeEmployer, { company: "TATA", sender: "info@foundjobs.in" });
  assert.ok(r.score >= 45, `score ${r.score}`);
  for (const verdict of ["Safe", "Unverified", "Suspicious", undefined])
    for (const verified of [true, false])
      assert.equal(honestReport({ verdict, summary: "", reasons: [], advice: [] }, verified, r.fakeEmployer).verdict, "Suspicious");
});

test("an AI that already says Phishing is not made softer", () => {
  const ai = { verdict: "Phishing", summary: "s", reasons: [], advice: [] };
  assert.equal(honestReport(ai, false, { company: "TATA", sender: "a@b.in" }), ai);
});

test("no sender address in the paste: warn, but do not claim it is fake", () => {
  const r = checkJobScam(TATA_TEXT);
  assert.equal(r.impersonated, null);
  assert.match(r.findings[0].label, /address is missing/);
});

const FAKE = {
  "free mail": "From: TCS HR <tcs.hr.jobs@gmail.com>\n\nYour resume is selected for TCS. Your interview is on Monday.",
  "look-alike domain": "From: HR <hr@infosys-careers.in>\n\nYou have been selected for the interview at Infosys.",
  "ends with the real name": "From: HR <hr@notwipro.com>\n\nWipro is hiring freshers. Apply now.",
  "line break before the name": "From: HR <hr@abc.in>\n\nYou are shortlisted for a job at\nTech Mahindra.",
  "bank-style name in the subject": "From: HR <hr@abc.in>\nSubject: L&T recruitment 2026\n\nYour application is shortlisted.",
};
for (const [name, email] of Object.entries(FAKE))
  test(`flagged: ${name}`, () => assert.ok(checkJobScam(email).impersonated));

test("asking for money for a job is flagged", () => {
  const ask = "From: HR <hr@abc.in>\n\nWork from home job. Pay the registration fee of Rs 500 to get your offer letter.";
  assert.ok(labels(ask).includes("Asks you to pay for a job"));
});

const REAL = {
  "Naukri": "From: Naukri <info@naukri.com>\n\nTCS is hiring! Salary 8 LPA. Your profile is shortlisted. Apply now.",
  "Indeed": "From: Indeed <alert@indeedemail.com>\n\nNew jobs: Software Engineer at Infosys, salary ₹6,00,000. Apply now.",
  "LinkedIn": "From: LinkedIn <jobs-noreply@linkedin.com>\n\nGoogle is hiring a Software Engineer. Apply now.",
  "TCS itself": "From: TCS <careers@tcs.com>\n\nYou have been selected for the interview at TCS. We never ask for a registration fee.",
  "TATA company": "From: HR <hr@careers.tatamotors.com>\n\nYou are shortlisted for a job at Tata Motors. Reply at the earliest.",
  "hiring tool": "From: Accenture <accenture@myworkday.com>\n\nYour application for the job at Accenture is shortlisted.",
  "college": "From: Placement Cell <placement@xyz.ac.in>\n\nYou are shortlisted for the TCS interview. Report at the earliest.",
  "small company": "From: Asha <asha@smallstartup.in>\n\nYou are shortlisted for the interview. The salary is 4 LPA. We will meet on Google Meet.",
  "fee disclaimer": "From: Asha <asha@smallstartup.in>\n\nThis job is free to apply. We do not charge any registration fee.",
  "friend": "From: Priya <priya@gmail.com>\n\nI got a job at TCS! The interview was easy. See you tomorrow.",
  "clients": "From: Asha <asha@smallstartup.in>\n\nWe are hiring, apply today. Our clients include TCS and Infosys.",
  "past experience": "From: Asha <asha@smallstartup.in>\n\nWe are hiring. Apply if you have experience at Infosys.",
  "bank offer": "From: Offers <offers@somebank.in>\n\n10% off on selected items at Amazon. Apply now with your salary account.",
  "bank fee": "From: Loans <loans@somebank.in>\n\nYour loan has a processing fee of Rs 999.",
  "not selected": "From: Asha <asha@smallstartup.in>\n\nYou have not been selected after the interview. The salary was 4 LPA. Do not miss our next drive.",
};
for (const [name, email] of Object.entries(REAL))
  test(`not flagged: ${name}`, () => assert.deepEqual(labels(email), []));

test("finds the sender in both kinds of paste", () => {
  assert.equal(senderAddress(TATA_SPAM), "info@foundjobs.in");
  assert.equal(senderAddress("to Niru <niru@example.com>\nHello"), null);
  assert.equal(senderAddress("From: A <a@b.in>\nTo: c@d.in\n\nHi"), "a@b.in");
});
