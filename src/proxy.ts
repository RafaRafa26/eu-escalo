import { NextResponse, type NextRequest } from "next/server";
import { DESAFIO_BASIC, verificarAcesso } from "@/app/acesso";

// Roda antes de qualquer página: sem a senha do app, nada é renderizado.
export function proxy(request: NextRequest) {
  const resultado = verificarAcesso(request.headers.get("authorization"));
  if (resultado === "liberado") return NextResponse.next();
  if (resultado === "sem_senha_configurada") {
    return new NextResponse("APP_SENHA não está configurada no servidor.", { status: 503 });
  }
  return new NextResponse("Senha necessária.", {
    status: 401,
    headers: { "WWW-Authenticate": DESAFIO_BASIC },
  });
}

export const config = {
  // Tudo, menos arquivos estáticos do Next e o ícone (CSS e JS não revelam dados).
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
