import styles from "../../styles/games.module.css";

const CHIPS = [10, 50, 100, 500, 1000];

export default function ChipPicker({ value, onChange, disabled }) {
  return (
    <div className={styles.row} role="group" aria-label="Chip value">
      {CHIPS.map((c) => (
        <button key={c} disabled={disabled} className={`${styles.button} ${c === value ? styles.selected : ""}`} aria-pressed={c === value} onClick={() => onChange(c)}>
          {c}
        </button>
      ))}
    </div>
  );
}
