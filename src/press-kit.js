const pressKitButton = { text: "EPK", url: "epk.html", buttonType: "link", navKey: "epk" };

export function addPressKitButton(buttons = []) {
  if (buttons.some(button => button?.navKey === "epk")) return buttons;

  const existingIndex = buttons.findIndex(button => /^(?:\.?\/)?epk\.html$/i.test(button?.url || ""));
  if (existingIndex >= 0) {
    return buttons.map((button, index) => index === existingIndex ? { ...button, navKey: "epk" } : button);
  }

  const adminIndex = buttons.findIndex(button =>
    /^(?:\.?\/)?admin\.html$/i.test(button?.url || "") || /^admin$/i.test(button?.text?.trim() || "")
  );
  const insertIndex = adminIndex === -1 ? buttons.length : adminIndex;
  const style = buttons[insertIndex - 1] || buttons[insertIndex];
  return [...buttons.slice(0, insertIndex), { ...style, ...pressKitButton }, ...buttons.slice(insertIndex)];
}

export function withPressKitLink(data) {
  return {
    ...data,
    content: data.content.map(block => {
      if (block?.type !== "HeaderNav") return block;
      const buttons = addPressKitButton(block.props?.buttons);
      return buttons === block.props?.buttons ? block : { ...block, props: { ...block.props, buttons } };
    })
  };
}
