const BACKEND_URL = window.location.port === "5500" ? "http://localhost:3001" : "";

let schemeData = {
    scheme_id: "EBC_DTE",
    scheme_name: "Rajarshi Chhatrapati Shahu Maharaj Shikshan Shulkh Shishyavrutti Yojna (EBC)",
    required_fields: {},
    documents_required: [],
    rules: {}
};

async function fetchSchemeData() {
    try {
        const res = await fetch(`${BACKEND_URL}/api/v1/schemes/EBC_DTE`);
        const data = await res.json();
        schemeData = data;
        // Rebuild dynamic UI
        document.getElementById("docChecklist").innerHTML = "";
        document.getElementById("docUploadArea").innerHTML = "";
        buildDocChecklist();
        buildDocUploads();
    } catch (e) {
        console.error("Failed to fetch scheme data:", e);
    }
}

let userData = {
    personal: {},
    address: { permanent: {}, correspondence: {} },
    income: {},
    domicile: {},
    caste: {},
    eligibility: {},
    parents: {},
    education: { ssc: {}, hsc: {}, current: {} },
    hostel: {},
    additional: {},
    documents: {}
};

let currentStep = 0;
const totalSteps = 5;

// === INIT ===
document.addEventListener("DOMContentLoaded", async () => {
    await fetchSchemeData();
    bindInputs();
    updateProgress();
});

// === DATA BINDING ===
function bindInputs() {
    const inputs = document.querySelectorAll("[data-section][data-field]");
    inputs.forEach(el => {
        const evt = el.type === "checkbox" ? "change" : "input";
        el.addEventListener(evt, () => {
            const sec = el.dataset.section;
            const fld = el.dataset.field;
            let val = el.type === "checkbox" ? (el.checked ? "Yes" : "No") : el.value;
            updateData(sec, fld, val);
        });
    });
}

function updateData(section, field, value) {
    const parts = section.split(".");
    let ref = userData;
    for (const p of parts) {
        if (!ref[p]) ref[p] = {};
        ref = ref[p];
    }
    ref[field] = value;
}

// === DOCUMENT CHECKLIST (SIDEBAR) ===
function buildDocChecklist() {
    const ul = document.getElementById("docChecklist");
    schemeData.documents_required.forEach(doc => {
        const li = document.createElement("li");
        li.id = "doc-check-" + doc.replace(/\s/g, "_");
        li.textContent = doc;
        ul.appendChild(li);
    });
}

// === DOCUMENT UPLOAD AREA ===
function buildDocUploads() {
    const area = document.getElementById("docUploadArea");
    schemeData.documents_required.forEach(doc => {
        const div = document.createElement("div");
        div.className = "doc-upload-item";
        const lbl = document.createElement("label");
        lbl.textContent = doc + " *";
        const inp = document.createElement("input");
        inp.type = "file";
        inp.accept = ".pdf,.jpg,.png";
        inp.dataset.doc = doc;
        inp.addEventListener("change", () => {
            if (inp.files.length > 0) {
                userData.documents[doc] = inp.files[0].name;
                const chk = document.getElementById("doc-check-" + doc.replace(/\s/g, "_"));
                if (chk) chk.classList.add("uploaded");
            } else {
                delete userData.documents[doc];
                const chk = document.getElementById("doc-check-" + doc.replace(/\s/g, "_"));
                if (chk) chk.classList.remove("uploaded");
            }
        });
        div.appendChild(lbl);
        div.appendChild(inp);
        area.appendChild(div);
    });
}

// === STEP NAVIGATION ===
function nextStep(cur) {
    collectStepData(cur);
    clearErrors();
    if (cur < totalSteps - 1) {
        showStep(cur + 1);
    }
}

function prevStep(cur) {
    if (cur > 0) showStep(cur - 1);
}

function showStep(n) {
    document.querySelectorAll(".form-section").forEach(s => s.classList.remove("active"));
    const target = document.getElementById("step-" + n);
    if (target) target.classList.add("active");

    currentStep = n;
    updateProgress();
    updateSidebar();
    window.scrollTo({ top: 200, behavior: "smooth" });
}

