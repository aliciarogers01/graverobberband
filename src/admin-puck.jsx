import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Puck } from "@puckeditor/core";
import "@puckeditor/core/puck.css";
import "./admin-workspace.css";
import previewCss from "../styles.css?inline";
import { usePageDraft, createEditorConfig, createEditorOverrides, blockLabel, PublishActions, WorkspaceHeader, WorkspaceHelp } from "./admin-workspace.jsx";
import { puckConfig, createDefaultPuckData, migratePageBackgroundSettings, puckEditorCss } from "./puck-config.jsx";
import { withPressKitLink } from "./press-kit.js";
import { renderPuckHtml, puckPageCss } from "./puck-render-html.js";
import { getPressKitSource, renderPressKitDocument } from "./press-kit-document.js";
import defaultPressKitUrl from "./epk-source.txt?url";


const WORKSPACE_SITE = {"name":"Grave Robber","domain":"graverobberpunk.com"};
const WORKSPACE_TOOLS = [{"id":"pages","label":"Pages"},{"id":"gallery","label":"Gallery media"},{"id":"shows","label":"Show dates"},{"id":"graffiti","label":"Graffiti approvals"},{"id":"templates","label":"Section templates"},{"id":"visitors","label":"Visitors"}];
const editorConfig = createEditorConfig(puckConfig);
const editorOverrides = createEditorOverrides(previewCss, puckEditorCss);

const API_BASE = window.BAND_API_BASE;
const SITE_SLUG = "graverobber";

const PAGE_OPTIONS = [
  { value: "home", label: "Home Page" },
  { value: "shows", label: "Shows Page" },
  { value: "signup", label: "Signup Page" },
  { value: "about", label: "About Page" },
  { value: "merch", label: "Merch Page" },
  { value: "gallery", label: "Gallery Page" },
  { value: "graffiti-wall", label: "Graffiti Wall Page" },
  { value: "epk", label: "Electronic Press Kit Page" },
  { value: "contact", label: "Contact Page" },
  { value: "privacy", label: "Privacy Page" },
  { value: "terms", label: "Terms Page" }
];

function authHeaders(token) {
  return { "Content-Type": "application/json", "Authorization": `Bearer ${token}` };
}

function uploadAuthHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

class AdminEditorErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || "The editor crashed while rendering a saved block." };
  }

  componentDidCatch(error, info) {
    console.error("Puck editor crashed:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="admin-editor-crash-panel">
          <h2>Editor recovery mode</h2>
          <p>{this.state.message}</p>
          <p>A saved section could not be shown. Reload the published page to retry. Page options can prepare a default draft for review; the website changes only when you publish.</p>
        </div>
      );
    }

    return this.props.children;
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function freshDefaultData(pageName) {
  return migratePageBackgroundSettings(createDefaultPuckData(pageName));
}

async function loadDefaultPressKit() {
  const response = await fetch(defaultPressKitUrl);
  if (!response.ok) throw new Error(`Could not load the original press kit (${response.status}).`);
  const pressKitHtml = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await response.arrayBuffer());
  return { root: { props: { title: "Electronic Press Kit", pressKitHtml } }, content: [] };
}

function clampNumber(value, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return min;
  return Math.min(max, Math.max(min, number));
}

function galleryImageDefaults(index = 0, canvasHeight = 920) {
  const xPositions = [5, 37, 69];
  const column = index % xPositions.length;
  const row = Math.floor(index / 3);
  const topPx = 0 + row * 360;
  const normalizedCanvasHeight = parseGalleryCanvasHeight(canvasHeight);

  return {
    x: xPositions[column],
    y: clampNumber((topPx / normalizedCanvasHeight) * 100, 0, 96),
    width: "280px",
    rotation: 0,
    zIndex: index + 1,
    radius: "16px",
    shadow: "0 0 34px rgba(57,255,20,.35)",
    opacity: 100,
    objectFit: "cover"
  };
}

