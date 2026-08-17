const forms = Array.from(document.querySelectorAll("[data-intake-form]"));
const requiredFields = Array.from(document.querySelectorAll("[data-intake-form] [required]"));
const statusRing = document.querySelector("#statusRing");
const completionPercent = document.querySelector("#completionPercent");
const completionText = document.querySelector("#completionText");
const completedRequired = document.querySelector("#completedRequired");
const totalRequired = document.querySelector("#totalRequired");
const sectionStatusList = document.querySelector("#sectionStatusList");
const missingList = document.querySelector("#missingList");
const packetOutput = document.querySelector("#packetOutput");
const navLinks = Array.from(document.querySelectorAll(".topnav a[href^='#']"));
const storageKey = "gss-agent-a2p-intake";
const fieldHelpUrl = "field-help.json";
const requiredFieldMap = new Map();
const collapsedRequiredGroups = new Set();

totalRequired.textContent = String(requiredFields.length);

function fieldIsComplete(field) {
  if (field.type === "checkbox" || field.type === "radio") {
    if (field.type === "radio") {
      return Array.from(document.querySelectorAll(`[name="${CSS.escape(field.name)}"]`)).some((item) => item.checked);
    }
    return field.checked;
  }
  return field.value.trim().length > 0;
}

function labelFor(field) {
  if (field.type === "radio") {
    const legend = field.closest("fieldset")?.querySelector("legend")?.textContent?.trim();
    if (legend) return legend;
  }

  const label = field.closest("label");
  if (label) {
    return label.dataset.fieldLabel || label.textContent.replace(/\s+/g, " ").trim();
  }
  const fieldset = field.closest("fieldset");
  const legend = fieldset?.querySelector("legend")?.textContent?.trim();
  return legend || field.name;
}

