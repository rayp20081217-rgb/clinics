document.addEventListener("DOMContentLoaded", async () => {

    "use strict";

    // ==========================================
    // 1. SUPABASE CONNECTION
    // ==========================================

    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        alert("Database connection failed. Check supabase-client.js.");
        return;
    }

    // ==========================================
    // 2. ELEMENT REFERENCES
    // ==========================================

    const getElement = (id) => document.getElementById(id);

    const clinicSettingsForm = getElement("clinicSettingsForm");
    const clinicSettingsMessage = getElement("clinicSettingsMessage");

    const staffManagement = getElement("staffManagement");
    const clinicSettings = getElement("clinicSettings");

    const staffTableBody = getElement("staffTableBody");
    const staffTableMessage = getElement("staffTableMessage");

    const staffForm = getElement("staffForm");
    const staffFormSection = getElement("staffFormSection");
    const staffFormMessage = getElement("staffFormMessage");

    let currentUser = null;
    let currentStaff = null;
    let staffRecords = [];
    let clinicSettingsRecord = null;

    // ==========================================
    // 3. HELPER FUNCTIONS
    // ==========================================

    function showMessage(element, message, isError = false) {

        if (!element) return;

        element.textContent = message;

        element.style.color = isError
            ? "#b42318"
            : "#146c43";
    }

    function escapeHTML(value) {

        return String(value ?? "").replace(
            /[&<>"']/g,
            character => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            })[character]
        );
    }

    function formatRole(role) {

        const roles = {
            admin: "Administrator",
            doctor: "Doctor",
            nurse: "Nurse",
            receptionist: "Receptionist"
        };

        return roles[role] || role;
    }

    function setButtonLoading(button, loading, loadingText = "Saving...") {

        if (!button) return;

        if (loading) {

            button.dataset.originalText = button.textContent;
            button.disabled = true;
            button.textContent = loadingText;

        } else {

            button.disabled = false;

            if (button.dataset.originalText) {
                button.textContent = button.dataset.originalText;
            }
        }
    }

    // ==========================================
    // 4. CHECK AUTHENTICATED USER
    // ==========================================

    async function initializeUser() {

        const {
            data: { user },
            error
        } = await supabase.auth.getUser();

        if (error || !user) {

            alert("Your session has expired. Please log in again.");

            window.location.href = "index.html";
            return false;
        }

        currentUser = user;

        const { data, error: staffError } = await supabase
            .from("staff")
            .select("id, full_name, email, role, is_active")
            .eq("id", user.id)
            .maybeSingle();

        if (staffError || !data) {

            alert("Your staff profile could not be verified.");
            return false;
        }

        currentStaff = data;

        if (!data.is_active) {

            alert("Your staff account is inactive.");
            return false;
        }

        const nameElement = getElement("sidebarUserName");
        const roleElement = getElement("sidebarUserRole");

        if (nameElement) {
            nameElement.textContent = data.full_name || "Clinic Staff";
        }

        if (roleElement) {
            roleElement.textContent = formatRole(data.role);
        }

        return true;
    }

    // ==========================================
    // 5. ADMINISTRATOR CHECK
    // ==========================================

    function isAdmin() {

        return currentStaff &&
               currentStaff.role === "admin" &&
               currentStaff.is_active === true;
    }

    function configurePermissions() {

        if (!isAdmin()) {

            const staffTab = document.querySelector(
                '[data-tab="staffManagement"]'
            );

            if (staffTab) {
                staffTab.hidden = true;
            }

            const saveButton = getElement("saveClinicSettings");

            if (saveButton) {
                saveButton.disabled = true;
            }

            showMessage(
                clinicSettingsMessage,
                "Only administrators can update clinic information.",
                true
            );
        }
    }

    // ==========================================
    // 6. LOAD CLINIC SETTINGS
    // ==========================================

    async function loadClinicSettings() {

        showMessage(
            clinicSettingsMessage,
            "Loading clinic information..."
        );

        const { data, error } = await supabase
            .from("clinic_settings")
            .select("*")
            .limit(1)
            .maybeSingle();

        if (error) {

            console.error("Settings loading error:", error);

            showMessage(
                clinicSettingsMessage,
                "Unable to load clinic settings.",
                true
            );

            return;
        }

        if (!data) {

            showMessage(
                clinicSettingsMessage,
                "No clinic settings record was found.",
                true
            );

            return;
        }

        clinicSettingsRecord = data;

        getElement("clinicName").value = data.clinic_name || "";
        getElement("clinicEmail").value = data.clinic_email || "";
        getElement("clinicPhone").value = data.clinic_phone || "";
        getElement("clinicAddress").value = data.clinic_address || "";
        getElement("clinicCurrency").value = data.currency || "UGX";
        getElement("clinicTimezone").value =
            data.timezone || "Africa/Kampala";

        showMessage(
            clinicSettingsMessage,
            "Clinic information loaded successfully."
        );
    }

    // ==========================================
    // 7. SAVE CLINIC SETTINGS
    // ==========================================

    async function saveClinicSettings(event) {

        event.preventDefault();

        if (!isAdmin()) {

            showMessage(
                clinicSettingsMessage,
                "Only administrators can save clinic settings.",
                true
            );

            return;
        }

        if (!clinicSettingsRecord) {

            showMessage(
                clinicSettingsMessage,
                "Clinic settings could not be identified.",
                true
            );

            return;
        }

        const saveButton = getElement("saveClinicSettings");

        const updatedSettings = {

            clinic_name: getElement("clinicName").value.trim(),

            clinic_email: getElement("clinicEmail").value.trim() || null,

            clinic_phone: getElement("clinicPhone").value.trim() || null,

            clinic_address: getElement("clinicAddress").value.trim() || null,

            currency: getElement("clinicCurrency").value,

            timezone: getElement("clinicTimezone").value,

            updated_by: currentUser.id,

            updated_at: new Date().toISOString()
        };

        if (!updatedSettings.clinic_name) {

            showMessage(
                clinicSettingsMessage,
                "Please enter the clinic name.",
                true
            );

            return;
        }

        setButtonLoading(saveButton, true);

        const { data, error } = await supabase
            .from("clinic_settings")
            .update(updatedSettings)
            .eq("id", clinicSettingsRecord.id)
            .select()
            .single();

        setButtonLoading(saveButton, false);

        if (error) {

            console.error("Settings save error:", error);

            showMessage(
                clinicSettingsMessage,
                "Failed to save clinic settings: " + error.message,
                true
            );

            return;
        }

        clinicSettingsRecord = data;

        showMessage(
            clinicSettingsMessage,
            "Clinic settings saved successfully!"
        );
    }

    // ==========================================
    // END OF PART 1
    // PART 2 CONTINUES STAFF MANAGEMENT
    // ==========================================
