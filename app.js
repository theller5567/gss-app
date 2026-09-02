const forms = Array.from(document.querySelectorAll("[data-intake-form]"));
const statusRing = document.querySelector("#statusRing");
const completionPercent = document.querySelector("#completionPercent");
const completionText = document.querySelector("#completionText");
const completedRequired = document.querySelector("#completedRequired");
const totalRequired = document.querySelector("#totalRequired");
const sectionStatusList = document.querySelector("#sectionStatusList");
const einWarning = document.querySelector("#einWarning");
const missingList = document.querySelector("#missingList");
const packetOutput = document.querySelector("#packetOutput");
const navLinks = Array.from(document.querySelectorAll(".topnav a[href^='#']"));
const roleStatus = document.querySelector("#roleStatus");
const adminLogin = document.querySelector("#adminLogin");
const adminPassword = document.querySelector("#adminPassword");
const adminLoginMessage = document.querySelector("#adminLoginMessage");
const importAgentJson = document.querySelector("#importAgentJson");
const agentSubmitButton = document.querySelector("#submitAgentIntake");
const downloadAgentSubmissionButton = document.querySelector("#downloadAgentSubmission");
const agentSubmitStatus = document.querySelector("#agentSubmitStatus");
const storageKey = "gss-agent-a2p-intake";
const fieldHelpUrl = "field-help.json";
const adminPasswordValue = "&XfcXgFnKSJPCQBD5";
const submissionFormName = "gss-agent-intake";
const submissionRecipient = "travis@guidedseniorsolutions.net";
const submissionSchemaVersion = 1;
const requiredFieldMap = new Map();
const collapsedRequiredGroups = new Set();
const initializedRequiredGroups = new Set();
const currentDomainDetails = document.querySelector("[data-current-domain-details]");
const currentDomainFields = Array.from(document.querySelectorAll("[data-current-domain-field]"));
const brandGeneratedSections = Array.from(document.querySelectorAll("[data-brand-generated-section]"));
const brandGeneratedFieldNames = [
  "optInPageUrl",
  "consentText",
  "messageFlow",
  "optInConfirmation",
  "helpResponse",
  "stopResponse",
  "sampleMessage1",
  "sampleMessage2",
];
const generatedSmsValues = new Map();
let currentRole = "";
let adminUnlocked = false;

totalRequired.textContent = String(getRequiredFields().length);

function getRequiredFields() {
  return Array.from(document.querySelectorAll("[data-intake-form] [required]"));
}

function isAdminMode() {
  return currentRole === "admin" && adminUnlocked;
}

function isAgentMode() {
  return currentRole === "agent";
}

function isAdminOnlyElement(element) {
  return Boolean(element.closest("[data-admin-only]"));
}

function isAgentOnlyElement(element) {
  return Boolean(element.closest("[data-agent-only]"));
}

function isFieldActiveForCurrentRole(field) {
  if (field.disabled || field.closest("[hidden]")) return false;
  if (isAdminOnlyElement(field) && !isAdminMode()) return false;
  if (isAgentOnlyElement(field) && !isAgentMode()) return false;
  return true;
}

function fieldIsComplete(field) {
  if (!isFieldActiveForCurrentRole(field)) return true;
  if (field.type === "checkbox" || field.type === "radio") {
    if (field.type === "radio") {
      return Array.from(document.querySelectorAll(`[name="${CSS.escape(field.name)}"]`))
        .filter(isFieldActiveForCurrentRole)
        .some((item) => item.checked);
    }
    return field.checked;
  }
  return field.value.trim().length > 0 && field.checkValidity();
}

function labelFor(field) {
  if (field.type === "radio") {
    const legend = field.closest("fieldset")?.querySelector("legend")?.textContent?.trim();
    if (legend) return legend;
  }

  const label = field.closest("label");
  if (label) {
    return cleanLabelText(label.dataset.fieldLabel || label.textContent);
  }
  const fieldset = field.closest("fieldset");
  const legend = fieldset?.querySelector("legend")?.textContent?.trim();
  return cleanLabelText(legend || field.name);
}