function uniqueRequiredFields() {
  const seen = new Set();
  return requiredFields.filter((field) => {
    const key = field.type === "checkbox"
      ? `${field.name}:${field.value}`
      : `${field.name}:${field.type === "radio" ? "radio" : field.type}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function requiredFieldKey(field) {
  if (field.type === "checkbox") return `${field.name}:${field.value}`;
  if (field.type === "radio") return `${field.name}:radio`;
  return `${field.name}:${field.type}`;
}

function fieldGroupLabel(field) {
  const section = field.closest(".section");
  const navLink = section?.id ? document.querySelector(`.topnav a[href="#${CSS.escape(section.id)}"]`) : null;
  return navLink?.textContent?.trim() || "Form";
}

function fieldGroupHash(field) {
  const section = field.closest(".section");
  return section?.id ? `#${section.id}` : "";
}

function requiredFieldGroups(fields) {
  return fields.reduce((groups, field) => {
    const group = fieldGroupLabel(field);
    if (!groups.has(group)) {
      groups.set(group, {
        label: group,
        hash: fieldGroupHash(field),
        fields: [],
      });
    }
    groups.get(group).fields.push(field);
    return groups;
  }, new Map());
}

function groupStatusText(groupFields) {
  const complete = groupFields.filter(fieldIsComplete).length;
  const remaining = groupFields.length - complete;
  if (remaining === 0) return `All complete · ${complete}/${groupFields.length}`;
  return `${remaining} needed · ${complete}/${groupFields.length} complete`;
}

function renderSectionStatuses(groupedFields) {
  if (!sectionStatusList) return;

  sectionStatusList.innerHTML = Array.from(groupedFields.values())
    .map((group) => {
      const complete = group.fields.filter(fieldIsComplete).length;
      const remaining = group.fields.length - complete;
      const isComplete = remaining === 0;
      const statusText = isComplete
        ? "Complete"
        : `${remaining} still needed`;
      const detailText = isComplete
        ? `All ${group.fields.length} required fields are done.`
        : `${complete}/${group.fields.length} required fields complete.`;

      return `
        <button
          class="section-status-card ${isComplete ? "is-complete" : "is-needed"}"
          type="button"
          data-section-status="${escapeHtml(group.hash)}"
        >
          <span class="section-status-icon" aria-hidden="true">${isComplete ? "✓" : "!"}</span>
          <span>
            <strong>${escapeHtml(group.label)}</strong>
            <small>${escapeHtml(statusText)} · ${escapeHtml(detailText)}</small>
          </span>
        </button>
      `;
    })
    .join("");
}

function updateProgress() {
  const fields = uniqueRequiredFields();
  const complete = fields.filter(fieldIsComplete).length;
  const percent = fields.length ? Math.round((complete / fields.length) * 100) : 0;
  statusRing.style.setProperty("--progress", `${percent}%`);
  completionPercent.textContent = `${percent}%`;
  completedRequired.textContent = String(complete);
  totalRequired.textContent = String(fields.length);
  completionText.textContent =
    percent === 100
      ? "Ready to review and export."
      : "Complete the required fields to generate a launch packet.";

  requiredFieldMap.clear();
  const groupedFields = requiredFieldGroups(fields);
  renderSectionStatuses(groupedFields);

  missingList.innerHTML = Array.from(groupedFields.values())
    .map((group) => {
      const isCollapsed = collapsedRequiredGroups.has(group.label);
      const groupStatus = groupStatusText(group.fields);
      const items = group.fields.map((field) => {
        const key = requiredFieldKey(field);
        requiredFieldMap.set(key, field);
        const isComplete = fieldIsComplete(field);
        const status = isComplete ? "Complete" : "Needed";
        const symbol = isComplete ? "✓" : "!";
        return `
          <li class="${isComplete ? "is-complete" : "is-missing"}">
            <button class="field-status-button" type="button" data-required-field="${escapeHtml(key)}">
              <span class="status-symbol" aria-hidden="true">${symbol}</span>
              <span>
                <strong>${escapeHtml(labelFor(field))}</strong>
                <small>${status}</small>
              </span>
            </button>
          </li>
        `;
      }).join("");

      return `
        <li class="required-group${isCollapsed ? " is-collapsed" : ""}">
          <button
            class="required-group-toggle"
            type="button"
            data-required-group="${escapeHtml(group.label)}"
            aria-expanded="${String(!isCollapsed)}"
          >
            <span class="group-caret" aria-hidden="true"></span>
            <span class="group-title">${escapeHtml(group.label)}</span>
            <span class="group-status">${escapeHtml(groupStatus)}</span>
          </button>
          <ul${isCollapsed ? " hidden" : ""}>${items}</ul>
        </li>
      `;
    })
    .join("");
}

function collectFormData() {
  const data = {};
  for (const currentForm of forms) {
    const formData = new FormData(currentForm);

    for (const [key, value] of formData.entries()) {
      if (data[key]) {
        data[key] = Array.isArray(data[key]) ? [...data[key], value] : [data[key], value];
      } else {
        data[key] = value;
      }
    }
  }

  for (const checkbox of document.querySelectorAll('[data-intake-form] input[type="checkbox"]')) {
    if (!data[checkbox.name]) {
      data[checkbox.name] = [];
    }
  }

  return data;
}

function setFormData(data) {
  for (const currentForm of forms) {
    for (const element of currentForm.elements) {
      if (!element.name) continue;
      const value = data[element.name];

      if (element.type === "checkbox") {
        element.checked = Array.isArray(value) ? value.includes(element.value) : value === element.value;
      } else if (element.type === "radio") {
        element.checked = value === element.value;
      } else if (value !== undefined && !Array.isArray(value)) {
        element.value = value;
      }
    }
  }
}

function asList(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function displayValue(value) {
  if (Array.isArray(value)) return value.length ? value.join(", ") : "Not selected";
  return value?.trim?.() ? value : "Not provided";
}

function packetSection(title, rows) {
  const items = rows
    .map(([label, value]) => `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(displayValue(value))}</dd>`)
    .join("");
  return `<h4>${escapeHtml(title)}</h4><dl>${items}</dl>`;
}

function packetList(title, items) {
  const list = asList(items);
  const body = list.length
    ? list.map((item) => `<li>${escapeHtml(item)}</li>`).join("")
    : "<li>None selected</li>";
  return `<h4>${escapeHtml(title)}</h4><ul>${body}</ul>`;
}

function generatePacket() {
  const data = collectFormData();
  const agentName = [data.firstName, data.lastName].filter(Boolean).join(" ") || "New Agent";
  const now = new Date().toLocaleString();

  packetOutput.innerHTML = `
    <h3>${escapeHtml(agentName)} Launch Packet</h3>
    <p><strong>Generated:</strong> ${escapeHtml(now)}</p>
    ${packetSection("Agent Record", [
      ["Agent record ID", data.launchRecordId],
      ["Branding model", data.brandingModel],
      ["Agent email", data.agentEmail],
      ["Agent phone", data.agentPhone],
      ["Target launch date", data.targetLaunchDate],
      ["Internal owner", data.internalOwner],
      ["Priority", data.priority],
      ["License number", data.licenseNumber],
      ["NPN", data.npn],
    ])}
    ${packetSection("A2P Business Profile", [
      ["Legal business name", data.legalBusinessName],
      ["DBA / public brand", data.dbaName],
      ["Business type", data.businessType],
      ["Business address", [data.businessAddress, data.businessCity, data.businessState, data.businessZip].filter(Boolean).join(", ")],
      ["Support email", data.supportEmail],
      ["Support phone", data.supportPhone],
    ])}
    ${packetSection("Website Build", [
      ["Preferred domain", data.preferredDomain],
      ["DNS owner", data.dnsOwner],
      ["Existing GHL", data.existingGhl],
      ["GHL location ID", data.ghlLocationId],
      ["Calendar link", data.calendarLink],
      ["Headshot link", data.headshotLink],
      ["Service areas", data.serviceAreas],
      ["Short bio", data.agentBio],
      ["Website notes", data.websiteNotes],
    ])}
    ${packetList("Requested Pages", data.pages)}
    ${packetList("Services To Show", data.services)}
    ${packetSection("A2P Packet", [
      ["Campaign use case", data.campaignUseCase],
      ["Sending number", data.sendingNumber],
      ["A2P status", data.a2pStatus],
      ["Message frequency", data.messageFrequency],
      ["Privacy Policy URL", data.privacyUrl],
      ["Terms URL", data.termsUrl],
      ["SMS Terms URL", data.smsTermsUrl],
      ["Opt-in page URL", data.optInPageUrl],
      ["Screenshot packet URL", data.screenshotPacketUrl],
      ["Consent checkbox text", data.consentText],
      ["Message flow", data.messageFlow],
    ])}
    ${packetSection("SMS Templates", [
      ["Opt-in confirmation", data.optInConfirmation],
      ["HELP response", data.helpResponse],
      ["STOP response", data.stopResponse],
      ["Sample message 1", data.sampleMessage1],
      ["Sample message 2", data.sampleMessage2],
    ])}
    ${packetSection("A2P Review Notes", [
      ["A2P notes", data.a2pNotes],
    ])}
    ${packetList("Acknowledgements", data.acknowledgements)}
  `;

  return data;
}

function saveDraft() {
  localStorage.setItem(storageKey, JSON.stringify(collectFormData()));
}

function loadDraft() {
  const raw = localStorage.getItem(storageKey);
  if (!raw) return;
  try {
    setFormData(JSON.parse(raw));
  } catch {
    localStorage.removeItem(storageKey);
  }
}

function downloadJson() {
  const data = generatePacket();
  const agent = [data.firstName, data.lastName].filter(Boolean).join("-").toLowerCase() || "agent";
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `gss-a2p-intake-${agent}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function copyPacket() {
  generatePacket();
  const text = packetOutput.innerText;
  try {
    await navigator.clipboard.writeText(text);
    temporaryButtonText("#copyPacket", "Copied");
  } catch {
    temporaryButtonText("#copyPacket", "Copy failed");
  }
}

function temporaryButtonText(selector, text) {
  const button = document.querySelector(selector);
  const original = button.textContent;
  button.textContent = text;
  setTimeout(() => {
    button.textContent = original;
  }, 1600);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setActiveNav(hash) {
  for (const link of navLinks) {
    const isActive = link.getAttribute("href") === hash;
    link.classList.toggle("is-active", isActive);
    if (isActive) {
      link.setAttribute("aria-current", "true");
    } else {
      link.removeAttribute("aria-current");
    }
  }
}

function focusRequiredField(key) {
  const field = requiredFieldMap.get(key);
  if (!field) return;

  const section = field.closest(".section");
  if (section?.id) setActiveNav(`#${section.id}`);

  const target = field.closest("label") || field.closest("fieldset") || field;
  target.scrollIntoView({ behavior: "smooth", block: "center" });

  document.querySelector(".field-focus-highlight")?.classList.remove("field-focus-highlight");
  target.classList.add("field-focus-highlight");

  window.setTimeout(() => {
    field.focus({ preventScroll: true });
  }, 350);

  window.setTimeout(() => {
    target.classList.remove("field-focus-highlight");
  }, 1800);
}

function setupActiveNav() {
  const sections = navLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);
  let scrollUpdateQueued = false;

  for (const link of navLinks) {
    link.addEventListener("click", () => {
      setActiveNav(link.getAttribute("href"));
    });
  }

  if (!sections.length) return;

  const sectionTop = (section) => section.getBoundingClientRect().top + window.scrollY;
  const documentHeight = () => Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);

  const updateFromScroll = () => {
    scrollUpdateQueued = false;
    const headerHeight = document.querySelector(".topbar")?.getBoundingClientRect().height || 0;
    const activationY = window.scrollY + headerHeight + 24;
    const firstSectionTop = sectionTop(sections[0]);

    if (activationY < firstSectionTop) {
      setActiveNav("");
      return;
    }

    if (window.scrollY + window.innerHeight >= documentHeight() - 4) {
      setActiveNav(`#${sections[sections.length - 1].id}`);
      return;
    }

    const activeSection = sections.reduce((active, section) => {
      return sectionTop(section) <= activationY ? section : active;
    }, null);

    setActiveNav(activeSection ? `#${activeSection.id}` : "");
  };

  const queueScrollUpdate = () => {
    if (scrollUpdateQueued) return;
    scrollUpdateQueued = true;
    window.requestAnimationFrame(updateFromScroll);
  };

  window.addEventListener("scroll", queueScrollUpdate, { passive: true });
  window.addEventListener("resize", queueScrollUpdate);
  window.addEventListener("hashchange", () => {
    if (navLinks.some((link) => link.getAttribute("href") === window.location.hash)) {
      setActiveNav(window.location.hash);
    }
    queueScrollUpdate();
  });

  if (window.location.hash && navLinks.some((link) => link.getAttribute("href") === window.location.hash)) {
    setActiveNav(window.location.hash);
  } else {
    updateFromScroll();
  }
  window.requestAnimationFrame(updateFromScroll);
}

function getLabelText(label, control) {
  if (label.classList.contains("choice")) {
    const strong = label.querySelector("strong");
    return strong?.textContent?.trim() || control.name;
  }

  const textParts = [];
  for (const node of label.childNodes) {
    if (node === control) continue;
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent.replace(/\s+/g, " ").trim();
      if (text) textParts.push(text);
    } else if (node.nodeType === Node.ELEMENT_NODE && !node.classList?.contains("field-help")) {
      const tagName = node.tagName.toLowerCase();
      if (!["input", "select", "textarea", "button"].includes(tagName)) {
        const text = node.textContent.replace(/\s+/g, " ").trim();
        if (text) textParts.push(text);
      }
    }
  }

  return textParts.join(" ") || control.name;
}