function updateProgress() {
    const pct = currentStep === 0 ? 0 : (currentStep / (totalSteps - 1)) * 100;
    document.getElementById("progressFill").style.width = pct + "%";

    document.querySelectorAll(".step").forEach((s, i) => {
        s.classList.remove("active", "completed");
        if (i < currentStep) s.classList.add("completed");
        if (i === currentStep) s.classList.add("active");
    });
}

function updateSidebar() {
    document.querySelectorAll(".sidebar-menu li").forEach((li, i) => {
        li.classList.remove("active", "completed");
        if (i < currentStep) li.classList.add("completed");
        if (i === currentStep) li.classList.add("active");
    });

    // Click handler for sidebar
    document.querySelectorAll(".sidebar-menu li").forEach(li => {
        li.onclick = () => {
            const s = parseInt(li.dataset.step);
            if (!isNaN(s)) showStep(s);
        };
    });
}

function collectStepData(step) {
    const section = document.getElementById("step-" + step);
    if (!section) return;
    const inputs = section.querySelectorAll("[data-section][data-field]");
    inputs.forEach(el => {
        const sec = el.dataset.section;
        const fld = el.dataset.field;
        let val = el.type === "checkbox" ? (el.checked ? "Yes" : "No") : el.value;
        if (val !== "" && val !== "No" || el.type === "checkbox") {
            updateData(sec, fld, val);
        }
    });
}

// === CONDITIONAL TOGGLE ===
function toggleCorrespondence(cb) {
    const fields = document.getElementById("corrAddressFields");
    if (cb.checked) {
        fields.style.display = "none";
        updateData("address.correspondence", "same_as_permanent", "Yes");
        // Copy permanent to correspondence
        const perm = userData.address.permanent;
        for (const k in perm) {
            userData.address.correspondence[k] = perm[k];
        }
    } else {
        fields.style.display = "block";
        updateData("address.correspondence", "same_as_permanent", "No");
    }
}

function toggleIncomeCert(sel) {
    const show = sel.value === "Yes";
    document.querySelectorAll(".income-cert-field").forEach(el => {
        el.style.display = show ? "flex" : "none";
    });
}

function toggleDomicileCert(sel) {
    const show = sel.value === "Yes";
    document.querySelectorAll(".domicile-cert-field").forEach(el => {
        el.style.display = show ? "flex" : "none";
    });
}

function toggleRenewal(sel) {
    const show = sel.value === "Yes";
    document.querySelectorAll(".renewal-field").forEach(el => {
        el.style.display = show ? "flex" : "none";
    });
}

// === VALIDATION ===
function validateForm() {
    collectStepData(currentStep);
    const missing = [];
    walkRequired(schemeData.required_fields, userData, "", missing);
    const missingDocs = getMissingDocs();
    const eligResult = checkEligibility();
    return { missing, missingDocs, eligResult };
}

function walkRequired(schema, data, prefix, missing) {
    if (Array.isArray(schema)) {
        for (const f of schema) {
            const path = prefix ? prefix + "." + f : f;
            if (shouldSkipField(path)) continue;
            const val = getNestedVal(data, path);
            if (val === undefined || val === null || val === "") {
                missing.push(path);
            }
        }
        return;
    }
    for (const [key, sub] of Object.entries(schema)) {
        const p = prefix ? prefix + "." + key : key;
        if (shouldSkipSection(p)) continue;
        walkRequired(sub, data, p, missing);
    }
}

function shouldSkipSection(path) {
    if (path === "address.correspondence") {
        return userData.address.correspondence.same_as_permanent === "Yes";
    }
    return false;
}

function shouldSkipField(path) {
    if (path === "income.income_certificate_no") {
        return userData.income.has_income_certificate !== "Yes";
    }
    if (path === "domicile.domicile_certificate_no") {
        return userData.domicile.has_domicile_certificate !== "Yes";
    }
    if (path === "additional.previous_application_id") {
        return userData.additional.is_renewal !== "Yes";
    }
    return false;
}

function getNestedVal(obj, path) {
    return path.split(".").reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), obj);
}

function getMissingDocs() {
    const missing = [];
    for (const doc of schemeData.documents_required) {
        if (!userData.documents[doc]) missing.push(doc);
    }
    return missing;
}

