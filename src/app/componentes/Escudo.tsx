// Imagens vêm direto do Transfermarkt; <img> simples evita usar a cota de otimização de imagens da Vercel.
/* eslint-disable @next/next/no-img-element */
export function Escudo({ url, nome, tamanho = 32 }: { url: string | null; nome: string; tamanho?: number }) {
  if (!url) {
    return (
      <span
        aria-hidden
        style={{ width: tamanho, height: tamanho }}
        className="inline-flex shrink-0 items-center justify-center rounded bg-zinc-200 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
      >
        {nome.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  return <img src={url} alt="" width={tamanho} height={tamanho} loading="lazy" className="shrink-0 object-contain" />;
}
