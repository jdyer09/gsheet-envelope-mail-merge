/* Envelope Merge — everything runs in this browser tab. No network requests. */
(() => {
  "use strict";

  // ---------------------------------------------------------------- constants
  const SIZES = [ // inches, long edge first (envelopes print landscape)
    { id: "A2",   label: "A2 — 4⅜ × 5¾ (for 4¼×5½ cards)",   w: 5.75,  h: 4.375 },
    { id: "A6",   label: "A6 — 4¾ × 6½ (for 4×6 cards)",      w: 6.5,   h: 4.75 },
    { id: "A7",   label: "A7 — 5¼ × 7¼ (for 5×7 cards)",      w: 7.25,  h: 5.25 },
    { id: "A9",   label: "A9 — 5¾ × 8¾ (for 5½×8½ cards)",    w: 8.75,  h: 5.75 },
    { id: "N9",   label: "#9 — 3⅞ × 8⅞ (reply envelope)",     w: 8.875, h: 3.875 },
    { id: "N10",  label: "#10 — 4⅛ × 9½ (business letter)",   w: 9.5,   h: 4.125 },
    { id: "B6x9", label: "6 × 9 booklet",                      w: 9,     h: 6 },
    { id: "C9x12",label: "9 × 12 catalog",                     w: 12,    h: 9 },
    { id: "C6",   label: "C6 — 114 × 162 mm",                  w: 162 / 25.4, h: 114 / 25.4 },
    { id: "C5",   label: "C5 — 162 × 229 mm",                  w: 229 / 25.4, h: 162 / 25.4 },
    { id: "DL",   label: "DL — 110 × 220 mm",                  w: 220 / 25.4, h: 110 / 25.4 },
    { id: "custom", label: "Custom…" },
  ];

  const FONTS = [ // CSS stacks; the first installed one wins
    ["Helvetica / Arial", '"Helvetica Neue", Helvetica, Arial, sans-serif'],
    ["Avenir", '"Avenir Next", Avenir, "Segoe UI", sans-serif'],
    ["Futura", 'Futura, "Century Gothic", sans-serif'],
    ["Gill Sans", '"Gill Sans", "Gill Sans MT", Calibri, sans-serif'],
    ["Optima", 'Optima, Candara, sans-serif'],
    ["Georgia", 'Georgia, serif'],
    ["Baskerville", 'Baskerville, "Baskerville Old Face", Georgia, serif'],
    ["Garamond", '"EB Garamond", Garamond, "Apple Garamond", Georgia, serif'],
    ["Palatino", 'Palatino, "Palatino Linotype", "Book Antiqua", serif'],
    ["Times", '"Times New Roman", Times, serif'],
    ["Didot", 'Didot, "Bodoni 72", "Bodoni MT", serif'],
    ["American Typewriter", '"American Typewriter", "Courier New", monospace'],
    ["Courier", '"Courier New", Courier, monospace'],
    ["Snell Roundhand (script)", '"Snell Roundhand", "Segoe Script", cursive'],
    ["Custom…", "custom"],
  ];

  // Header aliases (compared after lowercasing and removing non-letters/digits)
  const FIELDS = [
    { key: "name",    label: "Name",      aliases: ["name", "fullname", "recipient", "recipientname", "addressee", "to", "names"] },
    { key: "first",   label: "First name", aliases: ["first", "firstname", "givenname", "fname"] },
    { key: "last",    label: "Last name", aliases: ["last", "lastname", "surname", "familyname", "lname"] },
    { key: "company", label: "Company",   aliases: ["company", "organization", "organisation", "business", "org"] },
    { key: "addr1",   label: "Address 1", aliases: ["address1", "address", "street", "streetaddress", "addressline1", "line1", "address01", "street1", "mailingaddress"] },
    { key: "addr2",   label: "Address 2", aliases: ["address2", "addressline2", "line2", "apt", "apartment", "suite", "unit", "street2", "address02"] },
    { key: "city",    label: "City",      aliases: ["city", "town", "municipality", "locality"] },
    { key: "state",   label: "State / Prov.", aliases: ["state", "province", "prov", "stateprovince", "provincestate", "region", "st", "stateorprovince"] },
    { key: "zip",     label: "ZIP / Postal", aliases: ["zip", "zipcode", "postal", "postalcode", "postcode", "zippostal", "zippostalcode", "postalzip", "postalzipcode"] },
    { key: "country", label: "Country",   aliases: ["country", "nation", "countryregion"] },
  ];

  const US_NAMES = new Set(["us", "usa", "unitedstates", "unitedstatesofamerica", "america", "etatsunis"]);
  const CA_NAMES = new Set(["ca", "can", "canada"]);
  const PROVINCES = new Set(["AB","BC","MB","NB","NL","NS","NT","NU","ON","PE","QC","SK","YT"]);
  const CA_POSTAL = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i;
  const US_ZIP = /^\d{5}(-\d{4})?$/;

  const SAMPLE = `Name,Company,Address1,Address2,City,State,Zip,Country
Jane Doe,,12 Elm Street,Apt 4,Boston,MA,2134,USA
Marc Tremblay,,450 Rue Sainte-Catherine,,Montréal,QC,h3b1a7,Canada
Priya & Sam Patel,,88 Juniper Lane,,Boulder,CO,80302,
Morgan Lee,Lee Design Studio,1600 Grant Ave,Suite 210,San Francisco,CA,94133,
Aiden MacLeod,,27 Harbour Rd,,Halifax,NS,B3H 1Y2,Canada
Rosa Alvarez,,9 Oak Court,,Austin,TX,,USA`;

  const DEFAULTS = {
    size: "A7", customW: 7.25, customH: 5.25, home: "US",
    retOn: true, retText: "", retFont: FONTS[0][1], retSize: 9, retBold: false, retX: 0.35, retY: 0.3,
    font: FONTS[0][1], customFont: "", fontSize: 13, lineHeight: 1.3,
    bold: false, upper: false, comma: false, offX: 0, offY: 0.25,
    zoom: 0.6,
  };
  const STORE_KEY = "envelope-merge-settings-v1"; // settings only — never addresses

  // ---------------------------------------------------------------- state
  let settings = loadSettings();
  let headers = [];     // column names from the file
  let rows = [];        // array of arrays (raw cell text)
  let mapping = {};     // field key -> column index (or -1)
  let included = [];    // boolean per row

  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------- settings
  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      return { ...DEFAULTS, ...saved };
    } catch { return { ...DEFAULTS }; }
  }
  function saveSettings() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch { /* private mode etc. */ }
  }

  const INPUTS = ["size", "customW", "customH", "home", "retOn", "retText", "retFont", "retSize", "retBold",
    "retX", "retY", "font", "customFont", "fontSize", "lineHeight", "bold", "upper", "comma", "offX", "offY", "zoom"];

  function initControls() {
    $("size").append(...SIZES.map((s) => new Option(s.label, s.id)));
    document.querySelectorAll(".fontSel").forEach((sel) =>
      sel.append(...FONTS.map(([label, stack]) => new Option(label, stack))));
    // retFont has no "custom" text box of its own; it reuses customFont
    for (const id of INPUTS) {
      const el = $(id);
      if (el.type === "checkbox") el.checked = !!settings[id];
      else el.value = settings[id];
      if (el.tagName === "SELECT" && el.selectedIndex < 0) el.selectedIndex = 0;
      el.addEventListener("input", () => {
        settings[id] = el.type === "checkbox" ? el.checked
          : el.type === "number" || el.type === "range" ? parseFloat(el.value) || 0
          : el.value;
        saveSettings();
        render();
      });
    }
    $("reset").addEventListener("click", () => {
      settings = { ...DEFAULTS };
      saveSettings();
      for (const id of INPUTS) {
        const el = $(id);
        if (el.type === "checkbox") el.checked = !!settings[id]; else el.value = settings[id];
      }
      render();
    });
  }

  function envelopeSize() {
    if (settings.size === "custom") {
      const a = Math.max(settings.customW || 0, settings.customH || 0) || 7.25;
      const b = Math.min(settings.customW || 0, settings.customH || 0) || 5.25;
      return { w: a, h: b };
    }
    const s = SIZES.find((x) => x.id === settings.size) || SIZES[2];
    return { w: s.w, h: s.h };
  }
  const fontStack = (stack) => stack === "custom"
    ? `"${(settings.customFont || "Helvetica").replace(/["\\]/g, "")}", sans-serif` : stack;

  // ---------------------------------------------------------------- file input
  function initInput() {
    const drop = $("drop");
    $("file").addEventListener("change", (e) => e.target.files[0] && readFile(e.target.files[0]));
    ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("over"); }));
    drop.addEventListener("drop", (e) => e.dataTransfer.files[0] && readFile(e.dataTransfer.files[0]));
    $("usePaste").addEventListener("click", () => {
      const text = $("paste").value;
      if (text.trim()) loadTable(parseDelimited(text), "pasted data");
    });
    $("loadSample").addEventListener("click", () => loadTable(parseDelimited(SAMPLE), "sample addresses"));
  }

  async function readFile(file) {
    status(`Reading ${file.name}…`);
    try {
      const ext = file.name.split(".").pop().toLowerCase();
      if (["xlsx", "xls", "ods", "xlsm", "xlsb"].includes(ext)) {
        const XLSX = await loadSheetJS();
        const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const ws = wb.Sheets[wb.SheetNames[0]];
        // raw:false gives the text as displayed in Excel (keeps "02134" when formatted)
        const table = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "", blankrows: false });
        loadTable(table, `${file.name}${wb.SheetNames.length > 1 ? ` (sheet “${wb.SheetNames[0]}”)` : ""}`);
      } else {
        let text = await file.text();
        loadTable(parseDelimited(text), file.name);
      }
    } catch (err) {
      console.error(err);
      status(`Couldn’t read ${file.name}: ${err.message || err}`, true);
    }
  }

  let sheetJSPromise = null;
  function loadSheetJS() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    sheetJSPromise ||= new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "vendor/xlsx.mini.min.js";
      s.onload = () => resolve(window.XLSX);
      s.onerror = () => { sheetJSPromise = null; reject(new Error("the Excel reader (vendor/xlsx.mini.min.js) failed to load")); };
      document.head.append(s);
    });
    return sheetJSPromise;
  }

  // CSV or TSV (auto-detected), RFC 4180 quoting
  function parseDelimited(text) {
    text = text.replace(/^\uFEFF/, "");
    const firstLine = text.split(/\r?\n/, 1)[0];
    const delim = (firstLine.match(/\t/g) || []).length > (firstLine.match(/,/g) || []).length ? "\t"
      : (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ";" : ",";
    const out = [];
    let row = [], field = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; }
        else field += c;
      } else if (c === '"' && field === "") q = true;
      else if (c === delim) { row.push(field); field = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field); out.push(row); row = []; field = "";
      } else field += c;
    }
    if (field !== "" || row.length) { row.push(field); out.push(row); }
    return out;
  }

  function loadTable(table, sourceName) {
    table = table.map((r) => r.map((c) => String(c ?? "").trim()))
                 .filter((r) => r.some((c) => c !== ""));
    if (table.length < 2) { status("No address rows found — is the first row your column names?", true); return; }
    headers = table[0];
    rows = table.slice(1);
    included = rows.map(() => true);
    autoMap();
    buildMappingUI();
    status(`Loaded ${rows.length} address${rows.length === 1 ? "" : "es"} from ${sourceName}.`);
    render();
  }

  function status(msg, isErr = false) {
    const el = $("fileStatus");
    el.textContent = msg;
    el.classList.toggle("err", isErr);
  }

  // ---------------------------------------------------------------- column mapping
  const norm = (s) => String(s).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

  function autoMap() {
    mapping = {};
    const used = new Set();
    const normHeaders = headers.map(norm);
    for (const f of FIELDS) {
      let idx = -1;
      for (const a of f.aliases) {           // alias order = priority
        idx = normHeaders.findIndex((h, i) => h === a && !used.has(i));
        if (idx >= 0) break;
      }
      mapping[f.key] = idx;
      if (idx >= 0) used.add(idx);
    }
  }

  function buildMappingUI() {
    const box = $("mapping");
    box.replaceChildren();
    for (const f of FIELDS) {
      const label = document.createElement("label");
      label.textContent = f.label;
      const sel = document.createElement("select");
      sel.append(new Option("— none —", "-1"), ...headers.map((h, i) => new Option(h || `Column ${i + 1}`, String(i))));
      sel.value = String(mapping[f.key]);
      const required = ["addr1", "city", "state", "zip"].includes(f.key);
      const markMissing = () => sel.classList.toggle("missing",
        (required && mapping[f.key] < 0) ||
        (f.key === "name" && mapping.name < 0 && mapping.first < 0 && mapping.last < 0 && mapping.company < 0));
      markMissing();
      sel.addEventListener("change", () => {
        mapping[f.key] = parseInt(sel.value, 10);
        box.querySelectorAll("select").forEach((s) => s.dispatchEvent(new Event("remark")));
        render();
      });
      sel.addEventListener("remark", markMissing);
      label.append(sel);
      box.append(label);
    }
    $("mapSection").hidden = false;
  }

  // ---------------------------------------------------------------- address formatting
  function countryOf(raw, state, zip) {
    const n = norm(raw);
    if (US_NAMES.has(n)) return "US";
    if (CA_NAMES.has(n)) return "CA";
    if (n) return "OTHER";
    // Blank country: infer from the province or postal code, else assume home
    if (CA_POSTAL.test(zip) || PROVINCES.has(state.toUpperCase())) return "CA";
    if (US_ZIP.test(zip) || /^\d{1,5}$/.test(zip)) return "US";
    return settings.home;
  }

  function formatAddress(row) {
    const g = (k) => (mapping[k] >= 0 ? (row[mapping[k]] || "").trim() : "");
    const warnings = [];
    let name = g("name") || [g("first"), g("last")].filter(Boolean).join(" ");
    const company = g("company");
    let state = g("state");
    let zip = g("zip");
    const rawCountry = g("country");
    const country = countryOf(rawCountry, state, zip);

    if (country === "US") {
      const digits = zip.replace(/\D/g, "");
      if (/^\d{1,5}$/.test(zip)) zip = zip.padStart(5, "0");          // Excel ate the leading zeros
      else if (digits.length === 9) zip = `${digits.slice(0, 5)}-${digits.slice(5)}`;
      else if (/^\d{6,8}$/.test(zip)) zip = digits.padStart(9, "0").replace(/^(\d{5})(\d{4})$/, "$1-$2");
      if (zip && !US_ZIP.test(zip)) warnings.push(`ZIP “${g("zip")}” looks wrong`);
    } else if (country === "CA") {
      const c = zip.replace(/\s+/g, "").toUpperCase();
      if (c.length === 6) zip = `${c.slice(0, 3)} ${c.slice(3)}`;
      if (zip && !CA_POSTAL.test(zip)) warnings.push(`postal code “${g("zip")}” looks wrong`);
      if (state && !PROVINCES.has(state.toUpperCase())) warnings.push(`“${state}” isn’t a province code`);
    } else {
      warnings.push(`country “${rawCountry}” — only US/Canada formatting is supported`);
    }
    if (state.length === 2) state = state.toUpperCase();

    if (!name && !company) warnings.push("no name");
    if (!g("addr1")) warnings.push("no street address");
    if (!g("city")) warnings.push("no city");
    if (!state) warnings.push("no state/province");
    if (!zip) warnings.push("no ZIP/postal code");

    const city = g("city");
    const lastLine = [city && `${city}${settings.comma && (state || zip) ? "," : ""}`, state, zip && ` ${zip}`]
      .filter(Boolean).join(" ").replace(/\s{3,}/g, "  ");
    const lines = [];
    if (name) lines.push({ text: name, isName: true });
    if (company) lines.push({ text: company });
    if (g("addr1")) lines.push({ text: g("addr1") });
    if (g("addr2")) lines.push({ text: g("addr2") });
    if (lastLine.trim()) lines.push({ text: lastLine.trim() });
    if (country !== settings.home) {
      lines.push({ text: country === "US" ? "USA" : country === "CA" ? "CANADA" : rawCountry.toUpperCase() });
    }
    if (settings.upper) lines.forEach((l) => { l.text = l.text.toLocaleUpperCase(); });
    return { lines, warnings };
  }

  // ---------------------------------------------------------------- rendering
  function buildEnvelope(addr) {
    const { w, h } = envelopeSize();
    const env = document.createElement("div");
    env.className = "envelope";
    env.style.width = `${w}in`;
    env.style.height = `${h}in`;

    const retLines = settings.retText.split("\n").map((s) => s.trimEnd()).filter((s, i, a) => s || i < a.length - 1);
    if (settings.retOn && retLines.some(Boolean)) {
      const ret = document.createElement("div");
      ret.className = "ret";
      Object.assign(ret.style, {
        left: `${settings.retX}in`, top: `${settings.retY}in`,
        fontFamily: fontStack(settings.retFont), fontSize: `${settings.retSize}pt`, lineHeight: 1.25,
      });
      retLines.forEach((t, i) => {
        const span = document.createElement("span");
        span.className = "line";
        span.textContent = settings.upper ? t.toLocaleUpperCase() : t;
        if (i === 0 && settings.retBold) span.style.fontWeight = "700";
        ret.append(span);
      });
      env.append(ret);
    }

    const to = document.createElement("div");
    to.className = "to";
    Object.assign(to.style, {
      left: `calc(50% + ${settings.offX}in)`, top: `calc(50% + ${settings.offY}in)`,
      fontFamily: fontStack(settings.font), fontSize: `${settings.fontSize}pt`, lineHeight: settings.lineHeight,
    });
    for (const l of addr.lines) {
      const span = document.createElement("span");
      span.className = "line";
      span.textContent = l.text;
      if (l.isName && settings.bold) span.style.fontWeight = "700";
      to.append(span);
    }
    env.append(to);
    return env;
  }

  function render() {
    const customSize = settings.size === "custom";
    $("customSize").hidden = !customSize;
    $("customFont").closest("label").hidden = settings.font !== "custom" && settings.retFont !== "custom";
    $("retText").disabled = !settings.retOn;

    const box = $("envelopes");
    if (!rows.length) { $("print").disabled = true; return; }

    const zoom = settings.zoom || 0.6;
    const formatted = rows.map(formatAddress);
    const nWarn = formatted.filter((a) => a.warnings.length).length;
    const nSel = included.filter(Boolean).length;
    $("count").textContent = `${rows.length} addresses · ${nSel} selected` + (nWarn ? ` · ${nWarn} with problems` : "");
    $("print").disabled = nSel === 0;
    $("print").textContent = `Print ${nSel} envelope${nSel === 1 ? "" : "s"}`;

    const onlyWarn = $("onlyWarn").checked;
    const cards = [];
    formatted.forEach((addr, i) => {
      if (onlyWarn && !addr.warnings.length) return;
      const card = document.createElement("div");
      card.className = "card";
      card.classList.toggle("excluded", !included[i]);
      card.classList.toggle("has-warn", addr.warnings.length > 0);

      const meta = document.createElement("label");
      meta.className = "meta";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = included[i];
      cb.addEventListener("change", () => { included[i] = cb.checked; render(); });
      meta.append(cb, `Row ${i + 2}`);   // +2: header row and 1-based, matches the spreadsheet

      const env = buildEnvelope(addr);
      env.style.zoom = zoom;
      card.append(meta, env);
      if (addr.warnings.length) {
        const wdiv = document.createElement("div");
        wdiv.className = "warnings";
        wdiv.textContent = "⚠ " + addr.warnings.join("; ");
        card.append(wdiv);
      }
      cards.push(card);
    });
    box.replaceChildren(...cards);
    if (!cards.length) {
      const e = document.createElement("div");
      e.className = "empty";
      e.textContent = "No rows with problems. 🎉";
      box.append(e);
    }
  }

  // ---------------------------------------------------------------- printing
  let pageStyle = null;
  function print() {
    const { w, h } = envelopeSize();
    pageStyle ||= document.head.appendChild(document.createElement("style"));
    pageStyle.textContent = `@page { size: ${w}in ${h}in; margin: 0; }`;
    const area = $("printArea");
    area.replaceChildren(...rows.map((r, i) => included[i] ? buildEnvelope(formatAddress(r)) : null).filter(Boolean));
    window.print();
  }

  // ---------------------------------------------------------------- go
  initControls();
  initInput();
  $("print").addEventListener("click", print);
  $("onlyWarn").addEventListener("change", render);
  $("selAll").addEventListener("click", () => { included = rows.map(() => true); render(); });
  $("selNone").addEventListener("click", () => { included = rows.map(() => false); render(); });
  window.addEventListener("afterprint", () => $("printArea").replaceChildren());
  render();
})();
