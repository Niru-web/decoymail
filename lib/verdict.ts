export type AiReport = {
  verdict: string;
  summary: string;
  reasons: string[];
  advice: string[];
  nextMove?: string;
};

// The email's text looks fine, but nobody confirmed who sent it
export const UNVERIFIED = "Unverified";

// The email offers a job in a company's name, but came from someone else's address
export type FakeEmployer = { company: string; sender: string } | null;

// A scammer can copy a real email word for word, so good text alone is never "Safe".
// The AI is told this too, but it can forget, so the final word is here.
export function honestReport(ai: AiReport, senderVerified: boolean, fakeEmployer: FakeEmployer = null): AiReport {
  const verdict = String(ai.verdict ?? "").trim().toLowerCase();
  if (verdict === "phishing" || verdict === "suspicious") return ai;
  // A confirmed sender does not help here: it is confirmed to be someone else
  if (fakeEmployer) {
    const { company, sender } = fakeEmployer;
    return {
      verdict: "Suspicious",
      summary: `This email offers a job in ${company}'s name, but it was not sent from ${company}'s own address.`,
      reasons: [`The sender is ${sender}, which is not an address we know as ${company}'s.`],
      advice: [
        `Look for this job on ${company}'s own careers page before you click anything.`,
        "Do not pay any fee or send ID documents for a job offer.",
      ],
      nextMove: "",
    };
  }
  if (senderVerified) return ai;
  return {
    ...ai,
    verdict: UNVERIFIED,
    summary: "We could not confirm who sent this email, so we can't call it safe.",
    nextMove: "",
  };
}