function uniqueRequiredFields() {
  const seen = new Set();
  return getRequiredFields().filter((field) => {
    if (!isFieldActiveForCurrentRole(field)) return false;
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
  for (const group of groupedFields.values()) {
    if (!initializedRequiredGroups.has(group.label)) {
      collapsedRequiredGroups.add(group.label);
      initializedRequiredGroups.add(group.label);
    }
  }
  renderSectionStatuses(groupedFields);
  const data = collectFormData();
  renderEinWarning(data);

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

function collectFormData(options = {}) {
  const includeAdmin = options.includeAdmin !== false;
  const includeAgentOnly = options.includeAgentOnly !== false;
  const data = {};
  for (const currentForm of forms) {
    const formData = new FormData();

    for (const element of currentForm.elements) {
      if (!element.name || element.disabled) continue;
      if (!includeAdmin && isAdminOnlyElement(element)) continue;
      if (!includeAgentOnly && isAgentOnlyElement(element)) continue;

      if (element.type === "checkbox" || element.type === "radio") {
        if (element.checked) formData.append(element.name, element.value);
      } else if (element.type === "url") {
        formData.append(element.name, normalizeUrlValue(element.value));
      } else {
        formData.append(element.name, element.value);
      }
    }

    for (const [key, value] of formData.entries()) {
      if (data[key]) {
        data[key] = Array.isArray(data[key]) ? [...data[key], value] : [data[key], value];
      } else {
        data[key] = value;
      }
    }
  }

  for (const checkbox of document.querySelectorAll('[data-intake-form] input[type="checkbox"]')) {
    if (!includeAdmin && isAdminOnlyElement(checkbox)) continue;
    if (!includeAgentOnly && isAgentOnlyElement(checkbox)) continue;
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
        element.value = element.type === "url" ? normalizeUrlValue(value) : value;
      }
    }
  }
  syncConditionalFields();
}

function clearIntakeForms() {
  localStorage.removeItem(storageKey);
  generatedSmsValues.clear();
  for (const currentForm of forms) {
    for (const element of currentForm.elements) {
      if (!element.name) continue;
      if (element.type === "checkbox" || element.type === "radio") {
        element.checked = false;
      } else if (element.tagName === "SELECT") {
        element.selectedIndex = 0;
      } else {
        element.value = "";
      }
      element.setCustomValidity?.("");
    }
  }
  seedGeneratedSmsValues();
  syncConditionalFields();
  markRequiredFields();
  updateProgress();
}

function setWorkflowRole(role) {
  currentRole = role;
  adminUnlocked = role === "admin";
  document.body.classList.toggle("role-pending", !role);
  document.body.classList.toggle("role-agent", role === "agent");
  document.body.classList.toggle("role-admin", role === "admin");
  document.body.classList.toggle("admin-locked", role === "admin" && !adminUnlocked);

  if (adminLogin) adminLogin.hidden = true;
  if (roleStatus) {
    roleStatus.textContent = role === "admin"
      ? "GSS Admin tools are unlocked. You can import agent JSON, review submissions, and export launch assets."
      : "Agent Mode is active. Complete the intake, submit it to GSS, and download a backup JSON file.";
  }

  syncConditionalFields();
  markRequiredFields();
  updateProgress();
}

function showAdminLogin() {
  currentRole = "";
  adminUnlocked = false;
  document.body.classList.add("role-pending", "admin-locked");
  document.body.classList.remove("role-agent", "role-admin");
  if (adminLogin) adminLogin.hidden = false;
  if (adminPassword) {
    adminPassword.value = "";
    window.setTimeout(() => adminPassword.focus(), 50);
  }
  if (adminLoginMessage) adminLoginMessage.textContent = "Enter the GSS admin password to unlock review tools.";
  if (roleStatus) roleStatus.textContent = "GSS admins can unlock review tools and import agent JSON submissions.";
}

function restoreWorkflowRole() {
  currentRole = "";
  adminUnlocked = false;
  document.body.classList.add("role-pending");
  document.body.classList.remove("role-agent", "role-admin", "admin-locked");
  if (adminLogin) adminLogin.hidden = true;
  if (roleStatus) roleStatus.textContent = "Complete this intake to start your agent website and A2P compliance packet.";
  syncConditionalFields();
}

function asList(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function displayValue(value) {
  if (Array.isArray(value)) return value.length ? value.join(", ") : "Not selected";
  return value?.trim?.() ? value : "Not provided";
}

function cleanValue(value) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function cleanNumber(value, fallback = 0) {
  const parsed = Number.parseInt(cleanValue(value), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function hasData(data, name) {
  if (Array.isArray(data[name])) return data[name].length > 0;
  return Boolean(cleanValue(data[name]));
}

function fieldDataIsComplete(data, name) {
  const field = document.querySelector(`[name="${CSS.escape(name)}"]`);
  return hasData(data, name) && (!field || field.checkValidity());
}

function fieldsComplete(data, names) {
  return names.every((name) => fieldDataIsComplete(data, name));
}

function normalizeUrlValue(value) {
  const text = cleanValue(value);
  const markdownLink = text.match(/^\[[^\]]+\]\((https?:\/\/[^)\s]+)\)$/i);
  return markdownLink ? markdownLink[1] : text;
}

function shouldCollectCurrentDomain(data) {
  return cleanValue(data.hasCurrentWebsite).toLowerCase() === "yes";
}

function syncCurrentDomainFields(data = collectFormData()) {
  const shouldShow = shouldCollectCurrentDomain(data);
  if (currentDomainDetails) currentDomainDetails.hidden = !shouldShow;

  for (const field of currentDomainFields) {
    field.disabled = !shouldShow;
    field.required = shouldShow;
    if (!shouldShow) {
      field.value = "";
      field.setCustomValidity("");
    }
  }
}

function smsBrandName(data) {
  return cleanValue(data.dbaName) || cleanValue(data.legalBusinessName);
}

function defaultOptInPageUrl(data) {
  const preferredUrl = normalizeUrlValue(data.preferredDomain);
  if (!preferredUrl) return "";

  try {
    const url = new URL(preferredUrl);
    url.pathname = "/contact";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return "";
  }
}

function smsTemplateValues(data) {
  const brand = smsBrandName(data);
  const phone = cleanValue(data.supportPhone) || cleanValue(data.agentPhone) || "770.525.6911";
  const email = cleanValue(data.supportEmail) || cleanValue(data.agentEmail) || "josh@guidedseniorsolutions.net";
  return {
    optInPageUrl: defaultOptInPageUrl(data),
    consentText: `I agree to receive text messages from ${brand} about Medicare education, appointment reminders, customer care, and related insurance services. Message frequency varies. Message and data rates may apply. Reply STOP to opt out and HELP for help. Consent is not a condition of purchase.`,
    messageFlow: `Consumers opt in by visiting the ${brand} website and submitting a contact, webinar, or appointment form. The form asks for their mobile phone number and includes an unchecked checkbox where they agree to receive text messages from ${brand} about Medicare education, appointment reminders, customer care, and related insurance services. The form links to the Privacy Policy and Terms & Conditions. Consumers may opt out at any time by replying STOP or get help by replying HELP.`,
    optInConfirmation: `Welcome to ${brand}. You may receive Medicare education, appointment reminders, and customer care texts. Message frequency varies. Msg & data rates may apply. Reply HELP for help, STOP to cancel.`,
    helpResponse: `${brand}: For help, call ${phone} or email ${email}. Msg & data rates may apply. Message frequency varies. Reply STOP to cancel.`,
    stopResponse: `${brand}: You are unsubscribed and will no longer receive text messages from us. Reply HELP for help.`,
    sampleMessage1: `${brand} reminder: Hi [First Name], your Medicare education appointment is scheduled for [Date] at [Time]. Reply HELP for help or STOP to cancel texts.`,
    sampleMessage2: `${brand}: Your Medicare webinar starts [Date] at [Time]. Join here: [Link]. Msg & data rates may apply. Reply STOP to opt out.`,
  };
}

function fieldHasGeneratedSmsCopy(field, templates) {
  if (!field) return false;
  const previous = generatedSmsValues.get(field.name);
  const value = cleanValue(field.value);
  return !value || value === previous || Object.values(templates).includes(value);
}

function seedGeneratedSmsValues() {
  for (const name of brandGeneratedFieldNames) {
    const field = document.querySelector(`[name="${CSS.escape(name)}"]`);
    if (field && cleanValue(field.value)) {
      generatedSmsValues.set(name, cleanValue(field.value));
    }
  }
}

function syncBrandGeneratedFields(data = collectFormData()) {
  const hasBrand = Boolean(smsBrandName(data));
  const templates = smsTemplateValues(data);

  for (const section of brandGeneratedSections) {
    section.hidden = !hasBrand;
    for (const field of Array.from(section.querySelectorAll("input, select, textarea"))) {
      field.disabled = !hasBrand;
      if (!hasBrand) continue;
      if (templates[field.name] && fieldHasGeneratedSmsCopy(field, templates)) {
        field.value = templates[field.name];
        generatedSmsValues.set(field.name, templates[field.name]);
      }
    }
  }
}

function urlValidationMessage(field) {
  const value = normalizeUrlValue(field.value);
  if (!value || field.disabled) return "";
  if (/\s/.test(value)) return "Remove spaces from the URL.";
  if (!/^https?:\/\//i.test(value)) return "Enter the full URL, including http:// or https://.";

  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return "URL must begin with http:// or https://.";
    if (!url.hostname.includes(".")) return "Enter a public website address, such as https://example.com.";
  } catch {
    return "Enter a complete valid URL, such as https://example.com/contact.";
  }

  return "";
}

function validationMessageElement(field) {
  const label = field.closest("label");
  if (!label) return null;
  let message = label.querySelector(":scope > .field-validation");
  if (!message) {
    message = document.createElement("small");
    message.className = "field-validation";
    label.append(message);
  }
  return message;
}

function validateUrlField(field) {
  if (field.type !== "url") return true;
  const normalized = normalizeUrlValue(field.value);
  if (normalized !== cleanValue(field.value)) field.value = normalized;
  const message = urlValidationMessage(field);
  field.setCustomValidity(message);
  const messageElement = validationMessageElement(field);
  if (messageElement) {
    messageElement.textContent = message;
    messageElement.hidden = !message;
  }
  return !message;
}

function validateUrlFields() {
  for (const field of document.querySelectorAll('[data-intake-form] input[type="url"]')) {
    validateUrlField(field);
  }
}

function syncConditionalFields() {
  const data = collectFormData();
  syncCurrentDomainFields(data);
  syncBrandGeneratedFields(data);
  validateUrlFields();
}

function acknowledgementIsComplete(data) {
  const selected = asList(data.acknowledgements);
  const requiredCount = document.querySelectorAll('[name="acknowledgements"][required]').length;
  return requiredCount > 0 && selected.length >= requiredCount;
}

function consentCopyIsStrong(data) {
  const text = cleanValue(data.consentText).toLowerCase();
  return ["stop", "help", "message", "data", "not a condition"].every((term) => text.includes(term));
}

function requiresEin(data) {
  const requestedCount = Math.max(cleanNumber(data.requestedNumberCount, 1), 1);
  const businessType = cleanValue(data.businessType).toLowerCase();
  const structuredBusinessTypes = ["llc", "corporation", "partnership", "other"];
  return requestedCount > 1 || structuredBusinessTypes.includes(businessType);
}

function businessProfileIsComplete(data) {
  const requiredBusinessFields = [
    "legalBusinessName",
    "businessType",
    "businessAddress",
    "businessCity",
    "businessState",
    "businessZip",
    "supportEmail",
    "supportPhone",
  ];
  return fieldsComplete(data, requiredBusinessFields) && (!requiresEin(data) || hasData(data, "ein"));
}

function a2pReadinessChecks(data) {
  return [
    {
      label: "Business profile",
      description: requiresEin(data)
        ? "Legal profile is complete and EIN is included."
        : "Legal profile and support contact are complete.",
      complete: businessProfileIsComplete(data),
      target: "legalBusinessName",
    },
    {
      label: "Legal URLs",
      description: "Privacy, Terms, and SMS Terms URLs are present.",
      complete: fieldsComplete(data, ["privacyUrl", "termsUrl", "smsTermsUrl"]),
      target: "privacyUrl",
    },
    {
      label: "Opt-in flow",
      description: "Opt-in URL, consent text, and message flow are ready.",
      complete: fieldsComplete(data, ["optInPageUrl", "consentText", "messageFlow"]) && consentCopyIsStrong(data),
      target: "optInPageUrl",
    },
    {
      label: "SMS templates",
      description: "Opt-in, HELP, STOP, and sample messages are ready.",
      complete: fieldsComplete(data, ["optInConfirmation", "helpResponse", "stopResponse", "sampleMessage1", "sampleMessage2"]),
      target: "optInConfirmation",
    },
    {
      label: "Acknowledgements",
      description: "All compliance acknowledgements are checked.",
      complete: acknowledgementIsComplete(data),
      target: "acknowledgements",
    },
    {
      label: "Screenshot packet",
      description: "Public screenshot packet link is available for review proof.",
      complete: hasData(data, "screenshotPacketUrl"),
      target: "screenshotPacketUrl",
    },
  ];
}

function legalCopyChecks(data) {
  return [
    {
      label: "Company name found",
      description: "Uses legal business name or DBA in generated legal pages.",
      complete: hasData(data, "legalBusinessName") || hasData(data, "dbaName"),
      target: "legalBusinessName",
    },
    {
      label: "Support email found",
      description: "Support email is inserted into legal page contact sections.",
      complete: fieldDataIsComplete(data, "supportEmail") || fieldDataIsComplete(data, "agentEmail"),
      target: "supportEmail",
    },
    {
      label: "Support phone found",
      description: "Support phone is inserted into legal page contact sections.",
      complete: fieldDataIsComplete(data, "supportPhone") || fieldDataIsComplete(data, "agentPhone"),
      target: "supportPhone",
    },
    {
      label: "Privacy Policy URL found",
      description: "Privacy URL is available for A2P packet and SMS Terms reference.",
      complete: fieldDataIsComplete(data, "privacyUrl"),
      target: "privacyUrl",
    },
    {
      label: "Terms URL found",
      description: "Terms URL is available for A2P packet and SMS Terms reference.",
      complete: fieldDataIsComplete(data, "termsUrl"),
      target: "termsUrl",
    },
    {
      label: "SMS opt-in language checked",
      description: "Consent text includes STOP, HELP, rates, and consent-not-required language.",
      complete: consentCopyIsStrong(data),
      target: "consentText",
    },
    {
      label: "SMS non-sharing language included",
      description: "Generated Privacy Policy includes mobile opt-in and SMS consent non-sharing language.",
      complete: true,
      target: "privacyUrl",
    },
  ];
}

function checkStatusText(checks) {
  const complete = checks.filter((check) => check.complete).length;
  return {
    complete,
    total: checks.length,
    remaining: checks.length - complete,
    percent: checks.length ? Math.round((complete / checks.length) * 100) : 0,
  };
}

function renderCheckRows(checks, options = {}) {
  return checks.map((check) => `
    <li class="${check.complete ? "is-complete" : "is-missing"}">
      <button class="field-status-button" type="button" data-check-target="${escapeHtml(check.target || "")}" ${check.target ? "" : "disabled"}>
        <span class="status-symbol" aria-hidden="true">${check.complete ? "✓" : "!"}</span>
        <span>
          <strong>${escapeHtml(check.label)}</strong>
          <small>${escapeHtml(options.showDescription ? check.description : check.complete ? "Complete" : "Needed")}</small>
        </span>
      </button>
    </li>
  `).join("");
}

function renderEinWarning(data) {
  if (!einWarning) return;
  const shouldWarn = requiresEin(data) && !hasData(data, "ein");
  einWarning.hidden = !shouldWarn;
  einWarning.innerHTML = shouldWarn
    ? "<strong>EIN recommended before submission:</strong> An EIN is needed when requesting more than one number or registering a structured business such as an LLC, corporation, partnership, or other entity."
    : "";
}

function legalCompanyName(data) {
  return cleanValue(data.legalBusinessName)
    || cleanValue(data.dbaName)
    || [data.firstName, data.lastName].map(cleanValue).filter(Boolean).join(" ")
    || "Company Name";
}

function publicBrandName(data) {
  return cleanValue(data.dbaName) || legalCompanyName(data);
}

function legalContactEmail(data) {
  return cleanValue(data.supportEmail) || cleanValue(data.agentEmail) || "support email";
}

function legalContactPhone(data) {
  return cleanValue(data.supportPhone) || cleanValue(data.agentPhone) || "support phone";
}

function legalLastUpdated() {
  return new Date().toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "2-digit",
  });
}

