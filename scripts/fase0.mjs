// Fase 0 — captura respostas reais do transfermarkt-api e salva como fixtures.
//
// Uso:  node scripts/fase0.mjs [time_id] [jogador_id]
//       time_id padrão: 11 (Arsenal). jogador_id padrão: o jogador de linha
//       mais valioso do elenco.
//
// Fala com a instância pública (ou TM_API_URL, se definida). A pública aceita
// 2 requisições a cada 3 s por IP, então esperamos 2 s entre chamadas.

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BASE_URL = process.env.TM_API_URL ?? "https://transfermarkt-api.fly.dev";
const INTERVALO_MS = 2000;
const LIGA_ID = "GB1"; // Premier League no Transfermarkt
const timeId = process.argv[2] ?? "11";
const jogadorArg = process.argv[3];

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const pastaFixtures = join(raiz, "src", "transfermarkt", "__fixtures__");

// Tabela de posições do Transfermarkt (rota /attributes da fonte).
// A "categoria" é da própria fonte; à direita, o nosso grupo.
const POSICOES = {
  Goalkeeper: ["Goalkeeper", "GOL"],
  Sweeper: ["Defender", "DEF"],
  "Centre-Back": ["Defender", "DEF"],
  "Left-Back": ["Defender", "DEF"],
  "Right-Back": ["Defender", "DEF"],
  "Defensive Midfield": ["Midfielder", "MEI"],
  "Central Midfield": ["Midfielder", "MEI"],
  "Right Midfield": ["Midfielder", "MEI"],
  "Left Midfield": ["Midfielder", "MEI"],
  "Attacking Midfield": ["Midfielder", "MEI"],
  "Left Winger": ["Striker", "ATA"],
  "Right Winger": ["Striker", "ATA"],
  "Second Striker": ["Striker", "ATA"],
  "Centre-Forward": ["Striker", "ATA"],
};

const manifesto = [];
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function capturar(caminho, arquivo) {
  if (manifesto.length > 0) await esperar(INTERVALO_MS);
  const inicio = Date.now();
  const resposta = await fetch(BASE_URL + caminho, { headers: { accept: "application/json" } });
  const ms = Date.now() - inicio;
  const corpo = await resposta.json().catch(() => null);
  manifesto.push({ arquivo, caminho, status: resposta.status, ms, capturadoEm: new Date().toISOString() });
  console.log(`  ${resposta.status}  ${String(ms).padStart(5)} ms  ${caminho}`);
  if (!resposta.ok) throw new Error(`${caminho} respondeu ${resposta.status}: ${JSON.stringify(corpo)}`);
  await writeFile(join(pastaFixtures, arquivo), JSON.stringify(corpo, null, 2) + "\n");
  return corpo;
}

await mkdir(pastaFixtures, { recursive: true });
console.log(`Fonte: ${BASE_URL}\n`);

const liga = await capturar(`/competitions/${LIGA_ID}/clubs`, `liga-${LIGA_ID}-clubes.json`);
const elenco = await capturar(`/clubs/${timeId}/players`, `time-${timeId}-elenco.json`);
await capturar(`/clubs/${timeId}/profile`, `time-${timeId}-perfil.json`);
await capturar(`/clubs/search/arsenal`, `busca-times-arsenal.json`);

const jogadorId =
  jogadorArg ??
  elenco.players
    .filter((j) => j.position !== "Goalkeeper")
    .sort((a, b) => (b.marketValue ?? 0) - (a.marketValue ?? 0))[0].id;

const perfil = await capturar(`/players/${jogadorId}/profile`, `jogador-${jogadorId}-perfil.json`);
const stats = await capturar(`/players/${jogadorId}/stats`, `jogador-${jogadorId}-estatisticas.json`);
const lesoes = await capturar(`/players/${jogadorId}/injuries`, `jogador-${jogadorId}-lesoes.json`);
const selecao = await capturar(`/players/${jogadorId}/national_career`, `jogador-${jogadorId}-selecao.json`);

await writeFile(join(pastaFixtures, "manifesto.json"), JSON.stringify({ fonte: BASE_URL, capturas: manifesto }, null, 2) + "\n");

// ---------- Resumo ----------
const nomeTime = liga.clubs.find((c) => c.id === timeId)?.name ?? timeId;
console.log(`\nLiga ${liga.name} (temporada ${liga.seasonId}): ${liga.clubs.length} clubes`);
console.log(`Elenco ${nomeTime}: ${elenco.players.length} jogadores`);
console.log(`Jogador: ${perfil.name} — ${perfil.position?.main} (${perfil.position?.group}), ${perfil.citizenship?.join(" / ")}`);

const camposVazios = (lista, campos) =>
  campos.filter((c) => lista.some((j) => j[c] === null || j[c] === undefined || (Array.isArray(j[c]) && j[c].length === 0)));
console.log(`Campos do elenco com algum valor vazio: ${camposVazios(elenco.players, ["name", "imageUrl", "position", "dateOfBirth", "nationality", "marketValue"]).join(", ") || "nenhum"}`);

console.log("\n(a) Estatísticas e lesões");
const temporadas = [...new Set(stats.stats.map((s) => s.seasonId))].sort().reverse();
const atual = stats.stats.filter((s) => s.seasonId === temporadas[0]);
console.log(`  stats: ${stats.stats.length} linhas (temporada × competição × clube), temporadas ${temporadas.at(-1)}–${temporadas[0]}`);
for (const s of atual) {
  console.log(`    ${s.seasonId} ${s.competitionName}: ${s.appearances} jogos, ${s.minutesPlayed} min, ${s.goals} gols, ${s.assists} assist.`);
}
console.log(`  lesões: ${lesoes.injuries.length} nesta página (página ${lesoes.pageNumber} de ${lesoes.lastPageNumber})`);
for (const l of lesoes.injuries.slice(0, 3)) {
  console.log(`    ${l.fromDate} → ${l.untilDate ?? "?"}  ${l.injury}  (${l.days} dias, ${l.gamesMissed} jogos)`);
}
const principal = selecao.nationalTeams.find((s) => s.status === "current");
console.log(`  seleção: ${selecao.nationalTeams.length} registros; defende hoje: ${principal ? `${principal.name} (${principal.appearances} jogos)` : "nenhuma"}`);
console.log(`  perfil.nationalTeam: ${perfil.nationalTeam?.name ?? "nenhuma"}`);
const duplas = elenco.players.filter((j) => j.nationality.length > 1).length;
console.log(`  dupla nacionalidade no elenco: ${duplas} de ${elenco.players.length}`);

console.log("\n(b) Posições do elenco → nosso grupo");
const contagem = {};
for (const j of elenco.players) contagem[j.position ?? "(vazia)"] = (contagem[j.position ?? "(vazia)"] ?? 0) + 1;
for (const [pos, n] of Object.entries(contagem).sort((a, b) => b[1] - a[1])) {
  const mapa = POSICOES[pos];
  console.log(`  ${pos.padEnd(20)} ${String(n).padStart(2)}  → ${mapa ? `${mapa[1]} (categoria ${mapa[0]})` : "SEM MAPEAMENTO"}`);
}

console.log(`\n(c) Chamadas ao transfermarkt-api: ${manifesto.length}`);
console.log(`    tempo total de resposta: ${manifesto.reduce((t, c) => t + c.ms, 0)} ms`);
