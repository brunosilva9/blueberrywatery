import { useEffect, useRef } from 'react';
import { formatKg } from '../lib/cosecha.js';

export const DayDialog = ({ day, onClose }) => {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} className="dialogo" onClose={onClose}>
      <h2>{day.date}</h2>
      <p className="dialogo-total">{formatKg(day.kilos)} · {day.boxes} cajas</p>
      <table>
        <thead>
          <tr>
            <th>Trabajador</th>
            <th>Kilos</th>
          </tr>
        </thead>
        <tbody>
          {day.workers.map((w) => (
            <tr key={w.name}>
              <td>{w.name}</td>
              <td className="num">{w.kilos.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="btn" onClick={() => ref.current?.close()}>
        Cerrar
      </button>
    </dialog>
  );
};
