import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const leer = nombre => readFileSync("src/pages/" + nombre + ".jsx", "utf8");
test("Tacto usa una escucha acotada por cédula, sin precargar el padrón normal", () => {
  const tacto = leer("Tacto");
  assert.match(tacto,/if \(!user\?\.uid \|\| \(!contingencia && !consultaActiva\)\) return/);
  assert.match(tacto,/query\(pacientesRef, where\("cedula", "in", consultaActiva\.valores\), limit\(LIMITE_COINCIDENCIAS_TACTO\)\)/);
  assert.match(tacto,/onSnapshot\(origen, \{ includeMetadataChanges: true \}/);
});
test("Inicio abre sin escuchar pacientes: informes completos solo por acción explícita", () => {
  const home = leer("Home");
  assert.doesNotMatch(home,/onSnapshot\(/);
  assert.match(home,/const cargarInformes = async \(\) => \{/);
  assert.match(home,/getDocsFromServer\(collection\(db, "pacientes"\)\)/);
  assert.match(home,/onClick=\{cargarInformes\}/);
});
test("las otras estaciones conservan sus consultas sin cambios", () => {
  for (const p of ["MiniJornada", "LabForm"]) assert.match(leer(p),/onSnapshot\(collection\(db,"pacientes"\)/);
  assert.match(leer("Catia"),/recargarLista/);
});
