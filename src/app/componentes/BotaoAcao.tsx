"use client";

import { useActionState } from "react";
import type { EstadoAcao } from "../acoes";

type Props = {
  acao: (anterior: EstadoAcao, formulario: FormData) => Promise<EstadoAcao>;
  campos: Record<string, string | number>;
  rotulo: string;
  variante?: "principal" | "secundario" | "perigo";
  confirmacao?: string; // pergunta antes de enviar (ex.: excluir)
};

const ESTILOS = {
  principal: "bg-emerald-700 text-white hover:bg-emerald-800",
  secundario: "border border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800",
  perigo: "border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950",
};

/** Um botão que chama uma Server Action, mostra "…" enquanto espera e o erro, se houver. */
export function BotaoAcao({ acao, campos, rotulo, variante = "secundario", confirmacao }: Props) {
  const [estado, despachar, pendente] = useActionState(acao, { erro: null });
  return (
    <form
      action={despachar}
      onSubmit={(evento) => {
        if (confirmacao && !window.confirm(confirmacao)) evento.preventDefault();
      }}
      className="flex flex-col items-end gap-1"
    >
      {Object.entries(campos).map(([nome, valor]) => (
        <input key={nome} type="hidden" name={nome} value={valor} />
      ))}
      <button
        type="submit"
        disabled={pendente}
        className={`whitespace-nowrap rounded-md px-2.5 py-1 text-sm font-medium disabled:opacity-60 ${ESTILOS[variante]}`}
      >
        {pendente ? "…" : rotulo}
      </button>
      {estado.erro && (
        <p role="alert" className="max-w-xs text-right text-sm text-red-600 dark:text-red-400">
          {estado.erro}
        </p>
      )}
    </form>
  );
}
