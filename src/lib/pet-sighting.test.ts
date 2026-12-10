import assert from "node:assert/strict";
import test from "node:test";
import {
  isLikelyBotUserAgent,
  locationSubmissionSchema,
  sightingMapUrl,
  sightingNotificationPayload,
  viewEventSchema,
} from "./pet-sighting";

const shareToken = "6f1dc5e2-3b36-4f8a-9a6e-70b1f7f0f3a2";

test("monta o link do Google Maps no formato documentado", () => {
  assert.equal(
    sightingMapUrl(-23.55052, -46.633308),
    "https://www.google.com/maps/search/?api=1&query=-23.55052,-46.633308"
  );
});

test("aceita coordenadas válidas com precisão", () => {
  const parsed = locationSubmissionSchema.safeParse({
    shareToken,
    latitude: -23.55,
    longitude: -46.63,
    accuracy: 18.4,
  });
  assert.equal(parsed.success, true);
});

test("rejeita coordenadas fora dos limites", () => {
  assert.equal(
    locationSubmissionSchema.safeParse({ shareToken, latitude: 91, longitude: 0 }).success,
    false
  );
  assert.equal(
    locationSubmissionSchema.safeParse({ shareToken, latitude: 0, longitude: 181 }).success,
    false
  );
});

test("rejeita precisão negativa e latitude sem longitude", () => {
  assert.equal(
    locationSubmissionSchema.safeParse({ shareToken, latitude: 10, longitude: 10, accuracy: -1 }).success,
    false
  );
  assert.equal(
    locationSubmissionSchema.safeParse({ shareToken, latitude: 10 }).success,
    false
  );
});

test("exige uma localização ou um ponto de referência", () => {
  assert.equal(locationSubmissionSchema.safeParse({ shareToken }).success, false);
  assert.equal(locationSubmissionSchema.safeParse({ shareToken, locationNote: "  " }).success, false);
  assert.equal(locationSubmissionSchema.safeParse({ shareToken, locationNote: "Praça da Sé" }).success, true);
});

test("não aceita coordenadas e ponto de referência no mesmo envio", () => {
  assert.equal(
    locationSubmissionSchema.safeParse({
      shareToken,
      latitude: 10,
      longitude: 10,
      locationNote: "Praça da Sé",
    }).success,
    false
  );
});

test("valida o identificador do evento de abertura", () => {
  assert.equal(viewEventSchema.safeParse({ eventKey: "abc12345" }).success, true);
  assert.equal(viewEventSchema.safeParse({ eventKey: "abc" }).success, false);
  assert.equal(viewEventSchema.safeParse({ eventKey: "chave com espaço" }).success, false);
});

test("identifica crawlers e pré-visualizadores conhecidos", () => {
  assert.equal(isLikelyBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)"), true);
  assert.equal(isLikelyBotUserAgent("WhatsApp/2.23"), true);
  assert.equal(isLikelyBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"), false);
});

test("acessos simples não geram notificação por padrão", () => {
  const payload = sightingNotificationPayload({
    petId: "pet-1",
    petName: "Thor",
    sightingId: "sight-1",
    kind: "view",
    lostMode: false,
    notifyViews: false,
    notifyLocations: true,
    notifyLostMode: true,
  });
  assert.equal(payload, null);
});

test("notificação de localização usa a mensagem do modo perdido quando ativo", () => {
  const payload = sightingNotificationPayload({
    petId: "pet-1",
    petName: "Thor",
    sightingId: "sight-1",
    kind: "location",
    lostMode: true,
    notifyViews: false,
    notifyLocations: true,
    notifyLostMode: true,
  });
  assert.equal(payload?.title, "Possível avistamento de Thor!");
  assert.equal(payload?.url, "/app?tab=rg&petId=pet-1&section=localizacoes");
});

test("notificação de localização usa a mensagem normal fora do modo perdido", () => {
  const payload = sightingNotificationPayload({
    petId: "pet-1",
    petName: "Thor",
    sightingId: "sight-1",
    kind: "location",
    lostMode: false,
    notifyViews: false,
    notifyLocations: true,
    notifyLostMode: true,
  });
  assert.equal(payload?.title, "Nova localização de Thor");
});

test("desativar as duas preferências de localização evita o envio", () => {
  const payload = sightingNotificationPayload({
    petId: "pet-1",
    petName: "Thor",
    sightingId: "sight-1",
    kind: "location",
    lostMode: true,
    notifyViews: false,
    notifyLocations: false,
    notifyLostMode: false,
  });
  assert.equal(payload, null);
});
