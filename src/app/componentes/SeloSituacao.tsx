import type { Situacao } from "@/domain/elenco";

/** Regra 4: selo "Completo" ou "Incompleto", com o que falta. */
export function SeloSituacao({ situacao, detalhes = false }: { situacao: Situacao; detalhes?: boolean }) {
  if (situacao.completo) {
    return (
      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
        Completo
      </span>
    );
  }
  return (
    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
      Incompleto{detalhes && `: ${situacao.pendencias.join(", ")}`}
    </span>
  );
}
