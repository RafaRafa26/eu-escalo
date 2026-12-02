import type { LinhaLiga, LinhaTime } from "@/db/linhas";
import type { PerfilTimeTM } from "./tipos";

/** Converte o perfil do clube nas linhas de `liga` (se houver) e `time`. */
export function converterPerfil(perfil: PerfilTimeTM): { liga: LinhaLiga | null; time: LinhaTime } {
  const liga = perfil.league?.id
    ? {
        id_tm: perfil.league.id,
        nome: perfil.league.name ?? perfil.league.id,
        pais: perfil.league.countryName,
        temporada_atual: null, // o perfil não informa; a importação de liga preenche
      }
    : null;
  return {
    liga,
    time: {
      id_tm: perfil.id,
      liga_id: liga?.id_tm ?? null,
      nome: perfil.name ?? `Time ${perfil.id}`,
      escudo_url: perfil.image,
    },
  };
}
