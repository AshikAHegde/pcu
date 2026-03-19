const express = require("express");
const uuid = require("uuid");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Request Logger
app.use((req, res, next) => {
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
    next();
});

// Enable CORS
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
    res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PATCH");
    if (req.method === "OPTIONS") return res.sendStatus(200);
    next();
});

app.use(express.static("frontend"));

// --- 1. DATA STORE ---
const apps = {};

// --- 2. SCHEMES DATA ---
const schemes = {
    EBC_DTE: {
        scheme_id: "EBC_DTE",
        scheme_name: "Rajarshi Chhatrapati Shahu Maharaj Shikshan Shulkh Shishyavrutti Yojna (EBC)",

        // --- FLAT VALIDATION ---
        // Empty array = Relaxed validation for testing. 
        // Add full paths (e.g., "personal.full_name") to make them mandatory.
        required_fields: [
            "personal.full_name", "personal.mobile", "personal.email", "personal.dob",
            "personal.gender", "personal.religion", "personal.marital_status", "personal.name_ssc",
            "address.permanent.address", "address.permanent.state", "address.permanent.district", "address.permanent.taluka", "address.permanent.village", "address.permanent.pincode",
            "address.correspondence.address", "address.correspondence.state", "address.correspondence.district", "address.correspondence.taluka", "address.correspondence.village", "address.correspondence.pincode",
            "income.has_income_certificate", "income.barcode", "income.family_income", "income.income_certificate_no", "income.issuing_authority", "income.issue_date",
            "domicile.is_domicile", "domicile.has_domicile_certificate", "domicile.relationship_type", "domicile.domicile_certificate_no", "domicile.issuing_authority", "domicile.issue_date",
            "caste.category",
            "eligibility.is_salaried", "eligibility.disability",
            "parents.father_alive", "parents.father_name", "parents.father_salaried", "parents.father_occupation", "parents.mother_alive", "parents.mother_name", "parents.mother_salaried",
            "education.ssc.percentage", "education.ssc.board", "education.ssc.passing_year",
            "education.hsc.percentage", "education.hsc.board", "education.hsc.passing_year",
            "education.current.course_name", "education.current.college_name", "education.current.year_of_study", "education.current.cet_score", "education.current.result", "education.current.fees_paid",
            "hostel.type",
            "additional.non_creamy_layer", "additional.family_beneficiaries", "additional.previous_application_id", "additional.undertaking", "additional.other_scholarship", "additional.tfws", "additional.ews", "additional.is_renewal"
        ],
        documents_required: [
            "Income Certificate", "Domicile Certificate", "SSC Marksheet",
            "HSC Marksheet", "CET Scorecard", "Fee Receipt", "Bonafide Certificate",
            "Undertaking Form", "Aadhaar Card", "Bank Passbook"
        ],
        eligibility_rules: {
            max_income: 800000,
            domicile_required: true,
            max_family_beneficiaries: 2
        }
    }
};

// --- 3. VALIDATOR HELPERS ---
const getVal = (obj, path) => {
    return path.split(".").reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), obj);
};

// Simplified Flat Array loop代替 (Deleted walkFields Recursion)
const getMissingFields = (scheme, data) => {
    const missing = [];
    if (!scheme.required_fields) return missing;

    scheme.required_fields.forEach(path => {
        if (shouldSkip(path, data)) return;
        const val = getVal(data, path);
        if (val === undefined || val === null || val === "") {
            missing.push(path);
        }
    });
    return missing;
};

const shouldSkip = (path, root) => {
    const incomeConditional = ["income.income_certificate_no", "income.issuing_authority", "income.issue_date", "income.barcode"];
    if (incomeConditional.includes(path)) return getVal(root, "income.has_income_certificate") !== true;

    const domicileConditional = ["domicile.domicile_certificate_no", "domicile.issuing_authority", "domicile.issue_date", "domicile.relationship_type"];
    if (domicileConditional.includes(path)) return getVal(root, "domicile.has_domicile_certificate") !== true;

    if (path === "additional.previous_application_id") return getVal(root, "additional.is_renewal") !== true;

    if (path.startsWith("address.correspondence")) {
        return getVal(root, "address.correspondence.same_as_permanent") === true;
    }
    return false;
};