function parseGalleryCanvasHeight(value) {
  const number = Number(String(value || "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(number) && number > 0 ? number : 920;
}

function galleryCanvasHeightFor(images = [], currentHeight = 920) {
  const normalizedHeight = parseGalleryCanvasHeight(currentHeight);
  const rows = Math.max(1, Math.ceil((images || []).length / 2));
  const countHeight = 180 + rows * 420;
  const lowestImageHeight = (images || []).reduce((max, image, index) => {
    const normalized = normalizeGalleryImage(image, index);
    return Math.max(max, (normalized.y / 100) * normalizedHeight + 520);
  }, 0);

  return Math.ceil(Math.max(920, normalizedHeight, countHeight, lowestImageHeight));
}

function compactGalleryImages(images = []) {
  const normalizedImages = (images || []).map(normalizeGalleryImage);
  const rows = Math.max(1, Math.ceil(normalizedImages.length / 3));
  const compactCanvasHeight = Math.max(360, rows * 360);

  return {
    canvasHeight: compactCanvasHeight,
    images: normalizedImages.map((image, index) => {
      const defaults = galleryImageDefaults(index, compactCanvasHeight);

      return normalizeGalleryImage({
        ...image,
        x: defaults.x,
        y: defaults.y
      }, index);
    })
  };
}

function mediaTypeFromUrl(url = "") {
  return /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(String(url)) ? "video" : "image";
}

function normalizeGalleryImage(image = {}, index = 0) {
  const defaults = galleryImageDefaults(index);
  const mediaType = image.mediaType || mediaTypeFromUrl(image.imageUrl);

  return {
    ...image,
    mediaType,
    imageUrl: image.imageUrl || "",
    imageAlt: image.imageAlt || (mediaType === "video" ? "Gallery video" : "Gallery image"),
    caption: image.caption || "",
    x: clampNumber(image.x ?? defaults.x, 0, 100),
    y: clampNumber(image.y ?? defaults.y, 0, 100),
    width: image.width || defaults.width,
    rotation: Number.isFinite(Number(image.rotation)) ? Number(image.rotation) : defaults.rotation,
    zIndex: Number.isFinite(Number(image.zIndex)) ? Number(image.zIndex) : defaults.zIndex,
    radius: image.radius || defaults.radius,
    shadow: image.shadow || defaults.shadow,
    opacity: clampNumber(image.opacity ?? defaults.opacity, 0, 100),
    objectFit: image.objectFit || defaults.objectFit
  };
}

function makeSafeBlockId(type, pageName, index) {
  const safeType = String(type || "block").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `graverobberpunk-${pageName}-${safeType}-${index + 1}`;
}

function AdminApp() {
  const [token, setToken] = useState(localStorage.getItem("adminToken") || "");
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [currentPage, setCurrentPage] = useState("home");
  const { pageData, pageDataRef, setPageData, acceptPageData, markPublished, isDirty, canDiscard } = usePageDraft(() => freshDefaultData("home"));
  const [editorKey, setEditorKey] = useState(0);
  const [activeTool, setActiveTool] = useState("pages");
  const [isLoadingPage, setIsLoadingPage] = useState(false);
  const [pageReady, setPageReady] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const pageLoadRef = useRef(0);
  const [galleryDirty, setGalleryDirty] = useState(false);
  const [galleryLoaded, setGalleryLoaded] = useState(false);
  const [isGallerySaving, setIsGallerySaving] = useState(false);
  const [isGalleryLoading, setIsGalleryLoading] = useState(false);
  const [isGalleryUploading, setIsGalleryUploading] = useState(false);
  const galleryStateRef = useRef(null);
  const galleryRequestRef = useRef(0);
  const [showProvider, setShowProvider] = useState("loading");

  const [shows, setShows] = useState([]);
  const [showStatus, setShowStatus] = useState("");
  const [editingShowId, setEditingShowId] = useState("");
const emptyShowForm = {
  show_date: "",
  end_date: "",
  start_time: "",
  end_time: "",
  venue: "",
  city: "",
  state: "",
  social_urls: [],
  image_url: "",
  notes: ""
};

const [showForm, setShowForm] = useState(emptyShowForm);

  const [galleryImages, setGalleryImages] = useState([]);
  const [galleryStatus, setGalleryStatus] = useState("");
  const [galleryCanvasHeight, setGalleryCanvasHeight] = useState(920);
  galleryStateRef.current = { images: galleryImages, height: galleryCanvasHeight };
  const galleryStageRef = useRef(null);
  const galleryStageViewportRef = useRef(null);
  const galleryPanelRef = useRef(null);
  const galleryDragRef = useRef(null);
  const [graffitiPosts, setGraffitiPosts] = useState([]);
  const [graffitiStatus, setGraffitiStatus] = useState("");
  const [visitorStats, setVisitorStats] = useState({ visitors: 0, date: "" });
  const [visitorStatus, setVisitorStatus] = useState("");

  const [savedBlocks, setSavedBlocks] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(`${SITE_SLUG}-saved-blocks`) || "[]");
    } catch {
      return [];
    }
  });
  const [selectedBlockId, setSelectedBlockId] = useState("");
  const [savedBlockName, setSavedBlockName] = useState("");

  async function login(event) {
    event.preventDefault();
    setStatus("Logging in...");

    const response = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();
    if (!response.ok) {
      setStatus(data.error || "Login failed.");
      return;
    }

    localStorage.setItem("adminToken", data.token);
    setToken(data.token);
    setStatus("");
  }

  function logout() {
    if (isPublishing || isGallerySaving || isGalleryUploading || !canDiscard()) return;
    if (galleryDirty && !confirm("Discard your unsaved gallery changes and log out?")) return;
    localStorage.removeItem("adminToken");
    setToken("");
  }

  async function loadPage(pageName = currentPage) {
    if (isPublishing) return;
    const request = ++pageLoadRef.current;
    setIsLoadingPage(true);
    setStatus(`Loading published ${pageName} page…`);
    try {
      const response = await fetch(`${API_BASE}/visual-pages/${SITE_SLUG}/${pageName}?_=${Date.now()}`);
      if (!response.ok && response.status !== 404) throw new Error(`Server returned ${response.status}`);
      const payload = response.ok ? await response.json() : {};
      let saved = (payload?.page || payload || {}).project_data;
      if (typeof saved === "string") saved = JSON.parse(saved);
      if (request !== pageLoadRef.current) return;
      const hasSavedPage = pageName === "epk"
        ? getPressKitSource(saved) !== undefined
        : Boolean(saved?.content?.length);
      let data;
      if (hasSavedPage) {
        data = pageName === "epk" ? clone(saved) : withPressKitLink(migratePageBackgroundSettings(clone(saved)));
      } else {
        data = pageName === "epk" ? await loadDefaultPressKit() : freshDefaultData(pageName);
      }
      if (request !== pageLoadRef.current) return;
      if (!Array.isArray(data.content) || data.content.some(block => !puckConfig.components[block?.type])) throw new Error("A saved section is not supported by this editor version. No content was removed");
      acceptPageData(data);
      setCurrentPage(pageName);
      setPageReady(true);
      setEditorKey(key => key + 1);
      setSelectedBlockId("");
      setStatus(hasSavedPage ? `Published ${pageName} page loaded. Your edits stay in draft until you publish.` : pageName === "epk" ? "Original press kit HTML loaded." : `No published layout found for ${pageName}. A default draft is ready; the website has not changed.`);
    } catch (error) {
      if (request === pageLoadRef.current) setStatus(`Could not load ${pageName}: ${error.message}. Your existing draft was kept. Try Reload published page.`);
    } finally {
      if (request === pageLoadRef.current) setIsLoadingPage(false);
    }
  }

  async function savePage(data) {
    if (!pageReady || isLoadingPage || isPublishing || isGallerySaving || isGalleryUploading) return;
    const pageName = currentPage;
    const submitted = clone(data);
    const pressKitSource = pageName === "epk" ? getPressKitSource(submitted) : undefined;
    setIsPublishing(true);
    setStatus(`Publishing ${pageName} page…`);
    try {
      const response = await fetch(`${API_BASE}/visual-pages/${SITE_SLUG}/${pageName}`, {
        method: "PUT", headers: authHeaders(token),
        body: JSON.stringify({
          project_data: submitted,
          html: pressKitSource === undefined ? renderPuckHtml(submitted) : renderPressKitDocument(pressKitSource),
          css: pressKitSource === undefined ? puckPageCss() : ""
        })
      });
      if (!response.ok) throw new Error(response.status === 401 ? "Your login expired. Log in again to publish." : `Server returned ${response.status}. Your draft is still here.`);
      markPublished(submitted);
      if (pageName === "gallery" && !galleryDirty) {
        ++galleryRequestRef.current;
        setIsGalleryLoading(false);
        setGalleryImages(extractGalleryImages(submitted));
        setGalleryCanvasHeight(extractGalleryCanvasHeight(submitted));
        setGalleryLoaded(true);
      }
      setStatus(`Published ${pageName}. This page is now live; other pages were kept intact.`);
    } catch (error) {
      setStatus(`Could not publish ${pageName}. ${error.message}`);
    } finally { setIsPublishing(false); }
  }

  async function resetPage() {
    if (!pageReady || isPublishing || isLoadingPage) return;
    if (["privacy", "terms"].includes(currentPage)) {
      setStatus("This page has no bundled default layout. Use Reload published page to restore its saved version.");
      return;
    }
    if (!confirm(`Replace the ${currentPage} draft with its default layout? The live website stays as it is until you publish.`)) return;
    if (currentPage === "epk") setIsLoadingPage(true);
    try {
      const data = currentPage === "epk" ? await loadDefaultPressKit() : freshDefaultData(currentPage);
      setPageData(data);
      setEditorKey(key => key + 1);
      setStatus(`Default ${currentPage} layout is in draft. Publish to use it, or reload the published page to discard it.`);
    } catch (error) {
      setStatus(error.message);
    } finally {
      if (currentPage === "epk") setIsLoadingPage(false);
    }
  }

  function changePage(event) {
    if (isLoadingPage || isPublishing || !canDiscard()) return;
    loadPage(event.target.value);
  }

  function updateShowForm(field, value) {
    setShowForm(form => ({ ...form, [field]: value }));
  }

