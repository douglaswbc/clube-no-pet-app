import { z } from "zod";

/**
 * Regras compartilhadas entre a página pública de identificação e as rotas de
 * avistamentos. O token público continua sendo o mesmo UUID dos QR Codes já
 * emitidos; nada aqui altera os links existentes.
 */
export const petRecoveryTokenPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export const SIGHTING_DEDUPE_WINDOW_MS = 30 * 60 * 1000;
export const SIGHTING_PAGE_SIZE = 10;
export const SIGHTING_LOCATION_NOTE_MAX = 300;
export const SIGHTING_RETENTION_DAYS_DEFAULT = 365;

export const sightingStatuses = ["viewed", "location_shared", "manual_location"] as const;
export type SightingStatus = (typeof sightingStatuses)[number];

export const sightingStatusLabels: Record<SightingStatus, string> = {
  viewed: "Página de identificação acessada",
  location_shared: "Localização compartilhada",
  manual_location: "Localização informada manualmente",
};

export const sightingSourceLabels: Record<string, string> = {
  link: "Link público",
  qr: "QR Code",
  nfc: "Etiqueta NFC",
};

export function isSightingStatus(value: string): value is SightingStatus {
  return (sightingStatuses as readonly string[]).includes(value);
}

export const sightingSourceSchema = z.enum(["link", "qr", "nfc"]);

export const viewEventSchema = z.object({
  eventKey: z
    .string("Informe um identificador de acesso válido.")
    .trim()
    .min(8, "Identificador de acesso inválido.")
    .max(64, "Identificador de acesso inválido.")
    .regex(/^[A-Za-z0-9_-]+$/, "Identificador de acesso inválido."),
  source: sightingSourceSchema.optional(),
});

export const locationSubmissionSchema = z
  .object({
    shareToken: z.string("Identificador de compartilhamento inválido.").uuid("Identificador de compartilhamento inválido."),
    latitude: z
      .number("Informe a latitude como número.")
      .finite("Informe uma latitude válida.")
      .min(-90, "A latitude deve ficar entre -90 e 90.")
      .max(90, "A latitude deve ficar entre -90 e 90.")
      .optional(),
    longitude: z
      .number("Informe a longitude como número.")
      .finite("Informe uma longitude válida.")
      .min(-180, "A longitude deve ficar entre -180 e 180.")
      .max(180, "A longitude deve ficar entre -180 e 180.")
      .optional(),
    accuracy: z
      .number("Informe a precisão como número.")
      .finite("Informe uma precisão válida.")
      .min(0, "A precisão não pode ser negativa.")
      .max(100_000, "A precisão informada é muito alta.")
      .optional(),
    locationNote: z
      .string("Informe o local como texto.")
      .trim()
      .max(SIGHTING_LOCATION_NOTE_MAX, `Use até ${SIGHTING_LOCATION_NOTE_MAX} caracteres.`)
      .optional(),
  })
  .superRefine((value, context) => {
    const hasLatitude = typeof value.latitude === "number";
    const hasLongitude = typeof value.longitude === "number";
    const hasNote = Boolean(value.locationNote);

    if (hasLatitude !== hasLongitude) {
      context.addIssue({
        code: "custom",
        message: "Envie latitude e longitude juntas.",
        path: ["latitude"],
      });
      return;
    }

    if (hasLatitude && hasNote) {
      context.addIssue({
        code: "custom",
        message: "Envie uma localização pelo mapa ou um ponto de referência, não os dois.",
        path: ["locationNote"],
      });
      return;
    }

    if (!hasLatitude && !hasNote) {
      context.addIssue({
        code: "custom",
        message: "Envie sua localização atual ou um ponto de referência.",
        path: ["locationNote"],
      });
    }

    if (!hasLatitude && value.locationNote && value.locationNote.length < 3) {
      context.addIssue({
        code: "custom",
        message: "Descreva o local com pelo menos 3 caracteres.",
        path: ["locationNote"],
      });
    }
  });

export const sightingPreferencesSchema = z.object({
  notifyViews: z.boolean("Informe se deseja receber avisos de acessos."),
  notifyLocations: z.boolean("Informe se deseja receber avisos de localizações."),
  notifyLostMode: z.boolean("Informe se deseja receber avisos durante o modo pet perdido."),
});

/** O mesmo formato usado pelo restante do app para abrir pontos no Google Maps. */
export function sightingMapUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
}

const botUserAgentPattern =
  /bot|crawler|spider|crawling|preview|facebookexternalhit|whatsapp|telegram|slack|discord|linkedin|twitterbot|headlesschrome|lighthouse|googlebot|bingbot|baiduspider|yandex|duckduckbot|semrush|ahrefs|petalbot|applebot/i;

export function isLikelyBotUserAgent(userAgent: string | null | undefined) {
  return Boolean(userAgent && botUserAgentPattern.test(userAgent));
}

export interface SightingNotificationInput {
  petId: string;
  petName: string;
  sightingId: string;
  kind: "view" | "location";
  lostMode: boolean;
  notifyViews: boolean;
  notifyLocations: boolean;
  notifyLostMode: boolean;
}

export interface SightingNotificationPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

const sightingPanelUrl = (petId: string) =>
  `/app?tab=rg&petId=${encodeURIComponent(petId)}&section=localizacoes`;

/**
 * Decide a mensagem e quando não notificar. Acessos simples são silenciosos por
 * padrão; localizações compartilhadas são priorizadas. O modo pet perdido usa
 * uma mensagem própria, mas só quando a preferência correspondente está ativa.
 */
export function sightingNotificationPayload(input: SightingNotificationInput): SightingNotificationPayload | null {
  if (input.kind === "view") {
    if (!input.notifyViews) return null;
    return {
      title: `A identificação de ${input.petName} foi acessada`,
      body: "Alguém abriu a página pública do seu pet. Toque para ver o histórico de acessos.",
      url: sightingPanelUrl(input.petId),
      tag: `sighting-view-${input.sightingId}`,
    };
  }

  if (input.lostMode && input.notifyLostMode) {
    return {
      title: `Possível avistamento de ${input.petName}!`,
      body: "Alguém compartilhou uma localização pela página de identificação. Confira onde seu pet pode ter sido encontrado.",
      url: sightingPanelUrl(input.petId),
      tag: `sighting-${input.sightingId}`,
    };
  }

  if (!input.notifyLocations) return null;

  return {
    title: `Nova localização de ${input.petName}`,
    body: "Uma pessoa acessou a identificação do seu pet e compartilhou a localização. Toque para visualizar no mapa.",
    url: sightingPanelUrl(input.petId),
    tag: `sighting-${input.sightingId}`,
  };
}
