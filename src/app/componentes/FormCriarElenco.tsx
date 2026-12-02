"use client";

import { useActionState } from "react";
import { criarElencoDoTime } from "../elencos/acoes";

export function FormCriarElenco({ timeId, nomeSugerido }: { timeId: string; nomeSugerido: string }) {
  const [estado, acao, pendente] = useActionState(criarElencoDoTime, { erro: null });
  return (
    <form action={acao} className="flex flex-col gap-2 rounded-md border border-zinc-200 p-4 dark:border-zinc-800">
      <label htmlFor="nome-elenco" className="text-sm font-medium">
        Criar elenco a partir deste time
      </label>
      <p className="text-sm text-zinc-500">
        Copia o elenco real de hoje, todos como reservas. Mudanças futuras no time real não afetam o seu elenco.
      </p>
      <div className="flex flex-wrap gap-2">
        <input type="hidden" name="timeId" value={timeId} />
        <input
          id="nome-elenco"
          name="nome"
          defaultValue={nomeSugerido}
          maxLength={80}
          className="min-w-48 flex-1 rounded-md border border-zinc-300 bg-transparent px-3 py-1.5 dark:border-zinc-700"
        />
        <button
          type="submit"
          disabled={pendente}
          className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
        >
          {pendente ? "Criando…" : "Criar elenco"}
        </button>
      </div>
      {estado.erro && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {estado.erro}
        </p>
      )}
    </form>
  );
}