const getMissingDocs = (scheme, docs) => {
    const missing = [];
    if (scheme.documents_required) {
        for (const d of scheme.documents_required) {
            if (!docs || !docs[d]) missing.push(d);
        }
    }
    return missing;
};

const checkEligibility = (scheme, data) => {
    const rules = scheme.eligibility_rules || {};
    const reasons = [];

    const income = getVal(data, "income.family_income");
    if (income !== undefined && income > rules.max_income) {
        reasons.push(`family_income exceeds ${rules.max_income}`);
    }

    if (rules.domicile_required) {
        const dom = getVal(data, "domicile.is_domicile");
        if (dom !== undefined && dom !== true) {
            reasons.push("domicile is required");
        }
    }

    const ben = getVal(data, "additional.family_beneficiaries");
    if (ben !== undefined && ben > rules.max_family_beneficiaries) {
        reasons.push(`family_beneficiaries exceeds ${rules.max_family_beneficiaries}`);
    }

    return { pass: reasons.length === 0, reasons };
};

// --- 4. SERVICE HELPERS ---
const createApplication = (schemeId, userData, documents) => {
    if (!schemes[schemeId]) return null;

    const id = uuid.v4();
    const appData = {
        id,
        scheme_id: schemeId,
        user_data: userData || {},
        documents: documents || {},
        status: "draft",
        created_at: new Date().toISOString()
    };
    apps[id] = appData;
    return { application_id: id, status: appData.status };
};

const getApplicationById = (id) => apps[id] || null;

const updateApplication = (id, patch) => {
    const appData = apps[id];
    if (!appData) return null;

    if (patch.user_data) appData.user_data = deepMerge(appData.user_data, patch.user_data);
    if (patch.documents) appData.documents = { ...appData.documents, ...patch.documents };

    apps[id] = appData;
    return appData;
};

const deepMerge = (target, source) => {
    const out = { ...target };
    for (const [k, v] of Object.entries(source)) {
        if (v && typeof v === "object" && !Array.isArray(v) && typeof out[k] === "object") {
            out[k] = deepMerge(out[k] || {}, v);
        } else {
            out[k] = v;
        }
    }
    return out;
};

// --- 5. ROUTES ---

// Schemes lists
app.get("/api/v1/schemes", (req, res) => {
    const list = Object.values(schemes).map(s => ({
        scheme_id: s.scheme_id,
        scheme_name: s.scheme_name
    }));
    res.json({ schemes: list });
});

app.get("/api/v1/schemes/:id", (req, res) => {
    const s = schemes[req.params.id];
    if (!s) return res.status(404).json({ error: "Scheme not found" });
    res.json(s);
});

// Applications
app.get("/api/v1/applications", (req, res) => {
    const list = Object.values(apps);
    res.json({ applications: list });
});

app.post("/api/v1/applications", (req, res) => {
    const { scheme_id, user_data, documents } = req.body;
    if (!scheme_id) return res.status(400).json({ error: "scheme_id required" });

    const result = createApplication(scheme_id, user_data, documents);
    if (!result) return res.status(404).json({ error: "Scheme not found" });

    res.status(201).json(result);
});

app.get("/api/v1/applications/:id", (req, res) => {
    const appData = getApplicationById(req.params.id);
    if (!appData) return res.status(404).json({ error: "Application not found" });
    res.json(appData);
});

app.patch("/api/v1/applications/:id", (req, res) => {
    const appData = updateApplication(req.params.id, req.body);
    if (!appData) return res.status(404).json({ error: "Application not found" });
    res.json(appData);
});

// Validate
app.post("/api/v1/validate", (req, res) => {
    const { application_id } = req.body;
    if (!application_id) return res.status(400).json({ error: "application_id required" });

    const appData = apps[application_id];
    if (!appData) return res.status(404).json({ error: "Application not found" });

    const scheme = schemes[appData.scheme_id];
    const missingFields = getMissingFields(scheme, appData.user_data);
    const missingDocs = getMissingDocs(scheme, appData.documents);
    const elig = checkEligibility(scheme, appData.user_data);

    const status = missingFields.length === 0 && missingDocs.length === 0 && elig.pass ? "valid" : "invalid";

    res.json({
        status,
        missing_fields: missingFields,
        missing_documents: missingDocs,
        eligibility: elig.pass ? "pass" : "fail",
        eligibility_reasons: elig.reasons
    });
});

app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: "Internal server error" });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