function addShowSocialUrl() {
  setShowForm(form => ({
    ...form,
    social_urls: [
      ...(form.social_urls || []),
      { label: "Link", url: "" }
    ]
  }));
}

function updateShowSocialUrl(index, field, value) {
  setShowForm(form => ({
    ...form,
    social_urls: (form.social_urls || []).map((item, itemIndex) => (
      itemIndex === index ? { ...item, [field]: value } : item
    ))
  }));
}

function removeShowSocialUrl(index) {
  setShowForm(form => ({
    ...form,
    social_urls: (form.social_urls || []).filter((_, itemIndex) => itemIndex !== index)
  }));
}

  async function uploadAdminImage(file, onUploaded, options = {}) {
    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");

    if (!isImage && !(options.allowVideo && isVideo)) {
      setStatus(options.allowVideo ? "Please choose an image or video file." : "Please choose an image file.");
      return;
    }

    const formData = new FormData();
    formData.append("image", file);

    setStatus(`Uploading ${isVideo ? "video" : "image"}...`);

    const response = await fetch(`${API_BASE}/uploads/${SITE_SLUG}`, {
      method: "POST",
      headers: uploadAuthHeaders(token),
      body: formData
    });

    const data = await response.json();

    if (!response.ok || !data.url) {
      setStatus(data.error || "Media upload failed.");
      return;
    }

    onUploaded(data.url, data.media_type || (isVideo ? "video" : "image"));
    setStatus(`${isVideo ? "Video" : "Image"} uploaded. Save to keep it.`);
  }

  function galleryBlock(images, existingProps = {}, canvasHeight = galleryCanvasHeight) {
    const normalizedImages = (images || []).map(normalizeGalleryImage);
    const height = normalizedImages.length
      ? `${parseGalleryCanvasHeight(canvasHeight)}px`
      : `${galleryCanvasHeightFor(normalizedImages, canvasHeight)}px`;

    return {
      type: "GalleryGrid",
      props: {
        ...existingProps,
        id: "graverobber-gallery-grid-1",
        title: "",
        titleColor: "#ffffff",
        titleFont: "Oswald, sans-serif",
        titleSize: "2.5rem",
        backgroundColor: "transparent",
        textColor: "#ffffff",
        paddingY: 40,
        paddingX: 24,
        layoutMode: "freeform",
        canvasHeight: height,
        columns: 3,
        gap: 18,
        images: normalizedImages
      }
    };
  }

  function dataWithGalleryImages(data, images, canvasHeight = galleryCanvasHeight) {
    const base = clone(data || freshDefaultData("gallery"));
    const content = [...(base.content || [])];
    const index = content.findIndex(block => block.type === "GalleryGrid");
    if (index >= 0) {
      const block = content[index];
      content[index] = { ...block, props: { ...block.props, images: clone(images), canvasHeight: String(parseGalleryCanvasHeight(canvasHeight)) + "px" } };
    } else {
      const block = galleryBlock(images, {}, canvasHeight);
      const footer = content.findIndex(item => /Social|Footer/.test(item.type));
      content.splice(footer < 0 ? content.length : footer, 0, block);
    }
    return { ...base, content };
  }

  function extractGalleryImages(data) {
    const block = (data?.content || []).find(item => item.type === "GalleryGrid");
    return Array.isArray(block?.props?.images) ? clone(block.props.images) : [];
  }

  function extractGalleryCanvasHeight(data) {
    const block = (data?.content || []).find(item => item.type === "GalleryGrid");
    return parseGalleryCanvasHeight(block?.props?.canvasHeight);
  }

  async function loadGalleryImages() {
    if (isGallerySaving || isGalleryLoading || isGalleryUploading) return;
    if (galleryDirty && !confirm("Discard unsaved gallery changes and reload the published gallery?")) return;
    const request = ++galleryRequestRef.current;
    setIsGalleryLoading(true);
    setGalleryStatus("Loading published gallery…");
    try {
      const response = await fetch(`${API_BASE}/visual-pages/${SITE_SLUG}/gallery?_=${Date.now()}`);
      if (!response.ok && response.status !== 404) throw new Error(`Server returned ${response.status}`);
      const payload = response.ok ? await response.json() : {};
      let saved = (payload?.page || payload || {}).project_data;
      if (typeof saved === "string") saved = JSON.parse(saved);
      const data = saved?.content?.length ? saved : freshDefaultData("gallery");
      if (request !== galleryRequestRef.current) return;
      setGalleryImages(extractGalleryImages(data));
      setGalleryCanvasHeight(extractGalleryCanvasHeight(data));
      setGalleryLoaded(true);
      setGalleryDirty(false);
      setGalleryStatus("Published gallery loaded. Media edits stay in draft until you save gallery changes.");
    } catch (error) { setGalleryStatus(`Could not load the gallery. ${error.message}. Existing work was kept.`); }
    finally { if (request === galleryRequestRef.current) setIsGalleryLoading(false); }
  }

  function saveGalleryImages(nextImages, nextCanvasHeight = galleryCanvasHeight, options = {}) {
    if (!galleryLoaded || isGallerySaving || isGalleryLoading || isGalleryUploading) return;
    setGalleryImages(clone(nextImages || []));
    setGalleryCanvasHeight(parseGalleryCanvasHeight(nextCanvasHeight));
    setGalleryDirty(true);
    setGalleryStatus("Gallery draft changed. Choose Save gallery changes to put it on the Gallery page.");
    if (options.scrollToTop) requestAnimationFrame(() => galleryStageViewportRef.current?.scrollTo({ top: 0, behavior: "auto" }));
  }

  async function publishGallery() {
    if (!galleryLoaded || isGallerySaving || isGalleryLoading || isGalleryUploading || isPublishing || !galleryDirty) return;
    if (currentPage === "gallery" && isDirty) {
      setGalleryStatus("The Gallery page has unpublished layout edits in Pages. Publish that layout first, or reload the published page to discard it, then save gallery media.");
      return;
    }
    const submittedImages = clone(galleryStateRef.current.images);
    const submittedHeight = galleryStateRef.current.height;
    setIsGallerySaving(true);
    setGalleryStatus("Saving changes to the Gallery page…");
    try {
      const response = await fetch(`${API_BASE}/visual-pages/${SITE_SLUG}/gallery?_=${Date.now()}`);
      if (!response.ok && response.status !== 404) throw new Error("The existing gallery could not be loaded. Nothing was overwritten.");
      const payload = response.ok ? await response.json() : {};
      let saved = (payload?.page || payload || {}).project_data;
      if (typeof saved === "string") saved = JSON.parse(saved);
      const base = saved?.content?.length ? saved : freshDefaultData("gallery");
      const galleryData = dataWithGalleryImages(base, submittedImages, submittedHeight);
      const result = await fetch(`${API_BASE}/visual-pages/${SITE_SLUG}/gallery`, {
        method: "PUT", headers: authHeaders(token),
        body: JSON.stringify({ project_data: galleryData, html: renderPuckHtml(galleryData), css: puckPageCss() })
      });
      if (!result.ok) throw new Error(result.status === 401 ? "Your login expired. Log in again to save." : `Server returned ${result.status}.`);
      setGalleryDirty(false);
      if (currentPage === "gallery") { acceptPageData(migratePageBackgroundSettings(galleryData)); setEditorKey(key => key + 1); }
      setGalleryStatus("Gallery changes saved. They are now live on the Gallery page.");
    } catch (error) { setGalleryStatus(`Gallery was not saved. ${error.message} Your media draft is still here.`); }
    finally { setIsGallerySaving(false); }
  }

  async function uploadGalleryImages(files) {
    if (!galleryLoaded || isGallerySaving || isGalleryLoading || isGalleryUploading) return;
    setIsGalleryUploading(true);
    try {
    const mediaFiles = Array.from(files || []).filter(file => file.type.startsWith("image/") || file.type.startsWith("video/"));

    if (!mediaFiles.length) {
      setGalleryStatus("Choose one or more image or video files.");
      return;
    }

    setGalleryStatus(`Uploading ${mediaFiles.length} media file(s)...`);

    const uploaded = [];
    const currentCanvasHeight = parseGalleryCanvasHeight(galleryCanvasHeight);

    for (const file of mediaFiles) {
      await uploadAdminImage(file, (url, mediaType) => {
        uploaded.push({
          imageUrl: url,
          mediaType,
          imageAlt: file.name,
          caption: ""
        });
      }, { allowVideo: true });
    }

    if (!uploaded.length) return;

    const insertedRows = Math.max(1, Math.ceil(uploaded.length / 3));
    const insertOffsetPx = insertedRows * 360;
    const nextCanvasHeight = currentCanvasHeight + insertOffsetPx;
    const maxExistingLayer = galleryImages.reduce((max, image, index) => {
      const normalized = normalizeGalleryImage(image, index);
      return Math.max(max, Number(normalized.zIndex) || 0);
    }, 0);
    const uploadedImages = uploaded.map((image, index) => {
      const defaults = galleryImageDefaults(index, nextCanvasHeight);

      return {
        ...image,
        ...defaults,
        y: defaults.y,
        zIndex: maxExistingLayer + uploaded.length - index
      };
    });
    const shiftedExistingImages = galleryImages.map((image, index) => {
      const normalized = normalizeGalleryImage(image, index);
      const currentTopPx = (normalized.y / 100) * currentCanvasHeight;

      return normalizeGalleryImage({
        ...normalized,
        y: ((currentTopPx + insertOffsetPx) / nextCanvasHeight) * 100
      }, index + uploaded.length);
    });
    const nextImages = [...uploadedImages, ...shiftedExistingImages].map(normalizeGalleryImage);
    await saveGalleryImages(nextImages, nextCanvasHeight, { scrollToTop: true });

    } catch (error) { setGalleryStatus(`Upload failed. ${error.message}. Your gallery draft was kept.`); }
    finally { setIsGalleryUploading(false); }
  }

  function updateGalleryImage(index, field, value) {
    const numberFields = ["x", "y", "rotation", "zIndex", "opacity"];
    const nextValue = numberFields.includes(field) ? Number(value) : value;
    saveGalleryImages(galleryImages.map((image, imageIndex) => imageIndex === index ? { ...image, [field]: nextValue } : image));
  }

  function beginGalleryDrag(event, index) {
    const stage = galleryStageRef.current;
    if (!stage) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);

    const stageRect = stage.getBoundingClientRect();
    const itemRect = event.currentTarget.getBoundingClientRect();

    galleryDragRef.current = {
      index,
      pointerId: event.pointerId,
      offsetX: event.clientX - itemRect.left,
      offsetY: event.clientY - itemRect.top,
      stageRect,
      nextImages: clone(galleryImages)
    };
  }

  function dragGalleryImage(event) {
    const drag = galleryDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const x = clampNumber(((event.clientX - drag.offsetX - drag.stageRect.left) / drag.stageRect.width) * 100, 0, 100);
    const y = clampNumber(((event.clientY - drag.offsetY - drag.stageRect.top) / drag.stageRect.height) * 100, 0, 100);

    const nextImages = drag.nextImages.map((image, imageIndex) => (
      imageIndex === drag.index ? { ...image, x, y } : image
    ));

    drag.nextImages = nextImages;
    setGalleryImages(nextImages);
  }

  function endGalleryDrag(event) {
    const drag = galleryDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    event.currentTarget.releasePointerCapture?.(event.pointerId);
    galleryDragRef.current = null;
    saveGalleryImages(drag.nextImages);
  }

  function moveGalleryLayer(index, direction) {
    saveGalleryImages(galleryImages.map((image, imageIndex) => imageIndex === index ? { ...image, zIndex: normalizeGalleryImage(image, imageIndex).zIndex + direction } : image));
  }

  function removeGalleryImage(index) {
    saveGalleryImages(galleryImages.filter((_, imageIndex) => imageIndex !== index));
  }

  function saveSavedBlocks(nextBlocks) {
    setSavedBlocks(nextBlocks);
    localStorage.setItem(`${SITE_SLUG}-saved-blocks`, JSON.stringify(nextBlocks));
  }

