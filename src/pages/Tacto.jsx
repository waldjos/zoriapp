// src/pages/Tacto.jsx
import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, doc, updateDoc } from "../utils/backendJornada";
import { db } from "../firebase";
import ProsilodBanner from "../components/ProsilodBanner";
import { useAuth } from "../context/AuthContext.jsx";
import { formatoNombre, formatoCedula } from "../utils/formatoPaciente";
import { buscarPacientesParaTacto, paginaPacientesParaTacto } from "../utils/busquedaTacto";

export default function Tacto() {
  const [pacientes, setPacientes] = useState([]);
  const [busqueda, setBusqueda] = useState("");
  const [paginaSolicitada, setPaginaSolicitada] = useState(0);
  const [seleccionado, setSeleccionado] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const { user } = useAuth();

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
  const [cargandoLista,setCargandoLista]=useState(true);
  // Recepción y evaluación funcionan en teléfonos distintos.
  useEffect(() => {
    setPacientes([]);setCargandoLista(true);setErrorLista("");setPaginaSolicitada(0);
    return onSnapshot(collection(db,"pacientes"),{includeMetadataChanges:true},snap=>{
      if(snap.metadata?.fromCache||snap.metadata?.hasPendingWrites){setCargandoLista(false);setErrorLista("Conexión sin confirmar; los nuevos registros podrían no aparecer.");return;}
      setPacientes(snap.docs.map(d=>({...d.data(),id:d.id})));
      setCargandoLista(false);setErrorLista("");
    },()=>{setPacientes([]);setCargandoLista(false);setErrorLista("No se pudo consultar la lista. Comprueba conexión y acceso de tu hospital.");});
  },[user?.uid]);

  const pacientesFiltrados = useMemo(
    () => buscarPacientesParaTacto(pacientes, busqueda),
    [pacientes, busqueda],
  );
  const { pagina, totalPaginas, registros } = paginaPacientesParaTacto(pacientesFiltrados, paginaSolicitada);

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
    if (!seleccionado) return;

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
          <input
            className="search-input"
            type="text"
            aria-label="Buscar paciente por nombre o cédula"
            placeholder="Nombre o cédula..."
            value={busqueda}
            onChange={(e) => { setBusqueda(e.target.value); setPaginaSolicitada(0); }}
          />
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
              {registros.map((p) => (
                <tr key={p.id}>
                  <td>{formatoNombre(p.nombreCompleto)}</td>
                  <td>{formatoCedula(p.cedula)}</td>
                  <td>{p.edad}</td>
                  <td>
                    <button
                      className="badge-pill"
                      type="button"
                      onClick={() => seleccionarPaciente(p)}
                    >
                      Evaluar
                    </button>
                  </td>
                </tr>
              ))}

              {!cargandoLista && !errorLista && pacientesFiltrados.length === 0 && (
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
            Evaluación de: {formatoNombre(seleccionado.nombreCompleto)}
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
              disabled={guardando}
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
