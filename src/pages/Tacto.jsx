// src/pages/Tacto.jsx
import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, doc, updateDoc, enContingencia, query, where } from "../utils/backendJornada";
import { limit } from "firebase/firestore";
import { db } from "../firebase";
import ProsilodBanner from "../components/ProsilodBanner";
import { useAuth } from "../context/AuthContext.jsx";
import { formatoNombre, formatoCedula } from "../utils/formatoPaciente";
import { buscarPacientesParaTacto, paginaPacientesParaTacto, prepararCedulaTacto, coincideCedulaTacto, tipoCedulaTacto, LIMITE_COINCIDENCIAS_TACTO } from "../utils/busquedaTacto";

export default function Tacto() {
  const [pacientes, setPacientes] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [paginaSolicitada, setPaginaSolicitada] = useState(0);
  const [seleccionado, setSeleccionado] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const { user } = useAuth();
  const contingencia = enContingencia();
  const [consulta, setConsulta] = useState(null);
  const [errorEntrada, setErrorEntrada] = useState("");


  // Estado del formulario de evaluación
  const [evaluacion, setEvaluacion] = useState({
    tamanio: "", // I, II, III
    fibroelastica: false,
    aumentadaConsistencia: false,
    petrea: false,
    bordes: "", // regulares / irregulares
    nodulos: "", // "si" / "no"
    ladoNodulo: "", // derecho / izquierdo
    planosClivaje: "", // si / no
  });

  const [errorLista,setErrorLista]=useState("");
  const [cargandoLista,setCargandoLista]=useState(false);
  const consultaActiva = consulta?.uid === user?.uid ? consulta : null;
  useEffect(() => {
    if (!user?.uid || (!contingencia && !consultaActiva)) return;
    const pacientesRef = collection(db, "pacientes");
    const origen = contingencia
      ? pacientesRef
      : query(pacientesRef, where("cedula", "in", consultaActiva.valores), limit(LIMITE_COINCIDENCIAS_TACTO));
    let activo = true;
    setPacientes([]); setCargandoLista(true); setErrorLista(""); setPaginaSolicitada(0);
    const cancelar = onSnapshot(origen, { includeMetadataChanges: true }, snap => {
      if (!activo) return;
      if (snap.metadata?.fromCache || snap.metadata?.hasPendingWrites) {
        setCargandoLista(false);
        setErrorLista("Conexión sin confirmar; espera a que Firebase valide la búsqueda.");
        return;
      }
      const candidatos = snap.docs.map(d => ({...d.data(), id:d.id}));
      if (!contingencia && candidatos.length >= LIMITE_COINCIDENCIAS_TACTO) {
        setPacientes([]);
        setErrorLista("Hay demasiadas coincidencias. Pide a coordinación que revise el expediente antes de evaluar.");
      } else {
        setPacientes(contingencia ? candidatos : candidatos.filter(p => coincideCedulaTacto(p, consultaActiva)));
        setErrorLista("");
      }
      setCargandoLista(false);
    }, () => {
      if (!activo) return;
      setPacientes([]); setCargandoLista(false);
      setErrorLista("No se pudo consultar la cédula. Comprueba conexión y acceso de tu hospital.");
    });
    return () => { activo = false; cancelar(); };
  },[user?.uid, contingencia, consultaActiva]);

  const pacientesFiltrados = useMemo(() =>
    contingencia ? buscarPacientesParaTacto(pacientes, busqueda) : consultaActiva ? pacientes : [],
    [pacientes, busqueda, contingencia, consultaActiva],
  );
  const { pagina, totalPaginas, registros } = paginaPacientesParaTacto(pacientesFiltrados, paginaSolicitada);
  const cambiarBusqueda = valor => {
    setBusqueda(valor); setErrorEntrada(""); setPaginaSolicitada(0);
    if (!contingencia) {
      setConsulta(null); setSeleccionado(null); setPacientes([]);
      setCargandoLista(false); setErrorLista(""); setMensaje("");
    }
  };
  const buscarPorCedula = e => {
    e.preventDefault();
    if (!user?.uid || guardando) return;
    const preparada = prepararCedulaTacto(busqueda);
    if (!preparada) {
      setErrorEntrada("Escribe una cédula completa de 5 a 9 dígitos. Puedes incluir V o E.");
      return;
    }
    setErrorEntrada(""); setErrorLista(""); setPacientes([]); setCargandoLista(true);
    setMensaje(""); setSeleccionado(null); setConsulta({...preparada, uid:user.uid});
  };

  const seleccionarPaciente = (paciente) => {

    setSeleccionado(paciente);
    setMensaje("");

    // Si el paciente ya tiene una evaluación, la cargamos
    if (paciente.tacto) {
      setEvaluacion({
        tamanio: paciente.tacto.tamanio || "",
        fibroelastica: paciente.tacto.fibroelastica || false,
        aumentadaConsistencia: paciente.tacto.aumentadaConsistencia || false,
        petrea: paciente.tacto.petrea || false,
        bordes: paciente.tacto.bordes || "",
        nodulos: paciente.tacto.nodulos || "",
        ladoNodulo: paciente.tacto.ladoNodulo || "",
        planosClivaje: paciente.tacto.planosClivaje || "",
      });
    } else {
      setEvaluacion({
        tamanio: "",
        fibroelastica: false,
        aumentadaConsistencia: false,
        petrea: false,
        bordes: "",
        nodulos: "",
        ladoNodulo: "",
        planosClivaje: "",
      });
    }
  };

  const handleChangeRadio = (campo, valor) => {
    setEvaluacion((prev) => ({ ...prev, [campo]: valor }));
  };

  const handleChangeCheck = (campo) => {
    setEvaluacion((prev) => ({ ...prev, [campo]: !prev[campo] }));
  };

  const handleChangeText = (campo, valor) => {
    setEvaluacion((prev) => ({ ...prev, [campo]: valor }));
  };

  const handleGuardar = async (e) => {
    e.preventDefault();
    if (!seleccionado || errorLista || guardando || !pacientes.some(p => p.id === seleccionado.id)) return;

    setGuardando(true);
    setMensaje("");

    try {
      const ref = doc(db, "pacientes", seleccionado.id);
      // Añadir metadata del profesional que registra la evaluación
      await updateDoc(ref, {
        tacto: {
          ...evaluacion,
          actualizadoEn: new Date(),
          medicoId: user?.uid || null,
          medicoEmail: user?.email || null,
        },
      });

      setMensaje("Evaluación guardada correctamente.");
    } catch (err) {
      console.error(err);
      setMensaje("No se pudo guardar la evaluación.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="page-container">
      {cargandoLista&&<p role="status">Cargando pacientes…</p>}{errorLista&&<p role="alert">{errorLista}</p>}
      <div className="page-header">
        <h1 className="page-header-title">Evaluación médica</h1>
        <p className="page-header-subtitle">
          Busca al paciente por nombre o cédula y registra los hallazgos del tacto.
        </p>
      </div>

      {/* Buscador */}
      <div className="list-card">
        <div className="list-header">
          <div className="list-header-top">
            <div className="list-title">Buscar paciente</div>
            </div>
          {contingencia ? (
            <input className="search-input" type="search" aria-label="Buscar paciente por nombre o cédula"
              placeholder="Nombre o cédula…" value={busqueda} onChange={e => cambiarBusqueda(e.target.value)} />
          ) : (
            <form onSubmit={buscarPorCedula}>
              <label htmlFor="buscar-cedula-tacto">Cédula del paciente</label>
              <div style={{display:"flex",alignItems:"center",gap:"0.5rem",flexWrap:"wrap"}}>
                <input id="buscar-cedula-tacto" className="search-input" type="text" autoComplete="off"
                  placeholder="Ej.: 12345678" value={busqueda} maxLength={24} disabled={guardando}
                  onChange={e => cambiarBusqueda(e.target.value)} />
                <button type="submit" className="badge-pill" disabled={cargandoLista || guardando}>Buscar</button>
              </div>
              {errorEntrada && <p role="alert">{errorEntrada}</p>}
              {!consultaActiva && <p>Escribe la cédula completa. Puedes incluir V o E.</p>}
              {consultaActiva && !cargandoLista && !errorLista && !registros.length && (
                <p role="status">No hay coincidencias. Si la ficha acaba de registrarse, espera a que Recepción confirme la sincronización. Aquí aparecerá sin recargar.</p>
              )}
            </form>
          )}
        </div>

        {/* Lista corta de resultados */}
        <div className="table-wrapper table-wrapper--scroll-y">
          <table className="pacientes-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Cédula</th>
                <th>Edad</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(!errorLista || contingencia ? registros : []).map((p) => (
                <tr key={p.id}>
                  <td>{formatoNombre(p.nombreCompleto ?? p.nombre)}</td>
                  <td>{tipoCedulaTacto(p) ? tipoCedulaTacto(p) + "-" : ""}{formatoCedula(p.cedula)}</td>
                  <td>{p.edad}</td>
                  <td>
                    <button
                      className="badge-pill"
                      type="button"
                      disabled={guardando || !!errorLista}
                      onClick={() => seleccionarPaciente(p)}
                    >
                      Evaluar
                    </button>
                  </td>
                </tr>
              ))}

              {contingencia && !cargandoLista && !errorLista && pacientesFiltrados.length === 0 && (
                <tr>
                  <td colSpan={4}>No se encontraron pacientes.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {totalPaginas > 1 && (
          <nav aria-label="Páginas de pacientes" style={{display:"flex",gap:"0.75rem",alignItems:"center",flexWrap:"wrap",padding:"0.75rem"}}>
            <button className="badge-pill" type="button" disabled={pagina === 0}
              onClick={() => setPaginaSolicitada(pagina - 1)}>Anterior</button>
            <span>Página {pagina + 1} de {totalPaginas} · {pacientesFiltrados.length} fichas</span>
            <button className="badge-pill" type="button" disabled={pagina + 1 >= totalPaginas}
              onClick={() => setPaginaSolicitada(pagina + 1)}>Siguiente</button>
          </nav>
        )}
      </div>

      {/* Formulario de evaluación */}
      {seleccionado && (
        <div className="form-card" style={{ marginTop: "1.2rem" }}>
          <h2 style={{ fontSize: "1rem", marginBottom: "0.4rem" }}>
            Evaluación de: {formatoNombre(seleccionado.nombreCompleto ?? seleccionado.nombre)}
          </h2>
          <p style={{ fontSize: "0.8rem", marginBottom: "0.9rem", color: "#526c7a" }}>
            C.I.: {formatoCedula(seleccionado.cedula)} • Edad: {seleccionado.edad} • Tel:{" "}
            {seleccionado.telefono}
          </p>

          <form onSubmit={handleGuardar} className="form-grid">
            {/* Tamaño */}
            <div>
              <label>Tamaño</label>
              <div className="form-row-inline">
                {["I", "II", "III"].map((nivel) => (
                  <label key={nivel} style={{ display: "flex", gap: "0.25rem" }}>
                    <input
                      type="radio"
                      name="tamanio"
                      value={nivel}
                      checked={evaluacion.tamanio === nivel}
                      onChange={() => handleChangeRadio("tamanio", nivel)}
                    />
                    <span>{nivel}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Características */}
            <div>
              <label>Características</label>
              <div className="form-row-inline">
                <label style={{ display: "flex", gap: "0.25rem" }}>
                  <input
                    type="checkbox"
                    checked={evaluacion.fibroelastica}
                    onChange={() => handleChangeCheck("fibroelastica")}
                  />
                  <span>Fibroelástica</span>
                </label>
                <label style={{ display: "flex", gap: "0.25rem" }}>
                  <input
                    type="checkbox"
                    checked={evaluacion.aumentadaConsistencia}
                    onChange={() => handleChangeCheck("aumentadaConsistencia")}
                  />
                  <span>Aumentada de consistencia</span>
                </label>
                <label style={{ display: "flex", gap: "0.25rem" }}>
                  <input
                    type="checkbox"
                    checked={evaluacion.petrea}
                    onChange={() => handleChangeCheck("petrea")}
                  />
                  <span>Pétrea</span>
                </label>
              </div>
            </div>

            {/* Bordes */}
            <div>
              <label>Bordes</label>
              <div className="form-row-inline">
                <label style={{ display: "flex", gap: "0.25rem" }}>
                  <input
                    type="radio"
                    name="bordes"
                    value="regulares"
                    checked={evaluacion.bordes === "regulares"}
                    onChange={() => handleChangeRadio("bordes", "regulares")}
                  />
                  <span>Regulares</span>
                </label>
                <label style={{ display: "flex", gap: "0.25rem" }}>
                  <input
                    type="radio"
                    name="bordes"
                    value="irregulares"
                    checked={evaluacion.bordes === "irregulares"}
                    onChange={() => handleChangeRadio("bordes", "irregulares")}
                  />
                  <span>Irregulares</span>
                </label>
              </div>
            </div>

            {/* Nódulos */}
            <div>
              <label>Nódulos</label>
              <div className="form-row-inline">
                <label style={{ display: "flex", gap: "0.25rem" }}>
                  <input
                    type="radio"
                    name="nodulos"
                    value="si"
                    checked={evaluacion.nodulos === "si"}
                    onChange={() => handleChangeRadio("nodulos", "si")}
                  />
                  <span>Sí</span>
                </label>
                <label style={{ display: "flex", gap: "0.25rem" }}>
                  <input
                    type="radio"
                    name="nodulos"
                    value="no"
                    checked={evaluacion.nodulos === "no"}
                    onChange={() => handleChangeRadio("nodulos", "no")}
                  />
                  <span>No</span>
                </label>
              </div>

              {evaluacion.nodulos === "si" && (
                <div style={{ marginTop: "0.4rem" }}>
                  <label>Lado</label>
                  <div className="form-row-inline">
                    <label style={{ display: "flex", gap: "0.25rem" }}>
                      <input
                        type="radio"
                        name="ladoNodulo"
                        value="derecho"
                        checked={evaluacion.ladoNodulo === "derecho"}
                        onChange={() => handleChangeRadio("ladoNodulo", "derecho")}
                      />
                      <span>Derecho</span>
                    </label>
                    <label style={{ display: "flex", gap: "0.25rem" }}>
                      <input
                        type="radio"
                        name="ladoNodulo"
                        value="izquierdo"
                        checked={evaluacion.ladoNodulo === "izquierdo"}
                        onChange={() => handleChangeRadio("ladoNodulo", "izquierdo")}
                      />
                      <span>Izquierdo</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Planos de clivaje */}
            <div>
              <label>Planos de clivaje</label>
              <div className="form-row-inline">
                <label style={{ display: "flex", gap: "0.25rem" }}>
                  <input
                    type="radio"
                    name="planosClivaje"
                    value="si"
                    checked={evaluacion.planosClivaje === "si"}
                    onChange={() => handleChangeRadio("planosClivaje", "si")}
                  />
                  <span>Sí</span>
                </label>
                <label style={{ display: "flex", gap: "0.25rem" }}>
                  <input
                    type="radio"
                    name="planosClivaje"
                    value="no"
                    checked={evaluacion.planosClivaje === "no"}
                    onChange={() => handleChangeRadio("planosClivaje", "no")}
                  />
                  <span>No</span>
                </label>
              </div>
            </div>

            {/* Mensajes */}
            {mensaje && (
              <p className={mensaje.includes("No se pudo") ? "status-error" : "status-ok"}>
                {mensaje}
              </p>
            )}

            <button
              type="submit"
              className="primary-btn"
              disabled={guardando || !!errorLista || !pacientes.some(p => p.id === seleccionado.id)}
              style={{ marginTop: "0.4rem" }}
            >
              {guardando ? "Guardando..." : "Guardar evaluación"}
            </button>
          </form>
        </div>
      )}
      <ProsilodBanner />
    </div>
  );
}
