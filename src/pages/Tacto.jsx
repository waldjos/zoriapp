// src/pages/Tacto.jsx
import { useEffect, useMemo, useState } from "react";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import OpcionesEvaluacionTacto from "../components/OpcionesEvaluacionTacto.jsx";
import ProsilodBanner from "../components/ProsilodBanner";
import { useAuth } from "../context/AuthContext.jsx";
import { formatoNombre, formatoCedula, nombreParaBusqueda } from "../utils/formatoPaciente";

export default function Tacto() {
  const [pacientes, setPacientes] = useState([]);
  const [busqueda, setBusqueda] = useState("");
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

  // Cargar pacientes una vez
  useEffect(() => {
    const cargarPacientes = async () => {
      try {
        const snap = await getDocs(collection(db, "pacientes"));
        const datos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        console.log("Pacientes cargados:", datos);
        setPacientes(datos);
      } catch (err) {
        console.error("Error cargando pacientes:", err);
      }
    };

    cargarPacientes();
  }, []);

  // Filtrar por nombre o cédula
  const pacientesFiltrados = useMemo(() => {
    const term = busqueda.trim();
    if (!term) return pacientes;
    const termNombre = nombreParaBusqueda(term);
    const termDigitos = formatoCedula(term);
    return pacientes.filter((p) => {
      const nombreTexto = p.nombreCompleto ?? p.nombre ?? "";
      const nombreBusqueda = nombreParaBusqueda(nombreTexto);
      const cedula = formatoCedula(p.cedula);
      const coincideNombre =
        nombreBusqueda.includes(termNombre) ||
        (termNombre.length > 0 && termNombre.split(/\s+/).every((palabra) => nombreBusqueda.includes(palabra)));
      const coincideCedula = termDigitos.length > 0 && cedula.includes(termDigitos);
      return coincideNombre || coincideCedula;
    });
  }, [pacientes, busqueda]);


  const seleccionarPaciente = (paciente) => {
    console.log("Seleccionando paciente:", paciente);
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
            placeholder="Nombre o cédula..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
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
              {pacientesFiltrados.map((p) => (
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

              {pacientesFiltrados.length === 0 && (
                <tr>
                  <td colSpan={4}>No se encontraron pacientes.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Formulario de evaluación */}
      {seleccionado && (
        <div className="form-card zt-evaluacion">
          <header className="zt-cabecera">
            <span className="zt-cabecera__kicker">Evaluación clínica</span>
            <h2>Evaluación de: {formatoNombre(seleccionado.nombreCompleto)}</h2>
            <p>
            C.I.: {formatoCedula(seleccionado.cedula)} • Edad: {seleccionado.edad} • Tel:{" "}
            {seleccionado.telefono}
            </p>
          </header>
          <form onSubmit={handleGuardar} className="form-grid">
            <OpcionesEvaluacionTacto
              evaluacion={evaluacion}
              onRadio={handleChangeRadio}
              onCheck={handleChangeCheck}
            />

            {/* Mensajes */}
            {mensaje && (
              <p className={mensaje.includes("No se pudo") ? "status-error" : "status-ok"}>
                {mensaje}
              </p>
            )}

            <button
              type="submit"
              className="primary-btn zt-guardar"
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
