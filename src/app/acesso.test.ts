import { describe, expect, it } from "vitest";
import { verificarAcesso } from "./acesso";

const basic = (credenciais: string) => `Basic ${Buffer.from(credenciais, "utf8").toString("base64")}`;
const SENHA = "bola-na-rede";

describe("verificarAcesso", () => {
  // Caso 1
  it("senha certa libera, com qualquer usuário", () => {
    expect(verificarAcesso(basic(`rafael:${SENHA}`), SENHA, "production")).toBe("liberado");
    expect(verificarAcesso(basic(`:${SENHA}`), SENHA, "production")).toBe("liberado");
  });

  // Caso 2
  it("senha errada bloqueia", () => {
    expect(verificarAcesso(basic("rafael:outra"), SENHA, "production")).toBe("bloqueado");
    expect(verificarAcesso(basic(`rafael:${SENHA} `), SENHA, "production")).toBe("bloqueado");
  });

  // Caso 3
  it("sem cabeçalho bloqueia", () => {
    expect(verificarAcesso(null, SENHA, "production")).toBe("bloqueado");
    expect(verificarAcesso(undefined, SENHA, "production")).toBe("bloqueado");
  });

  // Caso 4
  it.each([
    ["outro esquema", `Bearer ${SENHA}`],
    ["sem credenciais", "Basic"],
    ["base64 sem dois-pontos", basic(SENHA)],
    ["lixo", "Basic %%%"],
  ])("cabeçalho malformado (%s) bloqueia", (_nome, cabecalho) => {
    expect(verificarAcesso(cabecalho, SENHA, "production")).toBe("bloqueado");
  });

  // Caso 5
  it("senha com dois-pontos funciona", () => {
    expect(verificarAcesso(basic("u:a:b:c"), "a:b:c", "production")).toBe("liberado");
  });

  // Caso 6
  it("sem APP_SENHA: bloqueia em produção, libera em desenvolvimento", () => {
    expect(verificarAcesso(null, undefined, "production")).toBe("sem_senha_configurada");
    expect(verificarAcesso(null, "", "production")).toBe("sem_senha_configurada");
    expect(verificarAcesso(null, undefined, "development")).toBe("liberado");
  });
});