function currentPageBlocks() {
  return Array.isArray(pageDataRef.current?.content) ? pageDataRef.current.content : [];
}

  function saveSelectedBlockTemplate() {
    const block = currentPageBlocks().find(item => item.props?.id === selectedBlockId);

    if (!block) {
      alert("Choose a section to save first.");
      return;
    }

    const templateName = savedBlockName.trim() || `${block.type} Template`;

    const nextTemplate = {
      id: `template-${Date.now()}`,
      name: templateName,
      block: {
        type: block.type,
props: {
  ...clone(block.props || {}),
  id: makeSafeBlockId(block.type, currentPage, Date.now())
}
      }
    };

    saveSavedBlocks([...savedBlocks, nextTemplate]);
    setSavedBlockName("");
    setStatus("Template saved in this browser. The public website has not changed.");
  }

function insertSavedBlockTemplate(template) {
  const newBlock = {
    type: template.block.type,
props: {
  ...clone(template.block.props || {}),
  id: makeSafeBlockId(template.block.type, currentPage, Date.now())
}
  };

  setPageData({
    ...pageDataRef.current,
    content: [...currentPageBlocks(), newBlock]
  });

  setEditorKey(key => key + 1);
  setActiveTool("pages");
  setStatus("Template inserted into this page draft. Review it, then publish this page.");
}

  function deleteSavedBlockTemplate(templateId) {
    saveSavedBlocks(savedBlocks.filter(template => template.id !== templateId));
  }

  async function loadShows() {
    try {
      const response = await fetch(`${API_BASE}/shows/${SITE_SLUG}?_=${Date.now()}`);
      const data = await response.json();
      setShows(data.shows || []);
    } catch (error) {
      setShowStatus("Could not load shows.");
    }
  }

