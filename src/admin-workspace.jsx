import React, { useCallback, useEffect, useRef, useState } from "react";
import { createUsePuck } from "@puckeditor/core";

const useEditor = createUsePuck();

// This module is imported only by admin-puck.jsx. It never changes public renderers or page data.
export function dataSignature(value) {
  return JSON.stringify(value, (_, item) => item && typeof item === "object" && !Array.isArray(item)
    ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]])) : item);
}

export function usePageDraft(initialData) {
  const [pageData, setState] = useState(initialData);
  const pageDataRef = useRef(pageData);
  const baseline = useRef(dataSignature(pageData));
  const [isDirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  const updateDirty = value => { dirtyRef.current = value; setDirty(value); };
  const setPageData = useCallback(next => {
    const data = typeof next === "function" ? next(pageDataRef.current) : next;
    pageDataRef.current = data;
    setState(data);
    updateDirty(dataSignature(data) !== baseline.current);
  }, []);
  const acceptPageData = useCallback(data => {
    baseline.current = dataSignature(data);
    pageDataRef.current = data;
    setState(data);
    updateDirty(false);
  }, []);
  const markPublished = useCallback(data => {
    baseline.current = dataSignature(data);
    updateDirty(dataSignature(pageDataRef.current) !== baseline.current);
  }, []);
  const canDiscard = useCallback(() => !dirtyRef.current || window.confirm(
    "This page has unpublished changes. Discard them and continue? The published website will stay as it is."
  ), []);
  useEffect(() => {
    if (!isDirty) return;
    const guard = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [isDirty]);
  return { pageData, pageDataRef, setPageData, acceptPageData, markPublished, isDirty, canDiscard };
}

const labels = {
  Driver8SongScroll: "Songs we play", Driver8MainHero: "Main logo and introduction",
  Driver8BandPhoto: "Band photo", Driver8Buttons: "Main page buttons",
  WeirdScienceBandScroll: "Bands we cover", WeirdScienceLogoHero: "Main logo and introduction",
  WeirdScienceJoinSection: "Newsletter invitation and page links",
  WeirdScienceHomeGrid: "Introduction and signup columns", WeirdScienceSocialFooter: "Social links footer",
  WelcomeHorrorMessage: "Welcome popup", GraveRobberHero: "Main image and introduction",
  GraveRobberLogo: "Stacked band logo", GraveRobberSocial: "Social and merch links",
  HeaderNav: "Navigation bar", SongScroll: "Scrolling song list", Hero: "Text and image section",
  TextBlock: "Text section", ImageBlock: "Image", ButtonRow: "Buttons and links",
  SocialIcons: "Social icons", Columns: "Columns and cards", NewsletterPopup: "Newsletter popup",
  PopupCardGrid: "Cards with popups", GalleryGrid: "Photo and video gallery", GraffitiWall: "Fan graffiti wall",
  Spacer: "Empty space", SignupForm: "Mailing list form", ContactForm: "Contact form", Embed: "Custom code / embedded widget"
};

export function blockLabel(block) {
  const label = labels[block?.type] || block?.type || "Section";
  const text = block?.props?.title || block?.props?.imageAlt || block?.props?.subtitle;
  return text ? `${label} — ${String(text).slice(0, 70)}` : label;
}

export function fieldGroup(name) {
  if (/html|custom.*css|customFontUrl/i.test(name)) return "code";
  if (/^(showTiming|showOnce|delayMs|showWhileEditing|triggerDistance|exitTriggerDistance|storageKey)$/.test(name)) return "behavior";
  if (/color|font|size|weight|shadow|opacity|radius|border|gradient|glow|background|decoration|textTransform|letterSpacing|lineHeight|effect/i.test(name)) return "appearance";
  if (/padding|margin|width|height|gap|columns|align|placement|layout|rotation|objectFit|zIndex|^x$|^y$|spacing/i.test(name)) return "layout";
  return "content";
}

const friendlyLabels = {
  title: "Heading", body: "Main text", eyebrow: "Small text above heading", subtitle: "Subtitle",
  imageAlt: "Image description (accessibility)", caption: "Caption below media", url: "Destination link",
  imageUrl: "Image", html: "Embedded HTML / widget code", paddingY: "Space above and below (px)",
  paddingX: "Space on the left and right (px)", x: "Horizontal position (%)", y: "Vertical position (%)",
  zIndex: "Layer order (higher is in front)", radius: "Corner rounding", objectFit: "How the image fits",
  showWhileEditing: "Show popup in editor preview", delayMs: "Popup delay (milliseconds)",
  customFontUrl: "External font stylesheet URL", customBackgroundCss: "Custom background CSS"
};

function decorateFields(fields = {}, isRoot = false) {
  return Object.fromEntries(Object.entries(fields).map(([name, field]) => {
    const label = isRoot && name === "title" ? "Editor page name" : friendlyLabels[name] || field.label || name;
    const next = { ...field, label };
    if (name === "backgroundSettingsMigration") return [name, { ...field, visible: false }];
    if (field.arrayFields) next.arrayFields = decorateFields(field.arrayFields);
    if (field.objectFields) next.objectFields = decorateFields(field.objectFields);
    if (field.type === "custom") {
      next.render = props => <div className="admin-labelled-custom"><span>{label}</span>{field.render(props)}</div>;
    }
    return [name, next];
  }).sort(([a], [b]) => (fieldGroup(a) === "content" ? 0 : 1) - (fieldGroup(b) === "content" ? 0 : 1)));
}

export function createEditorConfig(config) {
  const components = Object.fromEntries(Object.entries(config.components).map(([name, component]) => [name, {
    ...component, label: labels[name] || component.label, fields: decorateFields(component.fields)
  }]));
  const names = Object.keys(components);
  const special = names.filter(name => /^(Driver8|WeirdScience|GraveRobber|WelcomeHorror)/.test(name));
  const basics = names.filter(name => ["HeaderNav", "Hero", "TextBlock", "ImageBlock", "ButtonRow", "SocialIcons"].includes(name));
  const features = names.filter(name => !special.includes(name) && !basics.includes(name) && !["Spacer", "Embed", "Columns"].includes(name));
  return {
    ...config,
    root: { ...config.root, fields: decorateFields(config.root?.fields, true) }, components,
    categories: {
      brand: { title: "Your band's sections", components: special, defaultExpanded: true },
      basics: { title: "Text, images and links", components: basics, defaultExpanded: false },
      features: { title: "Galleries, forms and popups", components: features, defaultExpanded: false },
      advanced: { title: "Layout and custom code", components: names.filter(name => ["Columns", "Spacer", "Embed"].includes(name)), defaultExpanded: false }
    }
  };
}

const groupInfo = {
  content: ["Content", "Words, images and destinations visitors see."],
  layout: ["Layout and spacing", "Changes the position, size and spacing of this section."],
  appearance: ["Colors, fonts and effects", "Design controls. Existing values are kept unless you edit them."],
  behavior: ["Popup behavior", "Controls when a popup appears to visitors."],
  code: ["Advanced: custom code", "Embedded forms and widgets may be managed by another service."]
};

function FieldGroups({ children }) {
  const selectedId = useEditor(state => state.selectedItem?.props?.id || "page");
  const groups = Object.fromEntries(Object.keys(groupInfo).map(key => [key, []]));
  React.Children.forEach(children, child => {
    if (React.isValidElement(child) && child.props.fieldName !== "backgroundSettingsMigration") groups[fieldGroup(child.props.fieldName || "")].push(child);
  });
  return <div className="admin-field-groups" key={selectedId}>
    <p className="admin-field-note">{selectedId !== "page" ? "Editing this section on the selected page." : "Page settings. Select a section in the preview or Outline to edit its content."} Changes go live when you publish this page.</p>
    {Object.entries(groups).filter(([, fields]) => fields.length).map(([key, fields]) => <details className="admin-field-group" key={key} open={key === "content"}>
      <summary>{groupInfo[key][0]} <span>{fields.length}</span></summary>
      <p className="admin-field-note">{groupInfo[key][1]}</p>
      {fields.map(field => <div className="admin-field-entry" key={field.key}>{field}
        {/buttons|links|items|cards|images/i.test(field.props.fieldName || "") && <p className="admin-field-help">Open an item to edit it. Its text and destination come before its design settings.</p>}
      </div>)}
    </details>)}
  </div>;
}

export function createEditorOverrides(previewCss, editorCss) {
  return {
    fields: FieldGroups,
    iframe: function SitePreview({ children }) {
      return <><style>{previewCss}</style><style>{editorCss}</style>{children}</>;
    }
  };
}

export function PublishActions({ onPublish, disabled, isPublishing, pageLabel }) {
  const data = useEditor(state => state.appState.data);
  return <div className="admin-publish-actions">
    <button type="button" className="admin-primary" disabled={disabled} onClick={() => onPublish(data)}>{isPublishing ? "Publishing…" : `Publish ${pageLabel}`}</button>
  </div>;
}

export function WorkspaceHeader({ site, tools, activeTool, setActiveTool, pageOptions, currentPage, onChangePage, onReload, onReset, onLogout, isDirty, busy, status }) {
  const pageLabel = pageOptions.find(page => page.value === currentPage)?.label || currentPage;
  const destination = ({ gallery: "gallery", shows: "shows", graffiti: "graffiti-wall", visitors: "home" })[activeTool] || currentPage;
  const destinationLabel = pageOptions.find(page => page.value === destination)?.label.replace(" Page", "") || destination;
  return <>
    <header className="admin-toolbar">
      <div><p className="admin-eyebrow">Website management</p><h1>{site.name}</h1><p className="admin-draft-badge">{isDirty ? "● Page draft has unpublished changes" : "✓ No unpublished page changes"}</p></div>
      <div className="admin-toolbar-actions">
        <a href={`https://${site.domain}/${destination === "home" ? "index" : destination}.html`} target="_blank" rel="noreferrer">View live {destinationLabel} ↗</a>
        <button type="button" onClick={onLogout} disabled={busy}>Log out</button>
      </div>
    </header>
    <nav className="admin-workspace-nav" aria-label="Admin work areas">{tools.map(tool => <button type="button" key={tool.id} aria-current={activeTool === tool.id ? "page" : undefined} onClick={() => setActiveTool(tool.id)}>{tool.label}</button>)}</nav>
    {(activeTool === "pages" || activeTool === "templates") && <div className="admin-page-controls">
      <label>Page to edit<select value={currentPage} onChange={onChangePage} disabled={busy}>{pageOptions.map(page => <option key={page.value} value={page.value}>{page.label}</option>)}</select></label>
      <div className="admin-page-controls-actions"><button type="button" onClick={onReload} disabled={busy}>Reload published page</button><details className="admin-reset-menu"><summary>Page options</summary><button type="button" className="danger" onClick={onReset} disabled={busy}>Use default layout in draft</button><p>This only replaces your draft. Publish to change the website.</p></details></div>
    </div>}
    {status && ["pages", "templates"].includes(activeTool) && <p role="status" className="admin-workspace-status">{status}</p>}
  </>;
}

export function WorkspaceHelp({ tool, site, currentPage }) {
  const descriptions = {
    pages: ["Edit page content", `You are editing ${currentPage === "home" ? "Home" : currentPage}. Select an existing section in the preview or Outline. Publish saves only this page.`],
    templates: ["Reusable section templates", "Save a copy of a section from the selected page. Templates are stored in this browser only. Inserting creates an unpublished page edit."],
    gallery: ["Gallery photos and videos", "These controls update only the Gallery page. Upload media, drag it into place, then choose Save gallery changes. Other pages are kept intact."],
    shows: ["Manage show dates", site.name === "Driver 8" ? "Adding or updating a show saves it immediately to this band's Shows page. This is separate from publishing the page layout." : "The panel below identifies where this band's show dates are managed. Use Pages to edit the surrounding Shows page layout."],
    messages: ["Fan chat replies", "Save Reply makes your response visible in this band's fan chat. It does not change the page layout."],
    graffiti: ["Graffiti wall submissions", "Approve shows a submission on the public Graffiti Wall; Hide removes it from public view. These actions apply immediately."],
    visitors: ["Visitor overview", "A read-only count of today's Home page visits. Reload updates the count shown here."]
  };
  const [title, text] = descriptions[tool] || descriptions.pages;
  return <div className="admin-workspace-help"><div><h2>{title}</h2><p>{text}</p></div>{tool === "pages" && <details><summary>How to use this editor</summary><ol><li>Choose a page above.</li><li>Use Outline to select an existing section. Use Blocks to add a new one.</li><li>Edit words and links under Content. Expand design groups only when needed.</li><li>Check the phone and desktop preview sizes, then publish this page.</li></ol><p>Embedded forms and third-party widgets may look different in the editor. Use View live page to see their public behavior.</p>{site.name === "Weird Science" && <p>Show dates come from Bandsintown. Edit dates there; the Shows page editor controls the surrounding page.</p>}</details>}</div>;
}
