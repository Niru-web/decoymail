export type AiReport = {
  verdict: string;
  summary: string;
  reasons: string[];
  advice: string[];
  nextMove?: string;
};

// The email's text looks fine, but nobody confirmed who sent it
export const UNVERIFIED = "Unverified";

// A scammer can copy a real email word for word, so good text alone is never "Safe".
// The AI is told this too, but it can forget, so the final word is here.
export function honestReport(ai: AiReport, senderVerified: boolean): AiReport {
  const verdict = String(ai.verdict ?? "").trim().toLowerCase();
  if (senderVerified || verdict === "phishing" || verdict === "suspicious") return ai;
  return {
    ...ai,
    verdict: UNVERIFIED,
    summary: "We could not confirm who sent this email, so we can't call it safe.",
    nextMove: "",
  };
}
