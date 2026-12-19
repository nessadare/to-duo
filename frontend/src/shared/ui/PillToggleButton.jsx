import styles from "./PillToggleButton.module.css";

function PillToggleButton({ active = false, className = "", ...props }) {
  const classes = [styles.pill, className].filter(Boolean).join(" ");
  return (
    <button type="button" data-active={active} className={classes} {...props} />
  );
}

export { PillToggleButton };
