import "../api-config.js";
import { getPressKitSource, renderPressKitDocument } from "./press-kit-document.js";

const SITE_SLUG = "graverobber";

async function loadPublishedPressKit() {
  try {
    const response = await fetch(`${window.BAND_API_BASE}/visual-pages/${SITE_SLUG}/epk`, { cache: "no-store" });
    if (!response.ok) return;

    const payload = await response.json();
    let data = (payload?.page || payload)?.project_data;
    if (typeof data === "string") data = JSON.parse(data);
    const source = getPressKitSource(data);
    if (source === undefined) return;

    document.open();
    document.write(renderPressKitDocument(source));
    document.close();

    if (location.hash) {
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) requestAnimationFrame(() => target.scrollIntoView());
    }
  } catch (error) {
    console.warn("Could not load the published press kit.", error);
  }
}

loadPublishedPressKit();
