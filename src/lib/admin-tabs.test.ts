import assert from "node:assert/strict";
import test from "node:test";
import { nextTabIndex } from "./admin-tabs";

test("seta direita avança e volta ao início no fim", () => {
  assert.equal(nextTabIndex("ArrowRight", 0, 3), 1);
  assert.equal(nextTabIndex("ArrowRight", 1, 3), 2);
  assert.equal(nextTabIndex("ArrowRight", 2, 3), 0);
});

test("seta esquerda retrocede e vai ao fim no início", () => {
  assert.equal(nextTabIndex("ArrowLeft", 2, 3), 1);
  assert.equal(nextTabIndex("ArrowLeft", 0, 3), 2);
});

test("Home e End vão para as extremidades", () => {
  assert.equal(nextTabIndex("Home", 2, 3), 0);
  assert.equal(nextTabIndex("End", 0, 3), 2);
});

test("outras teclas não movem o foco e lista vazia é segura", () => {
  assert.equal(nextTabIndex("Enter", 1, 3), null);
  assert.equal(nextTabIndex("Tab", 1, 3), null);
  assert.equal(nextTabIndex("ArrowRight", 0, 0), null);
  assert.equal(nextTabIndex("ArrowRight", 0, 1), 0);
});