function legalUrlLine(label, value) {
  const url = cleanValue(value);
  return url ? `${label}: ${url}` : "";
}

function legalPageDocuments(data) {
  const company = legalCompanyName(data);
  const brand = publicBrandName(data);
  const email = legalContactEmail(data);
  const phone = legalContactPhone(data);
  const frequency = cleanValue(data.messageFrequency) || "Message frequency varies";
  const lastUpdated = legalLastUpdated();
  const privacyLine = legalUrlLine("Privacy Policy", data.privacyUrl);
  const termsLine = legalUrlLine("Terms & Conditions", data.termsUrl);
  const smsTermsLine = legalUrlLine("SMS Terms & Conditions", data.smsTermsUrl);

  return [
    {
      id: "terms",
      title: "Terms & Conditions Page Copy",
      fileName: "terms-and-conditions",
      text: `Terms and Conditions

These Terms and Conditions ("Terms") govern your use of the website and services provided by ${company} ("${brand}", "we", "us", or "our"). By accessing or using this website, you agree to these Terms.

Services Provided

${company} provides information and assistance related to Medicare, life insurance, and other insurance-related services. Information on this website is provided for general informational purposes only and may not apply to every individual situation.

No Professional Advice

Content on this website is not intended to constitute legal, medical, or financial advice. You should consult licensed or qualified professionals regarding your specific circumstances before making decisions.

Communications

By submitting your contact information through this website, you agree that we may contact you regarding your request by phone, email, or SMS if you have provided consent. ${frequency}. Message and data rates may apply. You may opt out of SMS communications at any time by replying STOP.

User Responsibilities

You agree not to:
- Use this website for unlawful purposes
- Submit false or misleading information
- Attempt to gain unauthorized access to systems or data
- Interfere with the operation or security of the website

Intellectual Property

All content on this website, including text, graphics, logos, and design elements, is the property of ${company} or its licensors and may not be reproduced or used without prior written permission.

Third-Party Links

This website may contain links to third-party websites for convenience. ${company} is not responsible for the content, policies, or practices of any third-party websites.

Disclaimers

This website and its content are provided "as is" and without warranties of any kind, express or implied. We make no guarantees regarding accuracy, completeness, or availability.

Limitation of Liability

To the fullest extent permitted by law, ${company} shall not be liable for any direct, indirect, incidental, or consequential damages arising from your use of this website or services.

Governing Law

These Terms shall be governed by and construed in accordance with the laws of the state in which ${company} operates, without regard to conflict-of-law principles.

Changes to These Terms

We may update these Terms from time to time. Updates will be posted on this page with a revised effective date.

Last Updated: ${lastUpdated}

Contact Information

${company}
Email: ${email}
Phone: ${phone}`,
    },
    {
      id: "privacy",
      title: "Privacy Policy Page Copy",
      fileName: "privacy-policy",
      text: `Privacy Policy

Information We Collect

We may collect the following types of information when you visit our website or contact us:
- Personal Information: name, phone number, email address, mailing address, and other contact details you voluntarily provide
- Inquiry Information: information submitted through forms, appointment requests, or consultations
- Technical Information: IP address, browser type, device information, and website usage data collected through cookies or analytics tools

How We Use Your Information

We use the information we collect to:
- Respond to inquiries and provide information about Medicare and insurance-related services
- Schedule appointments and consultations
- Communicate with you regarding your requests
- Improve our website, services, and customer experience
- Comply with legal and regulatory requirements

SMS Messaging and Consent

If you provide your phone number and opt in, ${company} may send SMS messages related to your request, including appointment confirmations, reminders, follow-ups, customer care, and service-related communications.

- ${frequency}
- Message and data rates may apply
- You may opt out at any time by replying STOP
- Reply HELP for assistance

Consent to receive SMS messages is not required as a condition of purchasing any products or services.

Mobile/SMS Consent Non-Sharing

We do not sell, rent, or share mobile opt-in data or SMS consent with third parties for their marketing or promotional purposes. Mobile opt-in information and text messaging consent are used only to provide communications requested by the consumer and to support related business operations.

How We Share Information

We do not sell or rent your personal information. We may share information only with trusted service providers who assist in operating our business, such as communication, scheduling, website, or customer management platforms, or with regulatory or legal authorities when required by law. All third parties are required to protect your information and use it only for authorized purposes.

Cookies and Tracking Technologies

We may use cookies or similar technologies to enhance website functionality and analyze site usage. You can control cookie preferences through your browser settings.

Data Security

We implement reasonable administrative, technical, and physical safeguards designed to protect your personal information. While no system can be guaranteed to be 100% secure, we take appropriate steps to protect your data.

Your Privacy Rights

You may request access to, correction of, or deletion of your personal information by contacting us using the information below, subject to applicable laws and regulations.

Third-Party Websites

Our website may contain links to third-party websites. We are not responsible for the privacy practices or content of those websites.

Updates to This Policy

We may update this Privacy Policy from time to time. Any changes will be posted on this page with an updated revision date.

Last Updated: ${lastUpdated}

Contact Us

${company}
Email: ${email}
Phone: ${phone}`,
    },
    {
      id: "sms",
      title: "SMS Terms & Conditions Page Copy",
      fileName: "sms-terms-and-conditions",
      text: `SMS Terms and Conditions

By opting in to receive SMS messages from ${company} ("${brand}", "we", "us", or "our"), you agree to these SMS Terms and Conditions.

Program Description

${company} may send SMS messages related to your request, including appointment confirmations, reminders, follow-ups, customer care, and service-related communications. If you separately opt in to marketing messages, you may also receive promotional or informational messages.

Message Frequency

${frequency} depending on your interaction with ${company}.

Message and Data Rates

Message and data rates may apply. Check with your mobile carrier for details.

Opting Out

You may opt out of receiving SMS messages at any time by replying STOP. After opting out, you may receive one final confirmation message. No further messages will be sent unless you opt in again.

Help

For help, reply HELP or contact us using the information below.

Supported Carriers

Wireless carriers are not liable for delayed or undelivered messages.

Privacy

Your information will be handled in accordance with our Privacy Policy.
${privacyLine}
${termsLine}
${smsTermsLine}

Last Updated: ${lastUpdated}

Contact Information

${company}
Email: ${email}
Phone: ${phone}`,
    },
  ];
}

