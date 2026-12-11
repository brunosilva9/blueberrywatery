/** Numero principal de la vista. Va uno solo por pantalla. */
export const Hero = ({ label, value, sub }) => (
  <div className="hero">
    <span className="tile-label">{label}</span>
    <strong className="hero-valor">{value}</strong>
    {sub && <span className="tile-sub">{sub}</span>}
  </div>
);

export const StatTile = ({ label, value, sub }) => (
  <div className="tile">
    <span className="tile-label">{label}</span>
    <strong className="tile-valor">{value}</strong>
    {sub && <span className="tile-sub">{sub}</span>}
  </div>
);
