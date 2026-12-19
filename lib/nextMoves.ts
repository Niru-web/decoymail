// "Scammer's next move"
// Most scams follow a fixed script. We spot which script this email belongs to
// and tell the user what the scammer will most likely do next, so they are
// ready before the follow-up call or message comes.

export type Move = { step: string; tip: string };
export type NextMoves = { scam: string; matched: string[]; moves: Move[] };

type Playbook = { scam: string; triggers: RegExp[]; moves: Move[] };

const PLAYBOOKS: Playbook[] = [
  {
    scam: "KYC update scam",
    triggers: [/\bkyc\b/i, /\b(?:expire|expired|pending)\b/i, /\b(?:pan|aadhaa?r)\b/i, /\bblocked\b/i],
    moves: [
      { step: "The link opens a fake bank login page that looks exactly like the real one.", tip: "Never log in from an email link. Type your bank's address yourself or use the official app." },
      { step: "After you log in, it asks for the OTP that just arrived on your phone.", tip: "That OTP is the scammer logging in to your real account. Never type or share it." },
      { step: "If you don't respond, you get a call from a 'bank officer' saying your account will be frozen today.", tip: "Hang up and call the number printed on the back of your card." },
    ],
  },
  {
    scam: "Account suspended / unusual activity scam",
    triggers: [/\bsuspend(?:ed)?\b/i, /unusual activity/i, /\b(?:locked|limited|restricted)\b/i, /verify your account/i],
    moves: [
      { step: "The link takes you to a fake sign-in page to steal your password.", tip: "Open the real site or app yourself and check for alerts there." },
      { step: "Next it asks for card details or a code 'to confirm it's you'.", tip: "No real company needs your full card number or a code to unlock an account." },
      { step: "Within hours, the password is used to change your recovery email so you get locked out.", tip: "If you already typed it, change your password now and turn on 2-step verification." },
    ],
  },
  {
    scam: "Refund / tax refund scam",
    triggers: [/\brefund\b/i, /income tax|\bitr\b/i, /\bcashback\b/i, /\bexcess (?:charge|payment)\b/i],
    moves: [
      { step: "You're asked to 'claim' the refund on a form that wants your card or UPI details.", tip: "Real refunds go back to the original account automatically. You never fill a form to get them." },
      { step: "A UPI request arrives that says 'receive money' but actually takes money.", tip: "Entering your UPI PIN always sends money. You never need a PIN to receive." },
      { step: "If the amount fails, they call saying 'a small mistake, please pay back the extra'.", tip: "Ignore any request to 'return' money you never got." },
    ],
  },
  {
    scam: "Prize / lottery scam",
    triggers: [/you have won|\bwinner\b|\bcongratulations\b/i, /\b(?:prize|lottery|lucky draw|gift card|reward)\b/i, /claim/i],
    moves: [
      { step: "They ask for a small 'processing' or 'tax' fee to release the prize.", tip: "A real prize never asks you to pay first." },
      { step: "After you pay once, a second bigger fee appears (customs, GST, transfer charge).", tip: "Stop at the first fee. The fees never end." },
      { step: "They ask for ID photos (Aadhaar, PAN) 'for verification'.", tip: "These are used to open loans or SIM cards in your name." },
    ],
  },
  {
    scam: "Parcel / delivery scam",
    triggers: [/\b(?:parcel|package|shipment|courier|delivery)\b/i, /\b(?:customs|held|failed|re-?schedule)\b/i, /\b(?:fedex|dhl|india post|bluedart)\b/i],
    moves: [
      { step: "The link asks for a tiny 'redelivery fee' (like ₹25) by card.", tip: "The fee is tiny so you don't think twice. It's really to steal your card details." },
      { step: "In a newer version, a 'customs officer' or 'police' calls about illegal items in your parcel.", tip: "This is the 'digital arrest' scam. Police never arrest anyone over video call. Hang up." },
    ],
  },
  {
    scam: "Job offer / work-from-home scam",
    triggers: [/\b(?:job|hiring|vacancy|work from home|part[- ]time)\b/i, /\b(?:salary|earn|per day|per task)\b/i, /\b(?:telegram|whatsapp)\b/i],
    moves: [
      { step: "You're moved to a Telegram or WhatsApp group and paid a small amount for easy 'tasks' to build trust.", tip: "Getting paid ₹100 first is part of the trap." },
      { step: "Then you're asked to 'invest' or 'pre-pay' to unlock bigger tasks.", tip: "A real job never asks you to pay. Stop here." },
      { step: "Your balance shows big profit on their site but you can't withdraw without paying more 'fees'.", tip: "The balance is fake. Report it at cybercrime.gov.in or call 1930." },
    ],
  },
  {
    scam: "Digital arrest scam",
    triggers: [/\b(?:police|cbi|customs|narcotics|ed\b|enforcement directorate|court)\b/i, /\b(?:arrest|warrant|case|fir)\b/i, /\b(?:video call|skype|stay on (?:the )?call)\b/i],
    moves: [
      { step: "A video call from someone in uniform says you're under 'digital arrest' and must stay on camera.", tip: "There is no such thing as digital arrest in Indian law. Hang up." },
      { step: "They demand you move money to a 'safe RBI account' for verification.", tip: "RBI has no such accounts. Call 1930 right away." },
    ],
  },
  {
    scam: "OTP / credential theft",
    triggers: [/\botp\b|one[- ]time password|verification code/i, /\b(?:password|pin|cvv)\b/i],
    moves: [
      { step: "Someone calls pretending to be from your bank and asks you to read out the OTP you just got.", tip: "No bank employee ever needs your OTP. Anyone who asks is a scammer." },
      { step: "With the OTP, they add their own device to your account or approve a payment.", tip: "If you shared it, call your bank's official number and 1930 immediately." },
    ],
  },
];

const MIN_MATCHES = 2;

export function predictNextMoves(raw: string): NextMoves | null {
  let best: { p: Playbook; matched: string[] } | null = null;
  for (const p of PLAYBOOKS) {
    const matched = p.triggers.flatMap((t) => raw.match(t)?.[0] ?? []);
    if (matched.length >= MIN_MATCHES && (!best || matched.length > best.matched.length))
      best = { p, matched };
  }
  return best ? { scam: best.p.scam, matched: best.matched, moves: best.p.moves } : null;
}
