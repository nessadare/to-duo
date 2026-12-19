import styles from "./IconActionButton.module.css";

function IconActionButton({
  className = "",
  destructive = false,
  children,
  ...props
}) {
  const classes = [
    styles.button,
    destructive ? styles.destructive : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button type="button" className={classes} {...props}>
      {children}
    </button>
  );
}

export { IconActionButton };