function createHelpControl(labelText, helper) {
  const wrapper = document.createElement("span");
  wrapper.className = "field-help";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "info-button";
  button.setAttribute("aria-label", `More information about ${labelText}`);
  button.setAttribute("aria-expanded", "false");
  button.textContent = "i";

  const popover = document.createElement("span");
  popover.className = "helper-popover";
  popover.setAttribute("role", "tooltip");
  popover.innerHTML = `<strong>${escapeHtml(helper.title)}</strong><span>${escapeHtml(helper.body)}</span>`;

  wrapper.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
  });

  button.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    closeOpenHelpers(wrapper);
    const isOpen = wrapper.classList.toggle("is-open");
    button.setAttribute("aria-expanded", String(isOpen));
  });

  wrapper.append(button, popover);
  return wrapper;
}

function closeOpenHelpers(except) {
  for (const helper of document.querySelectorAll(".field-help.is-open")) {
    if (helper === except) continue;
    helper.classList.remove("is-open");
    helper.querySelector(".info-button")?.setAttribute("aria-expanded", "false");
  }
}

function createRequiredMarker() {
  const marker = document.createElement("span");
  marker.className = "required-marker";
  marker.setAttribute("aria-label", "required");
  marker.textContent = "*";
  return marker;
}

function addRequiredMarker(target, beforeNode) {
  if (!target || target.querySelector(":scope > .required-marker")) return;
  target.insertBefore(createRequiredMarker(), beforeNode || null);
}

