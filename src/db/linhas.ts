// Linhas das tabelas do cache da fonte, com os mesmos nomes de coluna do banco
// (ver migrations/0001_cache_da_fonte.sql).
import type { Posicao } from "@/domain/posicao";

export type LinhaLiga = {
  id_tm: string;
  nome: string;
  pais: string | null;
  temporada_atual: string | null;
};

export type LinhaTime = {
  id_tm: string;
  liga_id: string | null;
  nome: string;
  escudo_url: string | null;
};

export type LinhaJogador = {
  id_tm: string;
  nome: string;
  foto_url: string | null;
  nascimento: string | null; // "AAAA-MM-DD"
  nacionalidades: string[];
  posicao: Posicao | null;
  posicao_detalhada: string | null;
  time_atual_id: string | null;
};
