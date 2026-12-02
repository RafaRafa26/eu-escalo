import { describe, expect, it } from "vitest";
import perfilArsenal from "./__fixtures__/time-11-perfil.json";
import { converterPerfil } from "./perfil";
import type { PerfilTimeTM } from "./tipos";

describe("converterPerfil", () => {
  it("gera a liga e o time a partir do perfil real do Arsenal", () => {
    const { liga, time } = converterPerfil(perfilArsenal as PerfilTimeTM);
    expect(liga).toEqual({ id_tm: "GB1", nome: "Premier League", pais: "England", temporada_atual: null });
    expect(time).toEqual({
      id_tm: "11",
      liga_id: "GB1",
      nome: "Arsenal FC",
      escudo_url: perfilArsenal.image,
    });
  });

  it("perfil sem liga gera time com liga_id null", () => {
    const { liga, time } = converterPerfil({
      id: "5",
      name: "Time Avulso",
      image: null,
      league: null,
      updatedAt: "2026-12-02T00:00:00",
    });
    expect(liga).toBeNull();
    expect(time.liga_id).toBeNull();
  });
});
