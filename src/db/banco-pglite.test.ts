import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { criarBancoPglite } from "./banco-pglite";

const pasta = mkdtempSync(join(tmpdir(), "eu-escalo-pglite-"));
afterAll(() => rmSync(pasta, { recursive: true, force: true }));

describe("criarBancoPglite com pasta", () => {
  it("aplica as migrações na primeira vez e não reaplica ao reabrir; os dados ficam salvos", async () => {
    const primeiro = await criarBancoPglite(pasta);
    await primeiro.pg.exec("insert into liga (id_tm, nome) values ('GB1', 'Premier League')");
    await primeiro.pg.close();

    const reaberto = await criarBancoPglite(pasta); // falharia se reaplicasse a 0001
    const ligas = await reaberto.consultar<{ id_tm: string }>({ text: "select id_tm from liga", params: [] });
    const versoes = await reaberto.consultar<{ versao: string }>({ text: "select versao from migracao", params: [] });
    expect(ligas).toEqual([{ id_tm: "GB1" }]);
    expect(versoes.map((v) => v.versao)).toEqual(["0001"]);
    await reaberto.pg.close();
  });
});
