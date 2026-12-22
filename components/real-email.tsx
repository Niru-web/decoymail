"use client";
import { useState } from "react";
import { EXAMPLE_REAL_EMAIL, learnRealEmail, type Comparison, type RealEmail, type Row } from "@/lib/realEmail";
import { readableEmail } from "@/lib/readableEmail";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

const sameEntry = (a: RealEmail, b: RealEmail) => a.name === b.name && a.site === b.site;

// The box where people save emails they know are real
export function RealEmailVault({ saved, onChange }: { saved: RealEmail[]; onChange: (next: RealEmail[]) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  function save() {
    const learned = learnRealEmail(readableEmail(text));
    if ("error" in learned) return setMessage({ ok: false, text: learned.error });
    const example = text.trim() === EXAMPLE_REAL_EMAIL;
    const real = example ? { ...learned.real, example } : learned.real;
    // A real email replaces the made-up example of the same company
    onChange([...saved.filter((r) => !sameEntry(r, real) && !(r.example && r.name === real.name)), real]);
    setText("");
    setMessage({ ok: true, text: `Saved. The next email that claims to be from ${real.name} will be compared with it.` });
  }

  return (
    <div className="rounded-md border border-slate-800 p-3 text-sm">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between text-left text-slate-100"
      >
        <span>
          🪞 <span className="font-medium">My real emails</span>{" "}
          <span className="text-slate-400">
            {saved.length ? `(${saved.length} saved)` : "(save one real bank email, then compare fakes with it)"}
          </span>
        </span>
        <span className="text-slate-500">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <p className="text-slate-400">
            Paste an old email you know is real, like a bank statement you expected. It is read only in this browser and
            never uploaded. We save just the sender, link sites, greeting and what it asks for.
          </p>
          {saved.map((r) => (
            <div key={`${r.name} ${r.site}`} className="flex items-center justify-between gap-2 rounded-md bg-slate-950 px-3 py-2">
              <span>
                ✅ {r.name} <span className="text-slate-400">{r.site}{r.example && " (example, not your real email)"}</span>
              </span>
              <button
                type="button"
                aria-label={`Remove ${r.name} ${r.site}`}
                onClick={() => onChange(saved.filter((x) => !sameEntry(x, r)))}
                className="text-slate-400 underline"
              >
                Remove
              </button>
            </div>
          ))}
          <Textarea
            rows={5}
            value={text}
            aria-label="An email you know is real"
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => {
              // Same as the main box: a full email is too big for a text box
              const pasted = e.clipboardData.getData("text");
              const readable = readableEmail(pasted);
              if (readable === pasted) return;
              e.preventDefault();
              setText(readable);
            }}
            placeholder="Paste the real email here (Gmail: ⋮ → Show original → Copy to clipboard)"
            className="bg-slate-950 border-slate-700 font-mono text-sm text-slate-100"
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={save} disabled={!text.trim()}>Save as real</Button>
            <Button size="sm" variant="outline" onClick={() => setText(EXAMPLE_REAL_EMAIL)}>Use an example</Button>
          </div>
          {message && (
            <p role="status" className={message.ok ? "text-green-400" : "text-red-400"}>{message.text}</p>
          )}
        </div>
      )}
    </div>
  );
}

const HEADLINE: Record<Comparison["verdict"], (which: string) => string> = {
  different: (which) => `This is not like ${which}`,
  unsure: (which) => `We can't fully match this with ${which}`,
  same: (which) => `This matches ${which}`,
};

const STATUS: Record<Row["status"], { icon: string; word: string; box: string }> = {
  same: { icon: "✅", word: "Same", box: "border-green-900 bg-green-950/40" },
  different: { icon: "❌", word: "Different", box: "border-red-900 bg-red-950/40" },
  unsure: { icon: "❔", word: "Not sure", box: "border-amber-900 bg-amber-950/40" },
};

export function RealEmailResult({ comparison: { real, rows, verdict } }: { comparison: Comparison }) {
  return (
    <Card className="bg-slate-900 border-slate-700 text-slate-100">
      <CardHeader>
        <CardTitle>🪞 {HEADLINE[verdict](real.example ? `the example ${real.name} email` : `your real ${real.name} email`)}</CardTitle>
        <p className="text-sm text-slate-400">
          {real.example
            ? "Compared with our made-up example. Save your own real email for a true check."
            : "Compared with the email you saved as real."}
        </p>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {rows.map((r) => {
          const s = STATUS[r.status];
          return (
            <div key={r.label}>
              <p className="mb-1 font-medium">
                {s.icon} {r.label} <span className="font-normal text-slate-400">{s.word}</span>
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-md border border-slate-700 bg-slate-950 p-2">
                  <p className="text-xs text-slate-400">{real.example ? "Example email" : "Your real email"}</p>
                  <p className="break-words">{r.real}</p>
                </div>
                <div className={`rounded-md border p-2 ${s.box}`}>
                  <p className="text-xs text-slate-400">This email</p>
                  <p className="break-words">{r.current}</p>
                </div>
              </div>
            </div>
          );
        })}
        <p className="text-xs text-slate-400">
          {verdict === "same"
            ? "A match is a good sign, not a guarantee. For anything about money, open the official app yourself."
            : `Not sure? Don't use the links here. Open the official ${real.name} app or website yourself.`}
        </p>
      </CardContent>
    </Card>
  );
}
