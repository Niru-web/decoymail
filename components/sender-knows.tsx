import type { Fact, SenderKnows } from "@/lib/senderKnows";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const STATUS: Record<Fact["status"], { icon: string; box: string }> = {
  shown: { icon: "✅", box: "border-green-900 bg-green-950/40" },
  missing: { icon: "❔", box: "border-amber-900 bg-amber-950/40" },
  other: { icon: "⚠️", box: "border-amber-900 bg-amber-950/40" },
};

export function SenderKnowsResult({ knows: { brand, facts } }: { knows: SenderKnows }) {
  const shown = facts.filter((f) => f.status === "shown").length;
  const title =
    shown === facts.length ? "This sender has your details"
    : shown ? "This sender has only some of your details"
    : "This sender may not know you";
  return (
    <Card className="bg-slate-900 border-slate-700 text-slate-100">
      <CardHeader>
        <CardTitle>🕵️ {title}</CardTitle>
        <p className="text-sm text-slate-400">The email says it is from {brand}. The real {brand} knows these things about you.</p>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {facts.map((f) => (
          <div key={f.label}>
            <p className="mb-1 font-medium">{STATUS[f.status].icon} {f.label}</p>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-md border border-slate-700 bg-slate-950 p-2">
                <p className="text-xs text-slate-400">The real {brand} knows</p>
                <p className="break-words">{f.realKnows}</p>
              </div>
              <div className={`rounded-md border p-2 ${STATUS[f.status].box}`}>
                <p className="text-xs text-slate-400">This email</p>
                <p className="break-words">{f.emailShows}</p>
              </div>
            </div>
          </div>
        ))}
        <p className="text-xs text-slate-400">
          {shown === facts.length
            ? "This does not prove it is real. Scammers can get names and numbers from data leaks."
            : "This does not prove it is fake. Real companies sometimes send general emails too."}{" "}
          To be sure, open the official {brand} app or website yourself.
        </p>
      </CardContent>
    </Card>
  );
}
