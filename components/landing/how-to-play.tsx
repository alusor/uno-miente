import { MessagesSquare, Puzzle, Gavel } from "lucide-react";

const STEPS = [
  {
    icon: MessagesSquare,
    title: "Interroga al equipo",
    body: "Habla con tus tres detectives de IA. Cada uno investiga la posada, opina y te pasa pistas.",
  },
  {
    icon: Puzzle,
    title: "Cruza las pistas",
    body: "Compara coartadas y evidencias. Si algo no cuadra, alguien te está desviando.",
  },
  {
    icon: Gavel,
    title: "Acusa al ladrón y al traidor",
    body: "Señala a quien se robó los tokens… y al detective que lo encubre. Acierta ambos para el puntaje máximo.",
  },
];

export function HowToPlay() {
  return (
    <section className="mx-auto w-full max-w-6xl px-5 py-16" aria-labelledby="como-se-juega">
      <h2 id="como-se-juega" className="um-display text-3xl font-black sm:text-4xl">
        Cómo se juega
      </h2>
      <ol className="mt-8 grid gap-4 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            className="relative rounded-sm border border-[var(--noir-line)] bg-[var(--noir-panel)] p-5"
          >
            <span className="um-display absolute right-4 top-2 text-5xl font-black text-[var(--noir-line)]">
              {i + 1}
            </span>
            <s.icon className="h-6 w-6 text-[var(--noir-brass)]" aria-hidden />
            <h3 className="um-display mt-3 text-xl font-bold">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--noir-muted)]">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
