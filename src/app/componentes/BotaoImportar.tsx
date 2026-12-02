"use client";

import { useActionState } from "react";
import { importarTime, type EstadoAcao } from "../acoes";

const inicial: EstadoAcao = { erro: null };

export function BotaoImportar({ timeId, rotulo = "Abrir time" }: { timeId: string; rotulo?: string }) {
  const [estado, acao, pendente] = useActionState(importarTime, inicial);
  return (
    <form action={acao} className="flex flex-col items-end gap-1">
      <input type="hidden" name="timeId" value={timeId} />
      <button
        type="submit"
        disabled={pendente}
        className="rounded-md bg-emerald-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-60"
      >
        {pendente ? "Importando…" : rotulo}
      </button>
      {estado.erro && <p className="max-w-xs text-right text-sm text-red-600">{estado.erro}</p>}
    </form>
  );
}