function markRequiredFields() {
  for (const field of uniqueRequiredFields()) {
    if (field.type === "radio") {
      const legend = field.closest("fieldset")?.querySelector("legend");
      addRequiredMarker(legend);
      continue;
    }

    const label = field.closest("label");
    if (!label) continue;
    label.classList.add("is-required-label");

    const fieldLabel = label.querySelector(".field-label");
    if (fieldLabel) {
      addRequiredMarker(fieldLabel, fieldLabel.querySelector(".field-help"));
      continue;
    }

    const choiceText = label.classList.contains("choice") ? label.querySelector("span:not(.field-help)") : null;
    if (choiceText) {
      addRequiredMarker(choiceText);
      continue;
    }

    addRequiredMarker(label, label.querySelector(".field-help") || field);
  }
}

function attachFieldHelpers(helpData) {
  const controls = Array.from(
    document.querySelectorAll("[data-intake-form] input[name], [data-intake-form] select[name], [data-intake-form] textarea[name]")
  );

  for (const control of controls) {
    const helper = helpData[control.name];
    const label = control.closest("label");
    if (!helper || !label || label.querySelector(".field-help")) continue;

    const labelText = getLabelText(label, control);
    label.dataset.fieldLabel = labelText;
    const helpControl = createHelpControl(labelText, helper);

    if (label.classList.contains("choice") || label.closest(".check-grid")) {
      label.append(helpControl);
      continue;
    }

    const header = document.createElement("span");
    header.className = "field-label";

    const text = document.createElement("span");
    text.className = "label-text";
    text.textContent = labelText;
    header.append(text, helpControl);

    for (const node of Array.from(label.childNodes)) {
      if (node === control) break;
      if (node.nodeType === Node.TEXT_NODE) {
        label.removeChild(node);
      }
    }

    label.insertBefore(header, control);
  }
}