function legalPagesJson(data) {
  return legalPageDocuments(data).reduce((pages, page) => {
    pages[page.fileName] = page.text;
    return pages;
  }, {});
}

function renderLegalPageCopy(data) {
  return `
    <section class="legal-copy-section" aria-label="Generated legal page copy">
      <div class="legal-copy-heading">
        <div>
          <h4>Generated Legal Page Copy</h4>
          <p>Company name, public brand, support email, support phone, and legal URLs are pulled from this intake packet.</p>
        </div>
        <button class="button small" type="button" data-download-all-legal>Download All</button>
      </div>
      <div class="legal-copy-grid">
        ${legalPageDocuments(data).map((page) => `
          <article class="legal-copy-card">
            <div class="legal-copy-card-heading">
              <h5>${escapeHtml(page.title)}</h5>
              <div class="mini-actions">
                <button class="button small" type="button" data-copy-legal-page="${escapeHtml(page.id)}">Copy</button>
                <button class="button small" type="button" data-download-legal-page="${escapeHtml(page.id)}">Download</button>
              </div>
            </div>
            <pre>${escapeHtml(page.text)}</pre>
          </article>
        `).join("")}
      </div>
    </section>
  `;
}

function renderOperationalChecks(data) {
  const a2pStatus = checkStatusText(a2pReadinessChecks(data));
  const legalStatus = checkStatusText(legalCopyChecks(data));
  const einNote = requiresEin(data) && !hasData(data, "ein")
    ? `<div class="inline-warning packet-warning"><strong>EIN needed:</strong> Add an EIN before submitting if this business needs more than one sending number or is registering as an LLC, corporation, partnership, or other entity.</div>`
    : "";

  return `
    <section class="review-checks">
      <article class="review-check-card">
        <div class="review-check-heading">
          <h4>A2P Submission Readiness</h4>
          <span>${a2pStatus.complete}/${a2pStatus.total} complete</span>
        </div>
        <ul>${renderCheckRows(a2pReadinessChecks(data), { showDescription: true })}</ul>
      </article>
      <article class="review-check-card">
        <div class="review-check-heading">
          <h4>Legal Copy Status Checks</h4>
          <span>${legalStatus.complete}/${legalStatus.total} complete</span>
        </div>
        <ul>${renderCheckRows(legalCopyChecks(data), { showDescription: true })}</ul>
      </article>
      ${einNote}
    </section>
  `;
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

function textSection(title, rows) {
  const body = rows.map(([label, value]) => `${label}: ${displayValue(value)}`).join("\n");
  return `${title}\n${"-".repeat(title.length)}\n${body}`;
}

function textList(title, items) {
  const list = asList(items);
  const body = list.length ? list.map((item) => `- ${item}`).join("\n") : "- None selected";
  return `${title}\n${"-".repeat(title.length)}\n${body}`;
}

function checkListText(title, checks) {
  return `${title}\n${"-".repeat(title.length)}\n${checks.map((check) => {
    return `${check.complete ? "[x]" : "[ ]"} ${check.label}: ${check.description}`;
  }).join("\n")}`;
}

function cleanLaunchPacketText(data, options = {}) {
  const includeLegalPages = options.includeLegalPages === true;
  const agentName = [data.firstName, data.lastName].filter(Boolean).join(" ") || "New Agent";
  const generated = new Date().toLocaleString();

  return [
    `${agentName} Launch Packet`,
    `Generated: ${generated}`,
    "",
    textSection("Agent Record", [
      ["Agent record ID", data.launchRecordId],
      ["Branding model", data.brandingModel],
      ["Agent email", data.agentEmail],
      ["Agent phone", data.agentPhone],
      ["Target launch date", data.targetLaunchDate],
      ["Internal owner", data.internalOwner],
      ["Priority", data.priority],
      ["License number", data.licenseNumber],
      ["NPN", data.npn],
      ["Agent-facing notes", data.agentNotes],
    ]),
    textSection("A2P Business Profile", [
      ["Legal business name", data.legalBusinessName],
      ["DBA / public brand", data.dbaName],
      ["EIN / tax ID", data.ein],
      ["Business type", data.businessType],
      ["Business address", [data.businessAddress, data.businessCity, data.businessState, data.businessZip].filter(Boolean).join(", ")],
      ["Support email", data.supportEmail],
      ["Support phone", data.supportPhone],
    ]),
    textSection("Website Build", [
      ["Preferred website URL", data.preferredDomain],
      ["Current website/domain", data.hasCurrentWebsite],
      ["Current website URL", data.currentWebsiteUrl],
      ["Website/domain owner", data.domainOwnerName],
      ["Owner email", data.domainOwnerEmail],
      ["Owner phone", data.domainOwnerPhone],
      ["Existing GHL", data.existingGhl],
      ["GHL location ID", data.ghlLocationId],
      ["Calendar link", data.calendarLink],
      ["Headshot link", data.headshotLink],
      ["Service areas", data.serviceAreas],
      ["Short bio", data.agentBio],
      ["Website notes", data.websiteNotes],
    ]),
    textList("Requested Pages", data.pages),
    textList("Services To Show", data.services),
    textSection("A2P Packet", [
      ["Campaign use case", data.campaignUseCase],
      ["Sending number", data.sendingNumber],
      ["Requested sending number count", data.requestedNumberCount],
      ["A2P status", data.a2pStatus],
      ["Message frequency", data.messageFrequency],
      ["Privacy Policy URL", data.privacyUrl],
      ["Terms URL", data.termsUrl],
      ["SMS Terms URL", data.smsTermsUrl],
      ["Opt-in page URL", data.optInPageUrl],
      ["Screenshot packet URL", data.screenshotPacketUrl],
      ["Consent checkbox text", data.consentText],
      ["Message flow", data.messageFlow],
    ]),
    textSection("SMS Templates", [
      ["Opt-in confirmation", data.optInConfirmation],
      ["HELP response", data.helpResponse],
      ["STOP response", data.stopResponse],
      ["Sample message 1", data.sampleMessage1],
      ["Sample message 2", data.sampleMessage2],
    ]),
    textSection("A2P Review Notes", [
      ["A2P notes", data.a2pNotes],
    ]),
    textList("Acknowledgements", data.acknowledgements),
    checkListText("A2P Submission Readiness", a2pReadinessChecks(data)),
    checkListText("Legal Copy Status Checks", legalCopyChecks(data)),
    ...(includeLegalPages ? legalPageDocuments(data).map((page) => `${page.title}\n${"=".repeat(page.title.length)}\n${page.text}`) : []),
  ].join("\n\n");
}

function renderCleanPacketPreview(data) {
  return `
    <section class="clean-packet-card" aria-label="Clean launch packet preview">
      <div class="legal-copy-card-heading">
        <h4>Clean Launch Packet Preview</h4>
        <div class="mini-actions">
          <button class="button small" type="button" data-copy-clean-preview>Copy</button>
          <button class="button small" type="button" data-download-clean-preview>Download</button>
        </div>
      </div>
      <pre>${escapeHtml(cleanLaunchPacketText(data))}</pre>
    </section>
  `;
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
      ["Agent-facing notes", data.agentNotes],
    ])}
    ${packetSection("A2P Business Profile", [
      ["Legal business name", data.legalBusinessName],
      ["DBA / public brand", data.dbaName],
      ["EIN / tax ID", data.ein],
      ["Business type", data.businessType],
      ["Business address", [data.businessAddress, data.businessCity, data.businessState, data.businessZip].filter(Boolean).join(", ")],
      ["Support email", data.supportEmail],
      ["Support phone", data.supportPhone],
    ])}
    ${packetSection("Website Build", [
      ["Preferred website URL", data.preferredDomain],
      ["Current website/domain", data.hasCurrentWebsite],
      ["Current website URL", data.currentWebsiteUrl],
      ["Website/domain owner", data.domainOwnerName],
      ["Owner email", data.domainOwnerEmail],
      ["Owner phone", data.domainOwnerPhone],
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
      ["Requested sending number count", data.requestedNumberCount],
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
    ${renderOperationalChecks(data)}
    ${renderCleanPacketPreview(data)}
    ${renderLegalPageCopy(data)}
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
  data.legalPageCopy = legalPagesJson(data);
  data.a2pReadinessChecks = a2pReadinessChecks(data);
  data.legalCopyChecks = legalCopyChecks(data);
  data.cleanLaunchPacket = cleanLaunchPacketText(data);
  data.cleanLaunchPacketWithLegalPages = cleanLaunchPacketText(data, { includeLegalPages: true });
  const agent = [data.firstName, data.lastName].filter(Boolean).join("-").toLowerCase() || "agent";
  downloadTextFile(`gss-a2p-intake-${agent}.json`, JSON.stringify(data, null, 2), "application/json");
}

function downloadTextFile(fileName, text, type = "text/plain") {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function agentNameFromData(data) {
  return [data.firstName, data.lastName].filter(Boolean).join(" ") || "New Agent";
}

function agentSlugFromData(data) {
  return agentNameFromData(data).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "agent";
}

function activeMissingRequiredField() {
  return uniqueRequiredFields().find((field) => !fieldIsComplete(field));
}

function activeInvalidField() {
  validateUrlFields();
  return Array.from(document.querySelectorAll("[data-intake-form] input[name], [data-intake-form] select[name], [data-intake-form] textarea[name]"))
    .find((field) => isFieldActiveForCurrentRole(field) && !field.checkValidity());
}

function validateActiveFields() {
  const missingField = activeInvalidField() || activeMissingRequiredField();
  if (!missingField) return true;

  focusField(missingField);
  missingField.reportValidity?.();
  if (agentSubmitStatus && isAgentMode()) {
    const action = missingField.validity?.valueMissing ? "complete" : "review";
    agentSubmitStatus.textContent = `Please ${action} ${labelFor(missingField)} before submitting.`;
  }
  return false;
}

function buildAgentSubmission() {
  const data = collectFormData({ includeAdmin: false });
  const submittedAt = new Date().toISOString();
  return {
    submissionType: "gss-agent-intake",
    schemaVersion: submissionSchemaVersion,
    submittedAt,
    submittedBy: "agent",
    recipient: submissionRecipient,
    agentName: agentNameFromData(data),
    agentEmail: cleanValue(data.agentEmail),
    companyName: legalCompanyName(data),
    data,
  };
}

function downloadAgentSubmission() {
  if (isAgentMode() && !validateActiveFields()) return;
  const submission = buildAgentSubmission();
  downloadTextFile(
    `gss-agent-intake-${agentSlugFromData(submission.data)}.json`,
    JSON.stringify(submission, null, 2),
    "application/json"
  );
  if (agentSubmitStatus) {
    agentSubmitStatus.textContent = "Backup JSON downloaded. Send this file to GSS if requested.";
  }
}

function encodeNetlifySubmission(submission) {
  const formData = new FormData();
  const json = JSON.stringify(submission, null, 2);
  const fileName = `gss-agent-intake-${agentSlugFromData(submission.data)}.json`;
  const file = new Blob([json], { type: "application/json" });

  formData.set("form-name", submissionFormName);
  formData.set("recipient", submissionRecipient);
  formData.set("agent_name", submission.agentName);
  formData.set("agent_email", submission.agentEmail);
  formData.set("company_name", submission.companyName);
  formData.set("submitted_at", submission.submittedAt);
  formData.set("submission_file_note", "Submission JSON was uploaded as a file with this form entry.");
  formData.set("submission_json_file", file, fileName);
  return formData;
}

async function submitAgentIntake() {
  if (!validateActiveFields()) return;

  const submission = buildAgentSubmission();
  if (agentSubmitButton) agentSubmitButton.disabled = true;
  if (agentSubmitStatus) agentSubmitStatus.textContent = "Submitting your intake to GSS...";

  try {
    const response = await fetch("/", {
      method: "POST",
      body: encodeNetlifySubmission(submission),
    });

    if (!response.ok) throw new Error("Submission failed");

    if (agentSubmitStatus) {
      agentSubmitStatus.textContent = "Your intake has been submitted to GSS. Please download the backup copy and keep it for your records.";
    }
    if (agentSubmitButton) agentSubmitButton.hidden = true;
    temporaryButtonText(agentSubmitButton, "Submitted");
  } catch {
    if (agentSubmitStatus) {
      agentSubmitStatus.textContent = "Automatic submission did not complete. Please download the backup copy and send it to GSS.";
    }
    downloadAgentSubmission();
  } finally {
    if (agentSubmitButton && !agentSubmitButton.hidden) agentSubmitButton.disabled = false;
  }
}

function normalizeImportedSubmission(json) {
  if (typeof json === "string") {
    try {
      return normalizeImportedSubmission(JSON.parse(json));
    } catch {
      return json;
    }
  }

  if (json?.submissionType === "gss-agent-intake" && json.data) return json.data;
  if (json?.submission_json) return normalizeImportedSubmission(json.submission_json);
  if (json?.data?.submission_json) return normalizeImportedSubmission(json.data.submission_json);
  if (json?.formData?.submission_json) return normalizeImportedSubmission(json.formData.submission_json);
  if (json?.submission?.data) return normalizeImportedSubmission(json.submission);
  return json;
}

function importSubmissionData(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Imported file does not contain usable intake data.");
  }

  const before = collectFormData();
  setFormData(data);
  syncConditionalFields();
  markRequiredFields();
  saveDraft();
  updateProgress();
  generatePacket();

  const after = collectFormData();
  const importedCount = Object.keys(data || {}).filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key])).length;
  if (roleStatus) {
    roleStatus.textContent = `Imported agent JSON and updated ${importedCount} field${importedCount === 1 ? "" : "s"} for review.`;
  }
  document.querySelector("#review")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function handleAgentJsonImport(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const json = JSON.parse(await file.text());
    importSubmissionData(normalizeImportedSubmission(json));
  } catch {
    if (roleStatus) roleStatus.textContent = "That JSON file could not be imported. Please confirm it is an agent submission file.";
  } finally {
    event.target.value = "";
  }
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

