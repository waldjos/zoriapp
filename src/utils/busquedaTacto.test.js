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