async function loadFieldHelpers() {
  try {
    const response = await fetch(fieldHelpUrl);
    if (!response.ok) throw new Error(`Unable to load ${fieldHelpUrl}`);
    const helpData = await response.json();
    attachFieldHelpers(helpData);
    markRequiredFields();
    updateProgress();
  } catch {
    markRequiredFields();
    console.info("Field helpers are unavailable. Serve this folder locally or host it to load field-help.json.");
  }
}

document.addEventListener("click", () => closeOpenHelpers());
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeOpenHelpers();
});

for (const currentForm of forms) {
  currentForm.addEventListener("input", () => {
    updateProgress();
    saveDraft();
  });

  currentForm.addEventListener("change", () => {
    updateProgress();
    saveDraft();
  });
}

document.querySelector("#generatePacket").addEventListener("click", generatePacket);
document.querySelector("#saveDraft").addEventListener("click", () => {
  saveDraft();
  temporaryButtonText("#saveDraft", "Saved");
});
document.querySelector("#downloadJson").addEventListener("click", downloadJson);
document.querySelector("#copyPacket").addEventListener("click", copyPacket);
document.querySelector("#printTop").addEventListener("click", () => {
  generatePacket();
  window.print();
});
missingList.addEventListener("click", (event) => {
  const groupToggle = event.target.closest("[data-required-group]");
  if (groupToggle) {
    const group = groupToggle.dataset.requiredGroup;
    if (collapsedRequiredGroups.has(group)) {
      collapsedRequiredGroups.delete(group);
    } else {
      collapsedRequiredGroups.add(group);
    }
    updateProgress();
    return;
  }

  const button = event.target.closest("[data-required-field]");
  if (!button) return;
  focusRequiredField(button.dataset.requiredField);
});
sectionStatusList?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-section-status]");
  const hash = button?.dataset.sectionStatus;
  if (!hash) return;

  setActiveNav(hash);
  document.querySelector(hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
});
for (const button of document.querySelectorAll("[data-review-button]")) {
  button.addEventListener("click", () => {
    generatePacket();
    setActiveNav("#review");
    document.querySelector("#review").scrollIntoView({ behavior: "smooth", block: "start" });
  });
}
document.querySelector("#clearDraft").addEventListener("click", () => {
  if (!confirm("Clear the saved draft and reset this intake form?")) return;
  localStorage.removeItem(storageKey);
  for (const currentForm of forms) {
    currentForm.reset();
  }
  packetOutput.innerHTML = "<h3>Launch packet will appear here.</h3><p>Complete the forms and select Generate Packet.</p>";
  updateProgress();
});

loadDraft();
updateProgress();
setupActiveNav();
loadFieldHelpers();
