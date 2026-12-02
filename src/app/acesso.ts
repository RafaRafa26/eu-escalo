import { createHash, timingSafeEqual } from "node:crypto";

// Proteção do app inteiro com uma senha única (HTTP Basic Auth). O navegador mostra
// a janela de login nativa; o usuário digitado é ignorado, só a senha conta.

export const DESAFIO_BASIC = 'Basic realm="Eu Escalo", charset="UTF-8"';

/** Extrai a senha de um cabeçalho "Authorization: Basic base64(usuario:senha)". */
function senhaDoCabecalho(authorization: string | null | undefined): string | null {
  if (!authorization) return null;
  const [esquema, credenciais] = authorization.split(" ");
  if (esquema?.toLowerCase() !== "basic" || !credenciais) return null;
  let decodificado: string;
  try {
    decodificado = Buffer.from(credenciais, "base64").toString("utf8");
  } catch {
    return null;
  }
  const doisPontos = decodificado.indexOf(":");
  if (doisPontos === -1) return null;
  return decodificado.slice(doisPontos + 1); // a senha pode conter ":"
}

// Compara resumos de mesmo tamanho em tempo constante: quem tenta adivinhar a senha
// não aprende nada medindo quanto tempo a resposta demora.
function iguais(a: string, b: string): boolean {
  const resumo = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(resumo(a), resumo(b));
}

export type ResultadoAcesso = "liberado" | "bloqueado" | "sem_senha_configurada";

export function verificarAcesso(
  authorization: string | null | undefined,
  senhaEsperada: string | undefined = process.env.APP_SENHA,
  ambiente: string | undefined = process.env.NODE_ENV,
): ResultadoAcesso {
  if (!senhaEsperada) {
    // Em produção, sem senha configurada o app fica fechado (falha segura).
    return ambiente === "production" ? "sem_senha_configurada" : "liberado";
  }
  const senha = senhaDoCabecalho(authorization);
  return senha !== null && iguais(senha, senhaEsperada) ? "liberado" : "bloqueado";
}
