// src/pages/Home.jsx
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocsFromServer } from "../utils/backendJornada";
import { db } from "../firebase";
import { useAuth } from "../context/AuthContext";
import { formatoNombre, formatoCedula, nombreParaBusqueda } from "../utils/formatoPaciente";
import { getPSARiskCategory } from "../utils/psaUtils";
import { getTactoRiskCategory } from "../utils/tactoUtils";
import ProsilodBanner from "../components/ProsilodBanner";
import EstadoSincronizacion from "../components/EstadoSincronizacion";
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import IdentidadJornada from "../components/IdentidadJornada";
import { filtroJornada } from "../utils/jornada";
import HomeQuickActions from "../components/HomeQuickActions";

export default function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [stats, setStats] = useState({
    atendidos: 0,
    entregados: 0,
    pendientesRetiro: 0,
  });
  const [riesgoStats, setRiesgoStats] = useState({
    sinRiesgo: 0,
    intermedio: 0,
    alto: 0,
    sinDato: 0,
  });
  const [tactoStats, setTactoStats] = useState({
    sinRiesgo: 0,
    intermedio: 0,
    alto: 0,
    sinDato: 0,
  });
  const [pacientesList, setPacientesList] = useState([]);
  const [cargandoStats, setCargandoStats] = useState(false);
  const [fechaStats, setFechaStats] = useState(null);
  const [errorStats, setErrorStats] = useState("");
  const solicitudStats = useRef(0);
  const enCursoStats = useRef(false);
  const uid = user?.uid;
  useEffect(() => {
    setFechaStats(null); setErrorStats(""); setCargandoStats(false); setPacientesList([]);
    setShowModalEntregados(false);
    return () => { solicitudStats.current++; enCursoStats.current = false; };
  }, [uid]);
  const [showModalEntregados, setShowModalEntregados] = useState(false);
  const [busquedaEntregados, setBusquedaEntregados] = useState("");

  const exportColumns = [
    { key: 'nombreCompleto', label: 'Nombre completo' },
    { key: 'cedula', label: 'Cédula' },
    { key: 'telefono', label: 'Teléfono' },
    { key: 'email', label: 'Correo electrónico' },
    { key: 'localidad', label: 'Localidad' },
    { key: 'edad', label: 'Edad' },
    { key: 'fechaNacimiento', label: 'Fecha de nacimiento' },
    { key: 'estadoResultado', label: 'Estado del resultado' },
    { key: 'notas', label: 'Notas' },
    { key: 'psaTotal', label: 'PSA total (ng/ml)' },
    { key: 'psaLibre', label: 'PSA libre (ng/ml)' },
    { key: 'psaRelacion', label: 'Relación PSA libre/total (%)' },
    { key: 'entregaResultados', label: 'Entrega de resultados' },
    { key: 'laboratorioPdfUrl', label: 'PDF laboratorio' },
    { key: 'tacto.tamanio', label: 'Tamaño tacto' },
    { key: 'tacto.fibroelastica', label: 'Fibroelástica tacto' },
    { key: 'tacto.aumentadaConsistencia', label: 'Tacto aumentada consistencia' },
    { key: 'tacto.petrea', label: 'Tacto pétrea' },
    { key: 'tacto.bordes', label: 'Tacto bordes' },
    { key: 'tacto.nodulos', label: 'Tacto nódulos' },
    { key: 'tacto.ladoNodulo', label: 'Tacto lado nódulo' },
    { key: 'tacto.planosClivaje', label: 'Tacto planos de clivaje' },
    { key: 'tacto.actualizadoEn', label: 'Tacto actualizado en' },
    { key: 'tacto.medicoEmail', label: 'Médico responsable tacto' },
    { key: 'createdAt', label: 'Fecha de registro' },
  ];

  const formatExportValue = (value) => {
    if (value == null || value === "") return "";
    if (typeof value === "boolean") return value ? "Sí" : "No";
    if (value instanceof Date) return value.toLocaleString();
    if (typeof value === "object") return JSON.stringify(value);
    return String(value);
  };

  const getExportValue = (paciente, key) => {
    if (key === 'nombreCompleto') {
      return formatExportValue(paciente.nombreCompleto ?? paciente.nombre ?? '');
    }

    if (key === 'psaRelacion') {
      const total = paciente.psaTotal;
      const libre = paciente.psaLibre;
      if (total == null || total === '' || libre == null || libre === '') return '';
      const percent = Number(total) ? Math.round((Number(libre) / Number(total)) * 10000) / 100 : null;
      return percent != null && !Number.isNaN(percent) ? `${percent}%` : '';
    }

    if (key === 'createdAt') {
      const createdAt = paciente.createdAt;
      if (!createdAt) return '';
      if (typeof createdAt.toDate === 'function') {
        return formatExportValue(createdAt.toDate());
      }
      return formatExportValue(createdAt);
    }

    if (key.includes('.')) {
      const [objectKey, fieldKey] = key.split('.');
      return formatExportValue(paciente[objectKey]?.[fieldKey]);
    }

    return formatExportValue(paciente[key]);
  };

  const exportAllPatientsToExcel = () => {
    if (!pacientesList || pacientesList.length === 0) {
      alert('No hay pacientes para exportar.');
      return;
    }

    const workbook = XLSX.utils.book_new();
    const rows = [exportColumns.map((col) => col.label)];
    pacientesList.forEach((paciente) => {
      rows.push(exportColumns.map((col) => getExportValue(paciente, col.key)));
    });

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet['!cols'] = exportColumns.map((col) => ({ wch: Math.max(18, col.label.length + 6) }));
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Pacientes');
    XLSX.writeFile(workbook, `pacientes_completo_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const exportAllPatientsToPDF = () => {
    if (!pacientesList || pacientesList.length === 0) {
      alert('No hay pacientes para exportar.');
      return;
    }

    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    doc.setFontSize(14);
    doc.text('Pacientes completos', 40, 45);

    const head = [exportColumns.map((col) => col.label)];
    const body = pacientesList.map((paciente) =>
      exportColumns.map((col) => getExportValue(paciente, col.key))
    );

    autoTable(doc, {
      startY: 60,
      head,
      body,
      styles: {
        font: 'helvetica',
        fontSize: 8,
        cellPadding: 4,
        overflow: 'linebreak',
        cellWidth: 'wrap',
      },
      headStyles: { fillColor: [22, 54, 92], textColor: 255, halign: 'center' },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      margin: { left: 20, right: 20, bottom: 20 },
      columnStyles: exportColumns.reduce((acc, _, idx) => {
        acc[idx] = { cellWidth: 'auto' };
        return acc;
      }, {}),
      tableLineColor: [200, 200, 200],
      tableLineWidth: 0.3,
      showHead: 'everyPage',
      overflow: 'linebreak',
    });

    doc.save(`pacientes_completo_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  // Inicio no consulta expedientes. Los informes completos se solicitan una vez,
  // solo mediante un botón, y reutilizan esa misma copia para Excel, PDF y entrega.
  const cargarInformes = async () => {
    if (!uid || enCursoStats.current) return;
    enCursoStats.current = true;
    const solicitud = ++solicitudStats.current;
    setCargandoStats(true); setErrorStats("");
    try {
      const snap = await getDocsFromServer(collection(db, "pacientes"));
      if (solicitud !== solicitudStats.current) return;
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((p) => filtroJornada(p, "2026"));
      setPacientesList(list);
      const atendidos = list.filter((p) => p.tacto).length;
      const entregados = list.filter((p) => p.entregaResultados === "entregado").length;
      const pendientesRetiro = list.filter((p) => p.tacto && p.entregaResultados !== "entregado").length;
      setStats({ atendidos, entregados, pendientesRetiro });

      // Clasificación de riesgo por PSA para el dashboard principal
      const riesgoCounts = {
        sinRiesgo: 0,
        intermedio: 0,
        alto: 0,
        sinDato: 0,
      };

      list.forEach((p) => {
        const categoria = getPSARiskCategory(p.psaTotal, p.psaLibre);
        if (!categoria) {
          riesgoCounts.sinDato += 1;
          return;
        }
        if (categoria === "sin_riesgo") riesgoCounts.sinRiesgo += 1;
        else if (categoria === "riesgo_intermedio") riesgoCounts.intermedio += 1;
        else if (categoria === "alto_riesgo") riesgoCounts.alto += 1;
      });

      setRiesgoStats(riesgoCounts);

      // Clasificación de hallazgos de tacto rectal
      const tactoCounts = {
        sinRiesgo: 0,
        intermedio: 0,
        alto: 0,
        sinDato: 0,
      };

      list.forEach((p) => {
        if (!p.tacto) {
          tactoCounts.sinDato += 1;
          return;
        }
        const categoria = getTactoRiskCategory(p.tacto);
        if (!categoria) {
          tactoCounts.sinDato += 1;
          return;
        }
        if (categoria === "sin_riesgo") tactoCounts.sinRiesgo += 1;
        else if (categoria === "riesgo_intermedio") tactoCounts.intermedio += 1;
        else if (categoria === "alto_riesgo") tactoCounts.alto += 1;
      });

      setTactoStats(tactoCounts);
      setFechaStats(new Date());
    } catch {
      if (solicitud === solicitudStats.current) setErrorStats("No se pudieron actualizar los informes. Comprueba conexión y permisos.");
    } finally {
      if (solicitud === solicitudStats.current) { enCursoStats.current = false; setCargandoStats(false); }
    }
  };

  const pacientesEntregados = pacientesList.filter((p) => p.entregaResultados === "entregado");
  const pacientesEntregadosFiltrados = busquedaEntregados.trim()
    ? pacientesEntregados.filter((p) => {
        const term = busquedaEntregados.trim();
        const nombreTexto = p.nombreCompleto ?? p.nombre ?? "";
        const nombreBusqueda = nombreParaBusqueda(nombreTexto);
        const cedula = formatoCedula(p.cedula);
        const termNombre = nombreParaBusqueda(term);
        const termDigitos = formatoCedula(term);
        const coincideNombre =
          nombreBusqueda.includes(termNombre) ||
          (termNombre.length > 0 && termNombre.split(/\s+/).every((palabra) => nombreBusqueda.includes(palabra)));
        const coincideCedula = termDigitos.length > 0 && cedula.includes(termDigitos);
        return coincideNombre || coincideCedula;
      })
    : pacientesEntregados;

  if (!user) return null; // protección básica

  return (
    <div className="page home-page zori-design-home">
      <div className="home-container">
      <div className="home-card">
        <IdentidadJornada />
        <EstadoSincronizacion user={user} />
        <ProsilodBanner />

        <HomeQuickActions />

        <details className="zori-quick-advanced zori-home-reports">
          <summary>Consultar estadísticas y exportar informes</summary>
          <p>Los informes completos usan lecturas de Firebase; conviene cargarlos solo cuando los necesites.</p>
          <button type="button" className="home-button home-button-primary" onClick={cargarInformes} disabled={cargandoStats}>
            {cargandoStats ? "Cargando informes…" : fechaStats ? "Actualizar informes" : "Cargar informes"}
          </button>
          {fechaStats && <p role="status">Informe consultado a las {fechaStats.toLocaleTimeString("es-VE")}.</p>}
          {errorStats && <p role="alert">{errorStats}</p>}
          <div className="home-export-card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '1rem', marginTop: '1.5rem', padding: '1.25rem', background: 'rgba(255,255,255,0.05)', borderRadius: '22px', border: '1px solid rgba(148,163,184,0.18)' }}>
          <div style={{ minWidth: '240px', flex: '1 1 360px' }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Exportar pacientes de la jornada 2026</h2>
            <p style={{ margin: '0.5rem 0 0', color: '#cbd5e1', maxWidth: '640px', lineHeight: 1.6 }}>
              Descarga los registros identificados como jornada 2026, incluidos los datos de evaluación y PSA. Los años anteriores permanecen en el histórico.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <button className="home-button home-button-primary" type="button" disabled={!fechaStats || cargandoStats} onClick={exportAllPatientsToExcel}>
              Exportar Excel
            </button>
            <button className="home-button" type="button" disabled={!fechaStats || cargandoStats} onClick={exportAllPatientsToPDF} style={{ backgroundColor: '#0f766e', color: '#fff' }}>
              Exportar PDF
            </button>
          </div>
        </div>

        {/* Dashboard */}
        <div className="home-dashboard">
          <h2 className="dashboard-title">Indicadores de la jornada 2026</h2>
          {cargandoStats ? (
            <p className="dashboard-text">Cargando estadísticas...</p>
          ) : !fechaStats ? (
            <p className="dashboard-text">Pulsa «Cargar informes» para consultar los indicadores.</p>
          ) : (
            <>
              <div className="dashboard-stats" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "1rem", marginTop: "0.75rem" }}>
                <div style={{ padding: "1rem", background: "var(--bg-soft)", borderRadius: "12px", border: "1px solid rgba(148,163,184,0.2)", textAlign: "center" }}>
                  <div style={{ fontSize: "1.75rem", fontWeight: 700, color: "var(--accent)" }}>{stats.atendidos}</div>
                  <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>Pacientes atendidos</div>
                </div>
                <button
                  type="button"
                  onClick={() => { setShowModalEntregados(true); setBusquedaEntregados(""); }}
                  style={{ padding: "1rem", background: "var(--bg-soft)", borderRadius: "12px", border: "1px solid rgba(148,163,184,0.2)", textAlign: "center", cursor: "pointer", width: "100%", color: "inherit", font: "inherit" }}
                >
                  <div style={{ fontSize: "1.75rem", fontWeight: 700, color: "#10b981" }}>{stats.entregados}</div>
                  <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>Resultados entregados</div>
                  <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>Ver listado</div>
                </button>
                <div style={{ padding: "1rem", background: "var(--bg-soft)", borderRadius: "12px", border: "1px solid rgba(148,163,184,0.2)", textAlign: "center" }}>
                  <div style={{ fontSize: "1.75rem", fontWeight: 700, color: "#f59e0b" }}>{stats.pendientesRetiro}</div>
                  <div style={{ fontSize: "0.85rem", color: "var(--text-muted)", marginTop: "0.25rem" }}>Pendientes por retiro</div>
                </div>
              </div>

              {/* Distribución por nivel de riesgo (PSA) */}
              <div style={{ marginTop: "1.25rem" }}>
                <h3 style={{ fontSize: "0.95rem", color: "var(--text-muted)", marginBottom: "0.5rem" }}>
                  Distribución por nivel de riesgo (PSA)
                </h3>
                <div className="dashboard-stats" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: "0.75rem" }}>
                  <div style={{ padding: "0.85rem", background: "var(--bg-soft)", borderRadius: "10px", border: "1px solid rgba(148,163,184,0.25)", textAlign: "center" }}>
                    <div style={{ fontSize: "1.3rem", fontWeight: 700, color: "#22c55e" }}>{riesgoStats.sinRiesgo}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Sin riesgo</div>
                  </div>
                  <div style={{ padding: "0.85rem", background: "var(--bg-soft)", borderRadius: "10px", border: "1px solid rgba(148,163,184,0.25)", textAlign: "center" }}>
                    <div style={{ fontSize: "1.3rem", fontWeight: 700, color: "#eab308" }}>{riesgoStats.intermedio}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Riesgo intermedio</div>
                  </div>
                  <div style={{ padding: "0.85rem", background: "var(--bg-soft)", borderRadius: "10px", border: "1px solid rgba(148,163,184,0.25)", textAlign: "center" }}>
                    <div style={{ fontSize: "1.3rem", fontWeight: 700, color: "#f97316" }}>{riesgoStats.alto}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Alto riesgo</div>
                  </div>
                </div>
                {riesgoStats.sinDato > 0 && (
                  <p style={{ marginTop: "0.4rem", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    Pacientes sin datos suficientes de PSA para clasificar:{" "}
                    <strong>{riesgoStats.sinDato}</strong>
                  </p>
                )}
              </div>

              {/* Distribución por hallazgos en tacto rectal */}
              <div style={{ marginTop: "1.1rem" }}>
                <h3 style={{ fontSize: "0.95rem", color: "var(--text-muted)", marginBottom: "0.5rem" }}>
                  Distribución por hallazgos en tacto rectal
                </h3>
                <div className="dashboard-stats" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: "0.75rem" }}>
                  <div style={{ padding: "0.85rem", background: "var(--bg-soft)", borderRadius: "10px", border: "1px solid rgba(148,163,184,0.25)", textAlign: "center" }}>
                    <div style={{ fontSize: "1.3rem", fontWeight: 700, color: "#22c55e" }}>{tactoStats.sinRiesgo}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Sin hallazgos sospechosos</div>
                  </div>
                  <div style={{ padding: "0.85rem", background: "var(--bg-soft)", borderRadius: "10px", border: "1px solid rgba(148,163,184,0.25)", textAlign: "center" }}>
                    <div style={{ fontSize: "1.3rem", fontWeight: 700, color: "#eab308" }}>{tactoStats.intermedio}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Hallazgos intermedios</div>
                  </div>
                  <div style={{ padding: "0.85rem", background: "var(--bg-soft)", borderRadius: "10px", border: "1px solid rgba(148,163,184,0.25)", textAlign: "center" }}>
                    <div style={{ fontSize: "1.3rem", fontWeight: 700, color: "#f97316" }}>{tactoStats.alto}</div>
                    <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Hallazgos de alto riesgo</div>
                  </div>
                </div>
                {tactoStats.sinDato > 0 && (
                  <p style={{ marginTop: "0.4rem", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    Pacientes sin evaluación de tacto registrada:{" "}
                    <strong>{tactoStats.sinDato}</strong>
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        </details>

        {/* Modal: listado de pacientes con resultados entregados */}
        {showModalEntregados && (
          <div
            className="home-dashboard"
            style={{ position: "fixed", inset: 0, zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(0,0,0,0.5)" }}
            onClick={() => setShowModalEntregados(false)}
            role="dialog"
            aria-label="Pacientes con resultados entregados"
          >
            <div
              style={{ background: "var(--bg-card)", borderRadius: "12px", padding: "1.5rem", maxWidth: "480px", width: "90%", maxHeight: "80vh", overflow: "auto", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h3 style={{ margin: 0, fontSize: "1.1rem" }}>Resultados entregados</h3>
                <button type="button" onClick={() => setShowModalEntregados(false)} style={{ background: "transparent", border: "none", cursor: "pointer", fontSize: "1.25rem", color: "var(--text-muted)" }} aria-label="Cerrar">×</button>
              </div>
              <input
                type="text"
                placeholder="Buscar por nombre o cédula..."
                value={busquedaEntregados}
                onChange={(e) => setBusquedaEntregados(e.target.value)}
                style={{ width: "100%", padding: "0.5rem 0.75rem", marginBottom: "1rem", borderRadius: "8px", border: "1px solid rgba(148,163,184,0.3)", background: "var(--bg-soft)", color: "var(--text)", fontSize: "0.9rem" }}
                aria-label="Buscar paciente"
              />
              {pacientesEntregados.length === 0 ? (
                <p style={{ color: "var(--text-muted)", margin: 0 }}>Ningún paciente con resultados entregados.</p>
              ) : pacientesEntregadosFiltrados.length === 0 ? (
                <p style={{ color: "var(--text-muted)", margin: 0 }}>Ningún resultado para &quot;{busquedaEntregados.trim()}&quot;</p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                  {pacientesEntregadosFiltrados.map((p) => (
                    <li key={p.id} style={{ padding: "0.5rem 0", borderBottom: "1px solid rgba(148,163,184,0.2)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                      <span><strong>{formatoNombre(p.nombreCompleto) || "-"}</strong> · Cédula: {formatoCedula(p.cedula) || "-"}</span>
                      <button type="button" onClick={() => { navigate(`/pacientes/${p.id}`); setShowModalEntregados(false); }} style={{ padding: "0.35rem 0.75rem", background: "#2563eb", color: "white", border: "none", borderRadius: "6px", cursor: "pointer", whiteSpace: "nowrap" }}>Ver ficha</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}


      </div>
      </div>
    </div>
  );
}
