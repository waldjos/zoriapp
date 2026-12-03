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