async function copyLegalPage(pageId, button) {
  const data = collectFormData();
  const page = legalPageDocuments(data).find((item) => item.id === pageId);
  if (!page) return;

  try {
    await navigator.clipboard.writeText(page.text);
    temporaryButtonText(button, "Copied");
  } catch {
    temporaryButtonText(button, "Copy failed");
  }
}

async function copyCleanPacket() {
  const data = generatePacket();
  try {
    await navigator.clipboard.writeText(cleanLaunchPacketText(data));
    temporaryButtonText("#copyCleanPacket", "Copied");
  } catch {
    temporaryButtonText("#copyCleanPacket", "Copy failed");
  }
}

function downloadCleanPacket() {
  const data = generatePacket();
  const agent = [data.firstName, data.lastName].filter(Boolean).join("-").toLowerCase() || "agent";
  downloadTextFile(`gss-launch-packet-${agent}.txt`, cleanLaunchPacketText(data));
}

function downloadLegalPage(pageId, button) {
  const data = collectFormData();
  const page = legalPageDocuments(data).find((item) => item.id === pageId);
  if (!page) return;
  downloadTextFile(`${page.fileName}.txt`, page.text);
  temporaryButtonText(button, "Downloaded");
}

function legalPagesBundleText(data) {
  return legalPageDocuments(data)
    .map((page) => `${page.title}\n${"=".repeat(page.title.length)}\n${page.text}`)
    .join("\n\n\n");
}

