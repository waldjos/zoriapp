import "./opciones-evaluacion-tacto.css";

const CONSISTENCIAS = [
  ["fibroelastica", "Fibroelástica"],
  ["aumentadaConsistencia", "Aumentada de consistencia"],
  ["petrea", "Pétrea"],
];
const SI_NO = [["si", "Sí"], ["no", "No"]];

function GrupoRadio({ titulo, campo, opciones, actual, onChange, compacto = false }) {
  return (
    <fieldset className="zt-grupo">
      <legend>{titulo}</legend>
      <div className={compacto ? "zt-opciones zt-opciones--tres" : "zt-opciones"}>
        {opciones.map(([valor, texto]) => (
          <label className="zt-opcion" key={valor}>
            <input
              type="radio"
              name={campo}
              value={valor}
              checked={actual === valor}
              onChange={() => onChange(campo, valor)}
            />
            <span>{texto}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function OpcionesEvaluacionTacto({ evaluacion, onRadio, onCheck }) {
  const grupo = (titulo, campo, opciones, compacto) => (
    <GrupoRadio titulo={titulo} campo={campo} opciones={opciones} actual={evaluacion[campo]} onChange={onRadio} compacto={compacto} />
  );
  return (
    <div className="zt-campos">
      {grupo("Tamaño", "tamanio", [["I", "I"], ["II", "II"], ["III", "III"]], true)}
      <fieldset className="zt-grupo">
        <legend>Características</legend>
        <div className="zt-opciones zt-opciones--caracteristicas">
          {CONSISTENCIAS.map(([campo, texto]) => (
            <label className="zt-opcion" key={campo}>
              <input type="checkbox" name={campo} checked={evaluacion[campo]} onChange={() => onCheck(campo)} />
              <span>{texto}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {grupo("Bordes", "bordes", [["regulares", "Regulares"], ["irregulares", "Irregulares"]])}
      {grupo("Nódulos", "nodulos", SI_NO)}
      {evaluacion.nodulos === "si" && (
        <div className="zt-condicional">
          {grupo("Lado", "ladoNodulo", [["derecho", "Derecho"], ["izquierdo", "Izquierdo"]])}
        </div>
      )}
      {grupo("Planos de clivaje", "planosClivaje", SI_NO)}
    </div>
  );
}
