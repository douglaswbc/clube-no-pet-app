import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";
import AdminTabs from "../components/admin/AdminTabs";

test("abas renderizam papéis ARIA, seleção e painel oculto", () => {
  const html = renderToStaticMarkup(
    createElement(AdminTabs, {
      label: "Planos cadastrados",
      items: [
        { id: "essencial", label: "Essencial", content: "Conteúdo Essencial" },
        { id: "plus", label: "Proteção Plus", content: "Conteúdo Plus" },
      ],
    })
  );

  assert.match(html, /role="tablist"/);
  assert.match(html, /aria-label="Planos cadastrados"/);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 2);
  assert.equal((html.match(/role="tabpanel"/g) ?? []).length, 2);
  assert.equal((html.match(/aria-selected="true"/g) ?? []).length, 1);
  assert.equal((html.match(/aria-selected="false"/g) ?? []).length, 1);
  assert.equal((html.match(/tabindex="0"/g) ?? []).length, 3); // aba ativa + dois painéis
  assert.equal((html.match(/tabindex="-1"/g) ?? []).length, 1);
  assert.equal((html.match(/hidden=""/g) ?? []).length, 1);
  assert.match(html, /Conteúdo Essencial/);
  assert.match(html, /Conteúdo Plus/);
});

test("abas usam o painel inicial solicitado quando ele existe", () => {
  const html = renderToStaticMarkup(
    createElement(AdminTabs, {
      label: "Planos cadastrados",
      initialId: "plus",
      items: [
        { id: "essencial", label: "Essencial", content: "Conteúdo Essencial" },
        { id: "plus", label: "Proteção Plus", content: "Conteúdo Plus" },
      ],
    })
  );
  const selected = html.match(/aria-selected="true"[^>]*>([^<]*)</);
  assert.equal(selected?.[1], "Proteção Plus");
});