async function saveShow(event) {
  event.preventDefault();
  setShowStatus("Saving show...");

  try {
    const url = editingShowId
      ? `${API_BASE}/shows/${SITE_SLUG}/${editingShowId}`
      : `${API_BASE}/shows/${SITE_SLUG}`;

    const response = await fetch(url, {
      method: editingShowId ? "PUT" : "POST",
      headers: authHeaders(token),
      body: JSON.stringify(showForm)
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      setShowStatus(data.error || "Show save failed. Check backend/login.");
      return;
    }

    setShowStatus("Show saved.");
    setEditingShowId("");
setShowForm(emptyShowForm);

    await loadShows();
  } catch (error) {
    console.error("Show save failed:", error);
    setShowStatus(`Show save failed. API_BASE: ${API_BASE}, SITE_SLUG: ${SITE_SLUG}`);
  }
}

function editShow(show) {
  setEditingShowId(show.id);

  setShowForm({
    show_date: String(show.show_date || "").slice(0, 10),
    end_date: String(show.end_date || "").slice(0, 10),
    start_time: show.start_time || "",
    end_time: show.end_time || "",
    venue: show.venue || "",
    city: show.city || "",
    state: show.state || "",
    social_urls: Array.isArray(show.social_urls) ? show.social_urls : [],
    image_url: show.image_url || "",
    notes: show.notes || ""
  });
}

  function cancelShowEdit() {
    setEditingShowId("");
setShowForm(emptyShowForm);
  }

  async function deleteShow(showId) {
    if (!confirm("Delete this show?")) return;

    const response = await fetch(`${API_BASE}/shows/${SITE_SLUG}/${showId}`, {
      method: "DELETE",
      headers: authHeaders(token)
    });

    if (!response.ok) {
      setShowStatus("Show delete failed.");
      return;
    }

    setShowStatus("Show deleted.");
    loadShows();
  }

  async function loadGraffitiPosts() {
    setGraffitiStatus("Loading graffiti submissions...");

    try {
      const response = await fetch(`${API_BASE}/messages/${SITE_SLUG}?_=${Date.now()}`, {
        headers: authHeaders(token)
      });
      const data = await response.json();

      if (!response.ok) {
        setGraffitiStatus(data.error || "Could not load graffiti submissions.");
        return;
      }

      setGraffitiPosts(data.messages || []);
      setGraffitiStatus("");
    } catch (error) {
      setGraffitiStatus("Could not load graffiti submissions.");
    }
  }

  async function updateGraffitiApproval(messageId, approved) {
    setGraffitiStatus(approved ? "Approving submission..." : "Hiding submission...");

    const response = await fetch(`${API_BASE}/messages/${SITE_SLUG}/${messageId}/${approved ? "approve" : "reject"}`, {
      method: "POST",
      headers: authHeaders(token)
    });

    if (!response.ok) {
      setGraffitiStatus("Approval update failed.");
      return;
    }

    await loadGraffitiPosts();
  }

  async function deleteGraffitiPost(messageId) {
    if (!confirm("Delete this graffiti submission?")) return;

    const response = await fetch(`${API_BASE}/messages/${SITE_SLUG}/${messageId}`, {
      method: "DELETE",
      headers: authHeaders(token)
    });

    if (!response.ok) {
      setGraffitiStatus("Delete failed.");
      return;
    }

    await loadGraffitiPosts();
  }

  async function loadVisitorStats() {
    setVisitorStatus("Loading visitor count...");

    try {
      const response = await fetch(`${API_BASE}/visitors/${SITE_SLUG}/today?_=${Date.now()}`, {
        headers: authHeaders(token)
      });
      const data = await response.json();

      if (!response.ok) {
        setVisitorStatus(data.error || "Could not load today's visitor count.");
        return;
      }

      setVisitorStats({
        visitors: Number(data.visitors || 0),
        date: data.date || ""
      });
      setVisitorStatus("");
    } catch (error) {
      setVisitorStatus("Could not load today's visitor count.");
    }
  }

  useEffect(() => {
    if (token) {
      loadPage(currentPage);
      loadShows();
      loadGalleryImages();
      loadGraffitiPosts();
      loadVisitorStats();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!galleryDirty) return;
    const guard = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [galleryDirty]);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch(`${API_BASE}/visual-pages/${SITE_SLUG}/shows`).then(response => {
      if (!response.ok) throw new Error("Shows page could not be read");
      return response.json();
    }).then(payload => {
      if (!cancelled) setShowProvider(/bandsintown|bit-widget/i.test(JSON.stringify(payload)) ? "bandsintown" : "native");
    }).catch(() => { if (!cancelled) setShowProvider("unknown"); });
    return () => { cancelled = true; };
  }, [token]);

  if (!token) {
    return (
      <main className="admin-login-page">
        <form className="admin-card" onSubmit={login}>
          <h1>Grave Robber Admin</h1>
          <label htmlFor="admin-email">Email</label>
          <input id="admin-email" type="email" value={email} onChange={event => setEmail(event.target.value)} required />
          <label htmlFor="admin-password">Password</label>
          <input id="admin-password" type="password" value={password} onChange={event => setPassword(event.target.value)} required />
          <button type="submit">Login</button>
          <p>{status}</p>
        </form>
      </main>
    );
  }

  const pageEditorUnavailable = !pageReady || isLoadingPage || isPublishing || isGallerySaving || isGalleryUploading;

  return (
    <main className="admin-puck-page" data-site={SITE_SLUG}>
      <WorkspaceHeader site={WORKSPACE_SITE} tools={WORKSPACE_TOOLS} activeTool={activeTool} setActiveTool={setActiveTool}
        pageOptions={PAGE_OPTIONS} currentPage={currentPage} onChangePage={changePage}
        onReload={() => { if (canDiscard()) loadPage(currentPage); }} onReset={resetPage} onLogout={logout}
        isDirty={isDirty} busy={isLoadingPage || isPublishing || isGallerySaving || isGalleryUploading} status={status} />
      {(currentPage !== "epk" || activeTool !== "pages") && <WorkspaceHelp tool={activeTool} site={WORKSPACE_SITE} currentPage={currentPage} />}
      <section className="admin-panel admin-visitor-panel" hidden={activeTool !== "visitors"}>
        <div>
          <p className="admin-visitor-label">Today's Home Visitors</p>
          <strong>{visitorStats.visitors}</strong>
          <span>{visitorStats.date || "Today"}</span>
          {visitorStatus && <p className="admin-inline-status">{visitorStatus}</p>}
        </div>
        <button type="button" onClick={loadVisitorStats}>Reload Count</button>
      </section>

      {currentPage === "epk" ? (
        <form className="admin-panel" hidden={activeTool !== "pages"} aria-busy={isLoadingPage || isPublishing}
          onSubmit={event => { event.preventDefault(); savePage(pageData); }}>
          <div className="admin-panel-header">
            <h2>Electronic Press Kit</h2>
            <button type="submit" className="admin-primary" disabled={pageEditorUnavailable}>
              {isPublishing ? "Publishing…" : "Publish Electronic Press Kit"}
            </button>
          </div>
          <label htmlFor="epk-html">EPK HTML</label>
          <textarea id="epk-html" rows={28} wrap="off" spellCheck={false} autoCapitalize="off" autoCorrect="off"
            style={{ fontFamily: "monospace", tabSize: 2 }} disabled={pageEditorUnavailable}
            value={getPressKitSource(pageData) ?? ""}
            onChange={event => {
              const html = event.target.value;
              setPageData(data => ({
                ...data,
                root: { ...data.root, props: { ...data.root.props, pressKitHtml: html } }
              }));
            }} />
        </form>
      ) : <div className="puck-wrapper" hidden={activeTool !== "pages"} aria-busy={isLoadingPage || isPublishing}>
        {(isLoadingPage || isPublishing || isGallerySaving || !pageReady) && <div className="admin-editor-loading">{isPublishing ? "Publishing this page…" : isGallerySaving ? "Saving gallery…" : isLoadingPage ? "Loading page…" : "Use Reload published page to load the editor."}</div>}
        <AdminEditorErrorBoundary key={`boundary-${currentPage}-${editorKey}`}>
<Puck
  key={`${currentPage}-${editorKey}`}
  config={editorConfig}
  overrides={{ ...editorOverrides, headerActions: () => <PublishActions onPublish={savePage} disabled={!pageReady || isLoadingPage || isPublishing || isGallerySaving || isGalleryUploading} isPublishing={isPublishing} pageLabel={PAGE_OPTIONS.find(page => page.value === currentPage)?.label.replace(" Page", "") || currentPage} /> }}
  height="100%"
  data={pageData}
  onChange={setPageData}
  onPublish={savePage}
/>
        </AdminEditorErrorBoundary>
      </div>}

      <section className="admin-panel saved-blocks-panel" hidden={activeTool !== "templates"}>
        <div className="admin-panel-header">
          <h2>Section templates</h2>
        </div>

        <div className="admin-form-row">
          <label htmlFor="template-name">Template name</label>
          <input
            type="text"
            id="template-name"
            value={savedBlockName}
            placeholder="Example: Homepage social links"
            onChange={event => setSavedBlockName(event.target.value)}
          />
        </div>

        <div className="admin-form-row">
          <label htmlFor="template-section">Section from this page</label>
          <select id="template-section" value={selectedBlockId} onChange={event => setSelectedBlockId(event.target.value)}>
            <option value="">Choose a section…</option>
            {currentPageBlocks().map((block, index) => (
              <option key={block.props?.id || index} value={block.props?.id || ""}>
                {index + 1}. {blockLabel(block)}
              </option>
            ))}
          </select>
        </div>

        <button type="button" onClick={saveSelectedBlockTemplate}>
          Save section as template
        </button>

        <div className="admin-list saved-template-list">
          {savedBlocks.length ? savedBlocks.map(template => (
            <article className="admin-list-item saved-template-item" key={template.id}>
              <strong>{template.name}</strong>
              <small>{blockLabel(template.block)}</small>

              <div className="admin-item-actions">
                <button type="button" onClick={() => insertSavedBlockTemplate(template)}>
                  Insert into this page draft
                </button>
                <button type="button" className="danger" onClick={() => deleteSavedBlockTemplate(template.id)}>
                  Delete
                </button>
              </div>
            </article>
          )) : <p>No saved blocks yet.</p>}
        </div>
      </section>

      <section className="admin-management-grid" hidden={["pages", "templates", "visitors"].includes(activeTool)}>
        <div className="admin-panel" hidden={activeTool !== "shows" || showProvider === "native"}><h2>{showProvider === "bandsintown" ? "Dates and tickets come from Bandsintown" : "Checking the Shows page source"}</h2><p>{showProvider === "bandsintown" ? "Use your band’s Bandsintown artist account to add or change dates. Use Pages to change the surrounding Shows page layout." : "The show source could not be confirmed yet. Reload the admin page to try again; no dates have been changed."}</p><a href="https://graverobberpunk.com/shows.html" target="_blank" rel="noreferrer">View live Shows page ↗</a></div>
        <div className="admin-panel admin-shows-panel" hidden={activeTool !== "shows" || showProvider !== "native"}>
          <div className="admin-panel-header">
            <h2>Add / Edit / Remove Shows</h2>
            <button type="button" onClick={loadShows}>Reload Shows</button>
          </div>

          <form className="admin-form-grid" onSubmit={saveShow}>
            <label>Show date<input
              type="date"
              value={showForm.show_date}
              onChange={event => updateShowForm("show_date", event.target.value)}
              required
            /></label>
            <label>Venue<input
              type="text"
              placeholder="Venue"
              value={showForm.venue}
              onChange={event => updateShowForm("venue", event.target.value)}
              required
            /></label>
            <label>City<input
              type="text"
              placeholder="City"
              value={showForm.city}
              onChange={event => updateShowForm("city", event.target.value)}
            /></label>
            <label>State<input
              type="text"
              placeholder="State"
              value={showForm.state}
              onChange={event => updateShowForm("state", event.target.value)}
            /></label>
<label>End date (optional)<input
  type="date"
  value={showForm.end_date}
  onChange={event => updateShowForm("end_date", event.target.value)}
/></label>

<label>Start time<input
  type="time"
  value={showForm.start_time}
  onChange={event => updateShowForm("start_time", event.target.value)}
/></label>

<label>End time (optional)<input
  type="time"
  value={showForm.end_time}
  onChange={event => updateShowForm("end_time", event.target.value)}
/></label>

<div className="admin-upload-row">
  <label>Show Social Links</label>

  {(showForm.social_urls || []).map((item, index) => (
    <div className="admin-social-url-row" key={index}>
      <label>Link label<input
        type="text"
        placeholder="Label"
        value={item.label || ""}
        onChange={event => updateShowSocialUrl(index, "label", event.target.value)}
      /></label>

      <label>Event or ticket URL<input
        type="url"
        placeholder="URL"
        value={item.url || ""}
        onChange={event => updateShowSocialUrl(index, "url", event.target.value)}
      /></label>

      <button
        type="button"
        className="danger"
        onClick={() => removeShowSocialUrl(index)}
      >
        Remove Link
      </button>
    </div>
  ))}

  <button type="button" onClick={addShowSocialUrl}>
    Add Social Link
  </button>
</div>
            <div className="admin-upload-row">
              <label>Show Photo</label>
              {showForm.image_url && <img src={showForm.image_url} alt="Show" className="admin-upload-preview" />}
              <input
                type="file"
                accept="image/*"
                onChange={event => uploadAdminImage(event.target.files?.[0], url => updateShowForm("image_url", url))}
              />
              {showForm.image_url && (
                <button type="button" className="secondary" onClick={() => updateShowForm("image_url", "")}>
                  Remove Show Photo
                </button>
              )}
            </div>
            <label>Show notes<textarea
              placeholder="Notes"
              value={showForm.notes}
              onChange={event => updateShowForm("notes", event.target.value)}
            /></label>
            <div className="admin-form-actions">
              <button type="submit">{editingShowId ? "Update Show" : "Add Show"}</button>
              {editingShowId && <button type="button" className="secondary" onClick={cancelShowEdit}>Cancel Edit</button>}
            </div>
          </form>

          {showStatus && <p className="admin-inline-status">{showStatus}</p>}

          <div className="admin-list">
            {shows.length ? shows.map(show => (
              <article className="admin-list-item" key={show.id}>
                <strong>{String(show.show_date || "").slice(0, 10)}</strong>
                <span>{show.venue}</span>
                <small>{show.city} {show.state}</small>
                {show.image_url && <img src={show.image_url} alt={show.venue || "Show"} className="admin-list-image" />}
                {show.notes && <p>{show.notes}</p>}
                <div className="admin-item-actions">
                  <button type="button" onClick={() => editShow(show)}>Edit</button>
                  <button type="button" className="danger" onClick={() => deleteShow(show.id)}>Delete</button>
                </div>
              </article>
            )) : <p>No shows yet.</p>}
          </div>
        </div>

        <div className="admin-panel admin-gallery-panel" ref={galleryPanelRef} hidden={activeTool !== "gallery"} aria-busy={isGallerySaving || isGalleryLoading || isGalleryUploading} data-progress={isGalleryUploading ? "Uploading media…" : isGalleryLoading ? "Loading gallery…" : "Saving gallery…"}>
          <div className="admin-panel-header">
            <h2>Gallery media</h2>
            <button type="button" onClick={loadGalleryImages} disabled={isGallerySaving || isGalleryLoading || isGalleryUploading}>Reload published gallery</button>
          </div>

          <div className="admin-upload-row">
            <label>Upload images or videos to the gallery draft</label>
            <small>Files upload immediately. They appear on the public Gallery page only after you save gallery changes.</small>
            <input
              type="file"
              accept="image/*,video/*"
              multiple
              disabled={!galleryLoaded || isGallerySaving || isGalleryLoading || isGalleryUploading}
              onChange={event => uploadGalleryImages(event.target.files)}
            />
          </div>

          <div className="admin-gallery-savebar"><span>{galleryDirty ? "Unsaved gallery changes" : "No unsaved gallery changes"} · Destination: Gallery page</span><button type="button" className="admin-primary" disabled={!galleryLoaded || !galleryDirty || isGallerySaving || isGalleryLoading || isGalleryUploading || isPublishing} onClick={publishGallery}>{isGallerySaving ? "Saving…" : "Save gallery changes"}</button></div>
          {galleryStatus && <p className="admin-inline-status" role="status">{galleryStatus}</p>}

          <div className="admin-gallery-stage-viewport" ref={galleryStageViewportRef}>
            <div
              className="admin-gallery-stage"
              ref={galleryStageRef}
              aria-label="Drag gallery items to place them on the Gallery page"
              style={{ minHeight: `${galleryCanvasHeight}px` }}
            >
              {galleryImages.length ? galleryImages.map((image, index) => {
                const normalized = normalizeGalleryImage(image, index);
                if (!normalized.imageUrl) return null;
                return normalized.mediaType === "video" ? (
                  <video
                    key={`${normalized.imageUrl}-preview-${index}`}
                    src={normalized.imageUrl}
                    className="admin-gallery-stage-image"
                    style={{
                      left: `${normalized.x}%`,
                      top: `${normalized.y}%`,
                      width: normalized.width,
                      transform: `rotate(${normalized.rotation}deg)`,
                      zIndex: normalized.zIndex,
                      borderRadius: normalized.radius,
                      boxShadow: normalized.shadow,
                      opacity: normalized.opacity / 100,
                      objectFit: normalized.objectFit
                    }}
                    muted
                    playsInline
                    preload="metadata"
                    onPointerDown={event => beginGalleryDrag(event, index)}
                    onPointerMove={dragGalleryImage}
                    onPointerUp={endGalleryDrag}
                    onPointerCancel={endGalleryDrag}
                  />
                ) : (
                  <img
                    key={`${normalized.imageUrl}-preview-${index}`}
                    src={normalized.imageUrl}
                    alt={normalized.imageAlt || "Gallery preview"}
                    className="admin-gallery-stage-image"
                    style={{
                      left: `${normalized.x}%`,
                      top: `${normalized.y}%`,
                      width: normalized.width,
                      transform: `rotate(${normalized.rotation}deg)`,
                      zIndex: normalized.zIndex,
                      borderRadius: normalized.radius,
                      boxShadow: normalized.shadow,
                      opacity: normalized.opacity / 100,
                      objectFit: normalized.objectFit
                    }}
                    onPointerDown={event => beginGalleryDrag(event, index)}
                    onPointerMove={dragGalleryImage}
                    onPointerUp={endGalleryDrag}
                    onPointerCancel={endGalleryDrag}
                  />
                );
              }) : <p>Gallery images and videos will appear here. Upload media, then drag it into place.</p>}
            </div>
          </div>

          <div className="admin-list admin-gallery-editor-list">
            {galleryImages.length ? galleryImages.map((image, index) => (
              <details className="admin-list-item admin-gallery-editor-item" key={`${image.imageUrl}-${index}`}>
                <summary>{normalizeGalleryImage(image, index).mediaType === "video" ? <video src={image.imageUrl} muted preload="metadata" /> : <img src={image.imageUrl} alt="" loading="lazy" />}<span>{index + 1}. {image.caption || image.imageAlt || "Gallery media"}</span></summary>
                {image.imageUrl && (
                  normalizeGalleryImage(image, index).mediaType === "video" ? (
                    <video src={image.imageUrl} className="admin-list-image" controls preload="metadata" />
                  ) : (
                    <img src={image.imageUrl} alt={image.imageAlt || "Gallery"} className="admin-list-image" />
                  )
                )}

                <select
                  value={normalizeGalleryImage(image, index).mediaType}
                  onChange={event => updateGalleryImage(index, "mediaType", event.target.value)}
                >
                  <option value="image">Image</option>
                  <option value="video">Video</option>
                </select>

                <label className="admin-gallery-field">Description for accessibility<input
                  type="text"
                  placeholder="Alt text"
                  value={image.imageAlt || ""}
                  onChange={event => updateGalleryImage(index, "imageAlt", event.target.value)}
                /></label>

                <label className="admin-gallery-field">Caption shown with this media<input
                  type="text"
                  placeholder="Caption"
                  value={image.caption || ""}
                  onChange={event => updateGalleryImage(index, "caption", event.target.value)}
                /></label>

                <details className="admin-gallery-appearance">
                  <summary>Design and placement</summary>

                <div className="admin-gallery-control-grid admin-gallery-appearance-grid">
                  <label>
                    Width
                    <input
                      type="text"
                      value={normalizeGalleryImage(image, index).width}
                      onChange={event => updateGalleryImage(index, "width", event.target.value)}
                    />
                  </label>

                  <label>
                    Rotation
                    <input
                      type="number"
                      value={normalizeGalleryImage(image, index).rotation}
                      onChange={event => updateGalleryImage(index, "rotation", event.target.value)}
                    />
                  </label>

                  <label>
                    Radius
                    <input
                      type="text"
                      value={normalizeGalleryImage(image, index).radius}
                      onChange={event => updateGalleryImage(index, "radius", event.target.value)}
                    />
                  </label>

                  <label>
                    Opacity
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={normalizeGalleryImage(image, index).opacity}
                      onChange={event => updateGalleryImage(index, "opacity", event.target.value)}
                    />
                  </label>

                  <label>
                    Fit
                    <select
                      value={normalizeGalleryImage(image, index).objectFit}
                      onChange={event => updateGalleryImage(index, "objectFit", event.target.value)}
                    >
                      <option value="cover">Cover</option>
                      <option value="contain">Contain</option>
                      <option value="fill">Stretch</option>
                    </select>
                  </label>
                </div>

                <label className="admin-gallery-shadow-field">
                  Glow / Shadow
                  <input
                    type="text"
                    value={normalizeGalleryImage(image, index).shadow}
                    onChange={event => updateGalleryImage(index, "shadow", event.target.value)}
                  />
                </label>
                </details>

                <div className="admin-item-actions">
                  <button type="button" onClick={() => moveGalleryLayer(index, 1)}>Bring Forward</button>
                  <button type="button" onClick={() => moveGalleryLayer(index, -1)}>Send Back</button>
                  <button type="button" className="danger" onClick={() => removeGalleryImage(index)}>Remove Media</button>
                </div>
              </details>
            )) : <p>No gallery images yet.</p>}
          </div>
        </div>

        <div className="admin-panel" hidden={activeTool !== "graffiti"}>
          <div className="admin-panel-header">
            <h2>Graffiti wall approvals</h2>
            <button type="button" onClick={loadGraffitiPosts}>Reload Submissions</button>
          </div>

          {graffitiStatus && <p className="admin-inline-status">{graffitiStatus}</p>}

          <div className="admin-list">
            {graffitiPosts.length ? graffitiPosts.map(post => (
              <article className="admin-list-item" key={post.id}>
                <strong>{post.fan_name || "Anonymous"}</strong>
                <small>{post.is_approved ? "Approved" : "Pending approval"}</small>
                {post.message && <p>{post.message}</p>}
                {post.fan_image_url && <img src={post.fan_image_url} alt="Fan submission" className="admin-list-image" />}
                {post.fan_art_url && <img src={post.fan_art_url} alt="Fan art submission" className="admin-list-image" />}

                <div className="admin-item-actions">
                  {!post.is_approved && (
                    <button type="button" onClick={() => updateGraffitiApproval(post.id, true)}>
                      Approve
                    </button>
                  )}
                  {post.is_approved && (
                    <button type="button" className="secondary" onClick={() => updateGraffitiApproval(post.id, false)}>
                      Hide
                    </button>
                  )}
                  <button type="button" className="danger" onClick={() => deleteGraffitiPost(post.id)}>
                    Delete
                  </button>
                </div>
              </article>
            )) : <p>No graffiti submissions yet.</p>}
          </div>
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById("admin-root")).render(<AdminApp />);
