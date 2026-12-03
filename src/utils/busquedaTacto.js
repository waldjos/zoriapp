import { formatoCedula, nombreParaBusqueda } from "./formatoPaciente.js";

export const TAMANO_PAGINA_TACTO = 30;

export function buscarPacientesParaTacto(pacientes, texto) {
  const entrada = texto.trim();
  if (!entrada) return pacientes;
  const nombre = nombreParaBusqueda(entrada);
  const documento = formatoCedula(entrada);
  return pacientes.filter(p => {
    const nombreFicha = nombreParaBusqueda(p.nombreCompleto ?? p.nombre ?? "");
    const coincideNombre = nombre.length > 0 &&
      nombre.split(/\s+/).every(palabra => nombreFicha.includes(palabra));
    const coincideDocumento = documento.length > 0 &&
      formatoCedula(p.cedula).includes(documento);
    return coincideNombre || coincideDocumento;
  });
}

export function paginaPacientesParaTacto(pacientes, solicitada = 0) {
  const totalPaginas = Math.max(1, Math.ceil(pacientes.length / TAMANO_PAGINA_TACTO));
  const pagina = Math.max(0, Math.min(solicitada, totalPaginas - 1));
  const offset = pagina * TAMANO_PAGINA_TACTO;
  return { pagina, totalPaginas, registros: pacientes.slice(offset, offset + TAMANO_PAGINA_TACTO) };
}

export const LIMITE_COINCIDENCIAS_TACTO = 12;

export function prepararCedulaTacto(texto) {
  const entrada = String(texto ?? "").trim();
  if (entrada.length > 24 || !/^[ve]?[\d .-]+$/i.test(entrada)) return null;
  const digitos = formatoCedula(entrada);
  if (!/^\d{5,9}$/.test(digitos)) return null;
  const tipo = /^[ve]/i.test(entrada) ? entrada[0].toUpperCase() : "";
  const puntos = digitos.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const valores = new Set([digitos, puntos, entrada]);
  if (String(Number(digitos)) === digitos) valores.add(Number(digitos));
  for (const letra of (tipo ? [tipo] : ["V", "E"]).flatMap(x => [x, x.toLowerCase()])) {
    for (const separador of ["", "-", " "]) {
      for (const numero of [digitos, puntos]) valores.add(letra + separador + numero);
    }
  }
  return { digitos, tipo, valores: [...valores] }; // ≤28 valores de igualdad; nunca lee toda la colección.
}

export function coincideCedulaTacto(paciente, consulta) {
  if (formatoCedula(paciente.cedula) !== consulta.digitos) return false;
  if (!consulta.tipo) return true;
  const tipo = tipoCedulaTacto(paciente);
  return !tipo || tipo === consulta.tipo;
}

export function tipoCedulaTacto(paciente) {
  const explicito = String(paciente.tipoDocumento ?? "").trim().toUpperCase();
  const prefijo = String(paciente.cedula ?? "").trim().match(/^[VE]/i)?.[0].toUpperCase();
  return prefijo || (["V", "E"].includes(explicito) ? explicito : "");
}
