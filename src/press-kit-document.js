export function getPressKitSource(data) {
  const html = data?.root?.props?.pressKitHtml;
  return typeof html === "string" ? html : undefined;
}

export function renderPressKitDocument(html) {
  // Keep the supplied iframe markup inert on the public page.
  return html.replace(
    /<iframe\b(?=[^>]*\ssrc\s*=\s*["']https:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\/)[^>]*>[\s\S]*?<\/iframe\s*>/gi,
    frame => `<template>${frame}</template>`
  );
}
