document.addEventListener("DOMContentLoaded", async () => {
"use strict";

// ==========================================
// 1. SUPABASE CONNECTION
// ==========================================

const supabase = window.clinicCareSupabase;

if (!supabase) {
    console.error("ClinicCare Supabase client is missing.");
    alert("Database connection failed. Check supabase-client.js.");
    return;
}

// ==========================================
// 2. DOM ELEMENT HELPER
// ==========================================

const getElement = id => document.getElementById(id);

const currentUser = {
    id: null,
    fullName: "",
    email: "",
    role: "",
    isActive: false
};

let staffRecords = [];
let clinicSettingsId = null;

const allowedRoles = [
    "admin",
    "doctor",
    "nurse",
    "receptionist"
];

// ==========================================
// 3. MESSAGE HELPER
// ==========================================

function showMessage(element, message, isError = false) {
    if (!element) return;

    element.textContent = message;
    element.style.display = "block";
    element.style.color = isError ? "#b42318" : "#146c43";

    setTimeout(() => {
        element.style.display = "none";
    }, 5000);
}

// ==========================================
// 4. HTML SAFETY HELPER
// ==========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

// ==========================================
// 5. BUTTON LOADING HELPER
// ==========================================

function setButtonLoading(button, loading, loadingText = "Saving...") {
    if (!button) return;

    if (loading) {
        button.dataset.originalText = button.textContent;
        button.disabled = true;
        button.textContent = loadingText;
    } else {
        button.disabled = false;
        button.textContent =
            button.dataset.originalText || "Save";
    }
}

// ==========================================
// 6. ROLE FORMATTING
// ==========================================

function formatRole(role) {
    if (!role) return "Unknown";

    return role.charAt(0).toUpperCase() +
        role.slice(1).toLowerCase();
}

// ==========================================
// 7. AUTHENTICATION AND USER PROFILE
// ==========================================

async function initializeUser() {
    try {
        const { data, error } = await supabase.auth.getUser();

        if (error || !data.user) {
            window.location.href = "index.html";
            return false;
        }

        const user = data.user;

        const { data: profile, error: profileError } =
            await supabase
                .from("staff")
                .select(`
                    id,
                    full_name,
                    email,
                    role,
                    is_active
                `)
                .eq("id", user.id)
                .maybeSingle();

        if (profileError) {
            console.error("Profile loading error:", profileError);
            alert("Unable to load your staff profile.");
            return false;
        }

        if (!profile || !profile.is_active) {
            alert("Your staff account is inactive or not registered.");
            await supabase.auth.signOut();
            window.location.href = "index.html";
            return false;
        }

        currentUser.id = user.id;
        currentUser.fullName =
            profile.full_name || user.email || "Staff";
        currentUser.email = profile.email || user.email || "";
        currentUser.role = profile.role;
        currentUser.isActive = profile.is_active;

        const nameElement = getElement("sidebarUserName");
        const roleElement = getElement("sidebarUserRole");

        if (nameElement) {
            nameElement.textContent = currentUser.fullName;
        }

        if (roleElement) {
            roleElement.textContent =
                formatRole(currentUser.role);
        }

        return true;

    } catch (error) {
        console.error("Authentication error:", error);
        alert("An unexpected authentication error occurred.");
        return false;
    }
}

// ==========================================
// 8. PERMISSION HELPERS
// ==========================================

function isAdmin() {
    return (
        currentUser.role === "admin" &&
        currentUser.isActive === true
    );
}

function configurePermissions() {
    const staffTab = document.querySelector(
        '[data-tab="staffManagement"]'
    );

    const saveSettingsButton = getElement("saveClinicSettings");

    if (!isAdmin()) {
        if (staffTab) {
            staffTab.hidden = true;
        }

        if (saveSettingsButton) {
            saveSettingsButton.disabled = true;
        }
    }
}

// ==========================================
// 9. LOAD CLINIC SETTINGS
// ==========================================

async function loadClinicSettings() {
    const message = getElement("clinicSettingsMessage");

    try {
        const { data, error } = await supabase
            .from("clinic_settings")
            .select("*")
            .limit(1)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            showMessage(
                message,
                "No clinic settings record was found.",
                true
            );
            return;
        }

        clinicSettingsId = data.id;

        getElement("clinicName").value =
            data.clinic_name || "";

        getElement("clinicEmail").value =
            data.clinic_email || "";

        getElement("clinicPhone").value =
            data.clinic_phone || "";

        getElement("clinicCurrency").value =
            data.currency || "UGX";

        getElement("clinicTimezone").value =
            data.timezone || "Africa/Kampala";

        getElement("clinicAddress").value =
            data.clinic_address || "";

    } catch (error) {
        console.error("Clinic settings loading error:", error);

        showMessage(
            message,
            "Unable to load clinic settings: " + error.message,
            true
        );
    }
}

// ==========================================
// 10. SAVE CLINIC SETTINGS
// ==========================================

async function saveClinicSettings(event) {
    event.preventDefault();

    if (!isAdmin()) {
        showMessage(
            getElement("clinicSettingsMessage"),
            "Only administrators can update clinic settings.",
            true
        );
        return;
    }

    const button = getElement("saveClinicSettings");
    const message = getElement("clinicSettingsMessage");

    const settings = {
        clinic_name: getElement("clinicName").value.trim(),
        clinic_email: getElement("clinicEmail").value.trim(),
        clinic_phone: getElement("clinicPhone").value.trim(),
        currency: getElement("clinicCurrency").value,
        timezone: getElement("clinicTimezone").value,
        clinic_address: getElement("clinicAddress").value.trim(),
        updated_by: currentUser.id,
        updated_at: new Date().toISOString()
    };

    if (!settings.clinic_name) {
        showMessage(
            message,
            "Please enter the clinic name.",
            true
        );
        return;
    }

    if (
        settings.clinic_email &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.clinic_email)
    ) {
        showMessage(
            message,
            "Please enter a valid clinic email address.",
            true
        );
        return;
    }

    setButtonLoading(button, true, "Saving...");

    try {
        let query;

        if (clinicSettingsId) {
            query = supabase
                .from("clinic_settings")
                .update(settings)
                .eq("id", clinicSettingsId);
        } else {
            query = supabase
                .from("clinic_settings")
                .insert(settings);
        }

        const { data, error } = await query
            .select()
            .single();

        if (error) throw error;

        clinicSettingsId = data.id;

        showMessage(
            message,
            "Clinic settings saved successfully."
        );

    } catch (error) {
        console.error("Saving clinic settings failed:", error);

        showMessage(
            message,
            "Unable to save settings: " + error.message,
            true
        );

    } finally {
        setButtonLoading(button, false);
    }
}

// PART 2 CONTINUES BELOW
