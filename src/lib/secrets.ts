const developmentFallback = "clube-no-pet-dev-secret-change-in-production-32bytes";

/**
 * Retorna o segredo usado nas sessões e nos códigos de e-mail.
 * Em produção o app precisa falhar de forma explícita quando o segredo não
 * estiver configurado: um valor padrão permitiria forjar sessões.
 */
export function jwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret && secret.length >= 32) return secret;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET ausente ou com menos de 32 caracteres. Configure o segredo antes de iniciar em produção."
    );
  }

  return developmentFallback;
}
