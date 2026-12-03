import test from "node:test";
import assert from "node:assert/strict";
import { buscarPacientesParaTacto, paginaPacientesParaTacto } from "./busquedaTacto.js";

const registros = Array.from({length: 2500}, (_, i) => ({
  id: String(i), nombreCompleto: i === 2499 ? "José Álvarez" : "Paciente Sintético",
  cedula: String(800000000 + i)
}));

test("Tacto encuentra una cédula fuera de la primera página sin coincidencias de nombre vacías", () => {
  assert.deepEqual(buscarPacientesParaTacto(registros, "800002499").map(p=>p.id), ["2499"]);
  assert.deepEqual(buscarPacientesParaTacto(registros, "Alvarez jose").map(p=>p.id), ["2499"]);
  assert.equal(buscarPacientesParaTacto(registros,"999999999").length,0);
});

test("Tacto conserva todas las fichas accesibles sin pintar más de 30 filas", () => {
  const inicial = paginaPacientesParaTacto(registros);
  const ultima = paginaPacientesParaTacto(registros,500);
  assert.equal(inicial.registros.length,30);
  assert.equal(inicial.totalPaginas,84);
  assert.equal(ultima.pagina,83);
  assert.equal(ultima.registros.at(-1).id,"2499");
  assert.equal(paginaPacientesParaTacto([],30).pagina,0);
});

import { prepararCedulaTacto, coincideCedulaTacto, tipoCedulaTacto } from "./busquedaTacto.js";
test("consulta una cédula completa con formatos actuales y heredados en una sola consulta", () => {
  const q = prepararCedulaTacto("12345678");
  for (const variante of ["12345678", 12345678, "12.345.678", "V-12.345.678", "v 12345678", "E12345678"]) {
    assert.ok(q.valores.includes(variante), String(variante));
  }
  assert.ok(q.valores.length <= 30);
  assert.equal(prepararCedulaTacto("1234"), null);
  assert.equal(prepararCedulaTacto("Juan 12345678"), null);
  assert.equal(prepararCedulaTacto("1234567890"), null);
  assert.ok(!prepararCedulaTacto("0012345").valores.includes(12345));
});

test("no confunde V y E con el mismo número y conserva los históricos sin prefijo", () => {
  const q = prepararCedulaTacto("V-12.345.678");
  assert.equal(coincideCedulaTacto({ cedula: "12345678", tipoDocumento: "E" }, q), false);
  assert.equal(coincideCedulaTacto({ cedula: "e-12.345.678" }, q), false);
  assert.equal(coincideCedulaTacto({ cedula: 12345678 }, q), true);
  assert.equal(coincideCedulaTacto({ cedula: "V-12.345.677" }, q), false);
  assert.equal(tipoCedulaTacto({ cedula: "E-12.345.678" }), "E");
});
