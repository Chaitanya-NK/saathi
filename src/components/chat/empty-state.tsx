import { Code2, FileText, Globe, Mic } from "lucide-react";

const SUGGESTIONS = [
  {
    icon: <FileText className="size-3.5" aria-hidden />,
    label: "From your Spaces",
    tone: "text-accent-strong",
    text: "Make 10 practice questions from my notes",
  },
  {
    icon: <Globe className="size-3.5" aria-hidden />,
    label: "From the web",
    tone: "text-info",
    text: "What changed in India's new criminal laws?",
  },
  {
    icon: <Code2 className="size-3.5" aria-hidden />,
    label: "Coding help",
    tone: "text-ink-soft",
    text: "Why does my Next.js route time out on Vercel?",
  },
  {
    icon: <Mic className="size-3.5" aria-hidden />,
    label: "In Hindi",
    tone: "text-success",
    text: "टमाटर के पत्तों पर पीले धब्बे क्यों आते हैं?",
  },
];

export function EmptyState({ firstName, onPick }: { firstName: string; onPick: (text: string) => void }) {
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-7 px-4 pt-[12vh] pb-8 sm:px-7">
      <div className="flex flex-col gap-2.5 text-center">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-[38px]">
          Namaste, {firstName}. What shall we work on?
        </h1>
        <p className="text-muted text-base">
          Ask anything. Saathi searches your Spaces or the web when it helps, and shows its sources.
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {SUGGESTIONS.map((s) => (
          <li key={s.text}>
            <button
              type="button"
              onClick={() => onPick(s.text)}
              className="border-line bg-surface hover:border-line-strong hover:bg-sand flex h-full w-full flex-col gap-2 rounded-2xl border p-4 text-left"
            >
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${s.tone}`}>
                {s.icon}
                {s.label}
              </span>
              <span className="text-[15px] leading-snug">{s.text}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