function checkEligibility() {
    const failures = [];
    const rules = schemeData.eligibility_rules || schemeData.rules || {};
    const income = parseFloat(userData.income.family_income);
    if (!isNaN(income) && income > rules.max_income) {
        failures.push("Income exceeds limit of ₹" + rules.max_income);
    }
    if (rules.domicile_required && userData.domicile.is_domicile !== "Yes") {
        if (userData.domicile.is_domicile === "No") {
            failures.push("Maharashtra domicile is required");
        }
    }
    const ben = parseInt(userData.additional.family_beneficiaries);
    if (!isNaN(ben) && ben > rules.max_family_beneficiaries) {
        failures.push("Family beneficiaries exceed limit of " + rules.max_family_beneficiaries);
    }
    return { pass: failures.length === 0, failures };
}

// === CLEAR ERRORS ===
function clearErrors() {
    document.querySelectorAll(".error").forEach(el => el.classList.remove("error"));
    const vb = document.getElementById("validationResult");
    vb.style.display = "none";
}

function highlightErrors(missingPaths) {
    missingPaths.forEach(path => {
        const parts = path.split(".");
        const field = parts[parts.length - 1];
        const section = parts.slice(0, -1).join(".");
        const el = document.querySelector(`[data-section="${section}"][data-field="${field}"]`)
            || document.querySelector(`[data-section="${parts[0]}"][data-field="${field}"]`);
        if (el) el.classList.add("error");
    });
}

// === SUBMIT ===
async function submitForm() {
    clearErrors();
    const { missing, missingDocs, eligResult } = validateForm();

    const payload = {
        scheme_id: "EBC_DTE",
        user_data: userData,
        documents: userData.documents
    };

    try {
        const res = await fetch(`${BACKEND_URL}/api/v1/applications`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const createResult = await res.json();

        if (res.status === 201 && createResult.application_id) {
            // Validate on server
            const valRes = await fetch(`${BACKEND_URL}/api/v1/validate`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ application_id: createResult.application_id })
            });

            const valResult = await valRes.json();
            valResult.application_id = createResult.application_id;

            if (valResult.status === "valid") {
                showModal({ status: "success", message: "Application submitted successfully!", application_id: valResult.application_id }, true);
            } else {
                highlightErrors(valResult.missing_fields || []);
                const mappedResult = {
                    status: "invalid",
                    missing_fields: valResult.missing_fields || [],
                    missing_documents: valResult.missing_documents || [],
                    eligibility_failures: valResult.eligibility_reasons || []
                };
                showValidationBox(mappedResult);
                showModal(mappedResult, false);
            }
        } else {
            alert("Error creating application: " + (createResult.error || "Unknown"));
        }

    } catch (e) {
        console.error("Submission failed:", e);
        alert("Failed to submit application.");
    }
}

function showValidationBox(result) {
    const vb = document.getElementById("validationResult");
    vb.style.display = "block";

    let html = "";
    if (result.missing_fields.length > 0) {
        html += `<h4>⚠ Missing Fields (${result.missing_fields.length})</h4><ul>`;
        result.missing_fields.forEach(f => { html += `<li>${f}</li>`; });
        html += "</ul>";
    }
    if (result.missing_documents.length > 0) {
        html += `<h4>📄 Missing Documents (${result.missing_documents.length})</h4><ul>`;
        result.missing_documents.forEach(d => { html += `<li>${d}</li>`; });
        html += "</ul>";
    }
    if (result.eligibility_failures.length > 0) {
        html += `<h4>❌ Eligibility Failures</h4><ul>`;
        result.eligibility_failures.forEach(e => { html += `<li>${e}</li>`; });
        html += "</ul>";
    }
    vb.innerHTML = html;
    vb.className = "validation-box warn";
}

// === MODAL ===
function showModal(data, success) {
    const modal = document.getElementById("resultModal");
    const header = document.getElementById("modalHeader");
    const body = document.getElementById("modalBody");

    header.textContent = success ? "✅ Application Submitted" : "⚠ Validation Failed";
    header.className = "modal-header " + (success ? "success" : "fail");
    body.textContent = JSON.stringify(data, null, 2);

    modal.classList.add("show");
}

function closeModal() {
    document.getElementById("resultModal").classList.remove("show");
}