function downloadLegalPages(target) {
  const data = generatePacket();
  const agent = [data.firstName, data.lastName].filter(Boolean).join("-").toLowerCase() || "agent";
  downloadTextFile(`gss-legal-pages-${agent}.txt`, legalPagesBundleText(data));
  if (target) temporaryButtonText(target, "Downloaded");
}

async function copyCleanPreview(button) {
  const data = collectFormData();
  try {
    await navigator.clipboard.writeText(cleanLaunchPacketText(data));
    temporaryButtonText(button, "Copied");
  } catch {
    temporaryButtonText(button, "Copy failed");
  }
}

function temporaryButtonText(target, text) {
  const button = typeof target === "string" ? document.querySelector(target) : target;
  if (!button) return;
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

function cleanLabelText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .replace(/\s*\*+\s*$/g, "")
    .trim();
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

function focusField(field) {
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

function focusRequiredField(key) {
  focusField(requiredFieldMap.get(key));
}

function focusFieldByName(name) {
  if (!name) return;
  const field = document.querySelector(`[name="${CSS.escape(name)}"]`);
  focusField(field);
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
    return cleanLabelText(strong?.textContent || control.name);
  }

  const textParts = [];
  for (const node of label.childNodes) {
    if (node === control) continue;
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent.replace(/\s+/g, " ").trim();
      if (text) textParts.push(text);
    } else if (
      node.nodeType === Node.ELEMENT_NODE
      && !node.classList?.contains("field-help")
      && !node.classList?.contains("required-marker")
    ) {
      const tagName = node.tagName.toLowerCase();
      if (!["input", "select", "textarea", "button"].includes(tagName)) {
        const text = node.textContent.replace(/\s+/g, " ").trim();
        if (text) textParts.push(text);
      }
    }
  }

  return cleanLabelText(textParts.join(" ") || control.name);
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
  for (const marker of document.querySelectorAll("[data-intake-form] .required-marker")) {
    marker.remove();
  }
  for (const label of document.querySelectorAll("[data-intake-form] .is-required-label")) {
    label.classList.remove("is-required-label");
  }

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
      } else if (node.nodeType === Node.ELEMENT_NODE && node.classList?.contains("required-marker")) {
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
document.addEventListener("click", (event) => {
  for (const menu of document.querySelectorAll(".action-menu[open]")) {
    if (!menu.contains(event.target)) menu.removeAttribute("open");
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeOpenHelpers();
  if (event.key === "Escape") {
    for (const menu of document.querySelectorAll(".action-menu[open]")) {
      menu.removeAttribute("open");
    }
  }
});

document.querySelector("#selectAgentRole")?.addEventListener("click", () => {
  setWorkflowRole("agent");
  loadDraft();
  syncConditionalFields();
  markRequiredFields();
  updateProgress();
  document.querySelector("#launch-record")?.scrollIntoView({ behavior: "smooth", block: "start" });
});

document.querySelector("#selectAdminRole")?.addEventListener("click", showAdminLogin);

adminLogin?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (adminPassword?.value === adminPasswordValue) {
    clearIntakeForms();
    setWorkflowRole("admin");
    packetOutput.innerHTML = "<h3>Import an agent JSON file to begin.</h3><p>GSS admin mode starts with a blank workspace so older agent sessions do not appear here.</p>";
    document.querySelector("#review")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }

  if (adminLoginMessage) adminLoginMessage.textContent = "Password did not match. Please try again.";
  adminPassword?.focus();
});

