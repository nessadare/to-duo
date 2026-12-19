function buildSandboxMergePlan(item, widgets = []) {
  const typeMap = {
    link: "resource",
    resource: "resource",
    task: "task",
    note: "note",
    mediagrid: "mediagrid",
    calendar: "calendar",
  };

  const targetType = typeMap[item?.type] ?? null;
  const existingWidget =
    item?.type === "note"
      ? null
      : widgets.find((widget) => widget.type === targetType);

  const fallbackTitle = targetType
    ? `${targetType[0].toUpperCase()}${targetType.slice(1)}`
    : "";

  return {
    targetType,
    widget: existingWidget ?? null,
    title: existingWidget?.title ?? fallbackTitle,
  };
}

export { buildSandboxMergePlan };
