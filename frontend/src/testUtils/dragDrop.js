import { fireEvent } from "@testing-library/react";

function createDataTransfer(payload) {
  const data = JSON.stringify(payload);
  return {
    data: {},
    types: ["application/tout-sandbox-item"],
    setData(type, value) {
      this.data[type] = value;
    },
    getData(type) {
      if (type === "application/tout-sandbox-item") return data;
      return this.data[type];
    },
    effectAllowed: "copy",
    dropEffect: "copy",
  };
}

export async function simulateSandboxDrop(element, payload) {
  const dt = createDataTransfer(payload);
  fireEvent.dragOver(element, { dataTransfer: dt });
  fireEvent.drop(element, { dataTransfer: dt });
}

export async function simulateWidgetTypeDrop(element, widgetType) {
  const dt = {
    data: {},
    types: ["widget-type"],
    getData(type) {
      return widgetType;
    },
    setData(type, value) {
      this.data[type] = value;
    },
    effectAllowed: "copy",
    dropEffect: "copy",
  };
  fireEvent.dragOver(element, { dataTransfer: dt });
  fireEvent.drop(element, { dataTransfer: dt });
}

export default { simulateSandboxDrop, simulateWidgetTypeDrop };