for (const currentForm of forms) {
  currentForm.addEventListener("input", () => {
    syncConditionalFields();
    markRequiredFields();
    updateProgress();
    saveDraft();
  });

  currentForm.addEventListener("change", () => {
    syncConditionalFields();
    markRequiredFields();
    updateProgress();
    saveDraft();
  });
}

for (const field of document.querySelectorAll('[data-intake-form] input[type="url"]')) {
  field.addEventListener("blur", () => {
    field.value = cleanValue(field.value);
    validateUrlField(field);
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
document.querySelector("#copyCleanPacket").addEventListener("click", copyCleanPacket);
document.querySelector("#downloadCleanPacket").addEventListener("click", downloadCleanPacket);
document.querySelector("#downloadLegalPages").addEventListener("click", (event) => downloadLegalPages(event.currentTarget));
agentSubmitButton?.addEventListener("click", submitAgentIntake);
downloadAgentSubmissionButton?.addEventListener("click", downloadAgentSubmission);
importAgentJson?.addEventListener("change", handleAgentJsonImport);
document.querySelector(".action-menu-list")?.addEventListener("click", (event) => {
  if (!event.target.closest("button")) return;
  window.setTimeout(() => {
    event.currentTarget.closest(".action-menu")?.removeAttribute("open");
  }, 0);
});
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
packetOutput.addEventListener("click", (event) => {
  const copyButton = event.target.closest("[data-copy-legal-page]");
  if (copyButton) {
    copyLegalPage(copyButton.dataset.copyLegalPage, copyButton);
    return;
  }

  const downloadButton = event.target.closest("[data-download-legal-page]");
  if (downloadButton) {
    downloadLegalPage(downloadButton.dataset.downloadLegalPage, downloadButton);
    return;
  }

  const downloadAllButton = event.target.closest("[data-download-all-legal]");
  if (downloadAllButton) {
    downloadLegalPages(downloadAllButton);
    return;
  }

  const cleanCopyButton = event.target.closest("[data-copy-clean-preview]");
  if (cleanCopyButton) {
    copyCleanPreview(cleanCopyButton);
    return;
  }

  const cleanDownloadButton = event.target.closest("[data-download-clean-preview]");
  if (cleanDownloadButton) {
    downloadCleanPacket();
    temporaryButtonText(cleanDownloadButton, "Downloaded");
    return;
  }

  const checkButton = event.target.closest("[data-check-target]");
  const target = checkButton?.dataset.checkTarget;
  if (target) focusFieldByName(target);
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
  clearIntakeForms();
  packetOutput.innerHTML = "<h3>Launch packet will appear here.</h3><p>Complete the forms and select Generate Packet.</p>";
});

seedGeneratedSmsValues();
syncConditionalFields();
restoreWorkflowRole();
updateProgress();
setupActiveNav();
loadFieldHelpers();
