import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { cepPattern } from "@/lib/pet-address";

const viaCepAddress = z.object({
  logradouro: z.string(),
  bairro: z.string(),
  localidade: z.string(),
  uf: z.string(),
});

export async function GET(request: NextRequest) {
  if (!(await getSessionUser())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const cep = request.nextUrl.searchParams.get("cep") ?? "";
  if (!cepPattern.test(cep)) {
    return NextResponse.json({ error: "Informe os 8 dígitos do CEP." }, { status: 400 });
  }

  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, {
      signal: AbortSignal.timeout(5000),
      redirect: "error",
      next: { revalidate: 86400 },
    });
    if (!response.ok) throw new Error("Falha na consulta ao ViaCEP");

    const data = await response.json();
    if (data?.erro === true || data?.erro === "true") {
      return NextResponse.json({ error: "CEP não encontrado. Confira o número ou preencha o endereço manualmente." }, { status: 404 });
    }

    const { logradouro, bairro, localidade, uf } = viaCepAddress.parse(data);
    return NextResponse.json({
      addressStreet: logradouro,
      addressNeighborhood: bairro,
      addressCity: localidade,
      addressState: uf,
    });
  } catch {
    return NextResponse.json(
      { error: "Não foi possível consultar o CEP. Tente novamente ou preencha o endereço manualmente." },
      { status: 503 }
    );
  }
}
