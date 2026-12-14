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
        // ==========================================
    // 8. LOAD STAFF RECORDS
    // ==========================================

    async function loadStaff() {

        if (!isAdmin()) return;

        showMessage(
            staffTableMessage,
            "Loading staff records..."
        );

        const { data, error } = await supabase
            .from("staff")
            .select(`
                id,
                full_name,
                email,
                phone,
                role,
                department,
                job_title,
                is_active,
                created_at,
                updated_at
            `)
            .order("created_at", { ascending: false });

        if (error) {

            console.error("Staff loading error:", error);

            showMessage(
                staffTableMessage,
                "Unable to load staff records: " + error.message,
                true
            );

            return;
        }

        staffRecords = data || [];

        updateStaffStatistics();

        renderStaffTable();

        showMessage(
            staffTableMessage,
            staffRecords.length + " staff record(s) loaded."
        );
    }


    // ==========================================
    // 9. STAFF STATISTICS
    // ==========================================

    function updateStaffStatistics() {

        const total = staffRecords.length;

        const active = staffRecords.filter(
            staff => staff.is_active === true
        ).length;

        const inactive = staffRecords.filter(
            staff => staff.is_active === false
        ).length;

        const admins = staffRecords.filter(
            staff => staff.role === "admin"
        ).length;

        getElement("totalStaff").textContent = total;

        getElement("activeStaff").textContent = active;

        getElement("inactiveStaff").textContent = inactive;

        getElement("adminStaff").textContent = admins;
    }


    // ==========================================
    // 10. RENDER STAFF TABLE
    // ==========================================

    function renderStaffTable() {

        const search = getElement("staffSearch")
            .value
            .trim()
            .toLowerCase();

        const statusFilter = getElement("staffStatusFilter").value;

        const filteredStaff = staffRecords.filter(staff => {

            const matchesSearch =
                (staff.full_name || "").toLowerCase().includes(search) ||
                (staff.email || "").toLowerCase().includes(search) ||
                (staff.department || "").toLowerCase().includes(search);

            const matchesStatus =
                statusFilter === "" ||
                String(staff.is_active) === statusFilter;

            return matchesSearch && matchesStatus;
        });

        if (!filteredStaff.length) {

            staffTableBody.innerHTML = `
                <tr>
                    <td colspan="6">
                        No staff records found.
                    </td>
                </tr>
            `;

            return;
        }

        staffTableBody.innerHTML = filteredStaff.map(staff => {

            const statusClass = staff.is_active
                ? "active"
                : "inactive";

            const statusText = staff.is_active
                ? "Active"
                : "Inactive";

            const actionLabel = staff.is_active
                ? "Deactivate"
                : "Activate";

            const actionClass = staff.is_active
                ? "btn"
                : "btn-primary";

            return `
                <tr>

                    <td>
                        <strong>${escapeHTML(staff.full_name)}</strong>
                        <br>
                        <small>${escapeHTML(staff.job_title || "Staff")}</small>
                    </td>

                    <td>${escapeHTML(staff.email || "Not provided")}</td>

                    <td>${escapeHTML(formatRole(staff.role))}</td>

                    <td>${escapeHTML(staff.department || "Not assigned")}</td>

                    <td>
                        <span class="staff-status ${statusClass}">
                            ${statusText}
                        </span>
                    </td>

                    <td>
                        <div class="staff-table-actions">

                            <button
                                type="button"
                                class="btn"
                                data-action="edit"
                                data-id="${escapeHTML(staff.id)}">
                                Edit
                            </button>

                            <button
                                type="button"
                                class="${actionClass}"
                                data-action="status"
                                data-id="${escapeHTML(staff.id)}">
                                ${actionLabel}
                            </button>

                        </div>
                    </td>

                </tr>
            `;

        }).join("");
    }


    // ==========================================
    // 11. OPEN STAFF EDIT FORM
    // ==========================================

    function openStaffForm(staff) {

        if (!isAdmin()) return;

        staffForm.reset();

        getElement("staffRecordId").value = staff.id;

        getElement("staffFullName").value =
            staff.full_name || "";

        getElement("staffEmail").value =
            staff.email || "";

        getElement("staffPhone").value =
            staff.phone || "";

        getElement("staffRole").value =
            staff.role || "receptionist";

        getElement("staffDepartment").value =
            staff.department || "";

        getElement("staffJobTitle").value =
            staff.job_title || "";

        getElement("staffFormTitle").textContent =
            "Edit Staff Member";

        showMessage(staffFormMessage, "");

        staffFormSection.hidden = false;

        staffFormSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }


    // ==========================================
    // 12. CLOSE STAFF EDIT FORM
    // ==========================================

    function closeStaffForm() {

        staffForm.reset();

        getElement("staffRecordId").value = "";

        staffFormSection.hidden = true;

        showMessage(staffFormMessage, "");
    }


    // ==========================================
    // 13. SAVE STAFF CHANGES
    // ==========================================

    async function saveStaffChanges(event) {

        event.preventDefault();

        if (!isAdmin()) {

            showMessage(
                staffFormMessage,
                "Only administrators can edit staff records.",
                true
            );

            return;
        }

        const staffId = getElement("staffRecordId").value;

        if (!staffId) {

            showMessage(
                staffFormMessage,
                "Staff record ID is missing.",
                true
            );

            return;
        }

        const staffMember = staffRecords.find(
            staff => staff.id === staffId
        );

        if (!staffMember) {

            showMessage(
                staffFormMessage,
                "Staff member could not be found.",
                true
            );

            return;
        }

        const fullName = getElement("staffFullName").value.trim();

        if (!fullName) {

            showMessage(
                staffFormMessage,
                "Please enter the staff member's name.",
                true
            );

            return;
        }

        const newRole = getElement("staffRole").value;

        const allowedRoles = [
            "admin",
            "doctor",
            "nurse",
            "receptionist"
        ];

        if (!allowedRoles.includes(newRole)) {

            showMessage(
                staffFormMessage,
                "Invalid staff role selected.",
                true
            );

            return;
        }

        if (
            staffMember.id === currentUser.id &&
            newRole !== "admin"
        ) {

            showMessage(
                staffFormMessage,
                "You cannot remove your own administrator role here.",
                true
            );

            return;
        }

        const saveButton = getElement("saveStaff");

        const updates = {

            full_name: fullName,

            phone: getElement("staffPhone").value.trim() || null,

            role: newRole,

            department:
                getElement("staffDepartment").value.trim() || null,

            job_title:
                getElement("staffJobTitle").value.trim() || null,

            updated_at: new Date().toISOString()
        };

        setButtonLoading(saveButton, true);

        const { error } = await supabase
            .from("staff")
            .update(updates)
            .eq("id", staffId);

        setButtonLoading(saveButton, false);

        if (error) {

            console.error("Staff update error:", error);

            showMessage(
                staffFormMessage,
                "Unable to update staff: " + error.message,
                true
            );

            return;
        }

        closeStaffForm();

        await loadStaff();

        showMessage(
            staffTableMessage,
            "Staff information updated successfully."
        );
    }
    if (
    staffMember.role === "admin" &&
    staffMember.is_active &&
    newRole !== "admin"
) {
    const activeAdmins = staffRecords.filter(
        member =>
            member.role === "admin" &&
            member.is_active
    );

    if (activeAdmins.length <= 1) {
        showMessage(
            staffFormMessage,
            "You cannot remove the last active administrator.",
            true
        );
        return;
    }
            }


    // ==========================================
    // END OF PART 2
    // PART 3 COMPLETES THE FILE
    // ==========================================
    // ==========================================
// 8. ACTIVATE / DEACTIVATE STAFF
// ==========================================

async function toggleStaffStatus(staffId) {
    if (!isAdmin()) {
        alert("Only administrators can change staff status.");
        return;
    }

    const staffMember = staffRecords.find(
        member => member.id === staffId
    );

    if (!staffMember) {
        alert("Staff member not found.");
        return;
    }

    // Prevent an administrator from deactivating themselves.
    if (staffMember.id === currentUser.id) {
        alert("You cannot deactivate your own account.");
        return;
    }

    const newStatus = !staffMember.is_active;

    // Prevent deactivation of the last active administrator.
    if (
        staffMember.role === "admin" &&
        staffMember.is_active &&
        !newStatus
    ) {
        const activeAdmins = staffRecords.filter(
            member =>
                member.role === "admin" &&
                member.is_active
        );

        if (activeAdmins.length <= 1) {
            alert("You cannot deactivate the last active administrator.");
            return;
        }
    }

    const action = newStatus ? "activate" : "deactivate";

    if (!confirm(`Are you sure you want to ${action} ${staffMember.full_name}?`)) {
        return;
    }

    try {
        const { error } = await supabase.rpc(
            "set_staff_status",
            {
                target_staff_id: staffMember.id,
                new_status: newStatus
            }
        );

        if (error) throw error;

        alert(`Staff account successfully ${action}d.`);
        await loadStaff();

    } catch (error) {
        console.error("Staff status error:", error);
        alert("Unable to update staff status: " + error.message);
    }
}


// ==========================================
// 9. STAFF TABLE BUTTON ACTIONS
// ==========================================

staffTableBody.addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const staffId = button.dataset.id;
    const action = button.dataset.action;

    if (action === "edit") {
        const staffMember = staffRecords.find(
            member => member.id === staffId
        );

        if (staffMember) {
            openStaffForm(staffMember);
        }
    }

    if (action === "status") {
        await toggleStaffStatus(staffId);
    }
});


// ==========================================
// 10. SETTINGS TABS
// ==========================================

document.querySelectorAll("[data-tab]").forEach(tab => {
    tab.addEventListener("click", async () => {
        const target = tab.dataset.tab;

        document.querySelectorAll("[data-tab]").forEach(item => {
            item.classList.remove("active");
        });

        document.querySelectorAll(".tab-panel").forEach(panel => {
            panel.hidden = true;
        });

        tab.classList.add("active");

        const targetPanel = getElement(target);

        if (targetPanel) {
            targetPanel.hidden = false;
        }

        if (target === "staffManagement" && isAdmin()) {
            await loadStaff();
        }
    });
});


// ==========================================
// 11. STAFF SEARCH AND FILTER
// ==========================================

getElement("staffSearch").addEventListener("input", renderStaffTable);

getElement("staffStatusFilter").addEventListener(
    "change",
    renderStaffTable
);

getElement("refreshStaff").addEventListener("click", loadStaff);


// ==========================================
// 12. STAFF FORM EVENTS
// ==========================================

getElement("staffForm").addEventListener(
    "submit",
    saveStaffChanges
);

getElement("closeStaffForm").addEventListener(
    "click",
    closeStaffForm
);

getElement("cancelStaffEdit").addEventListener(
    "click",
    closeStaffForm
);


// ==========================================
// 13. CLINIC SETTINGS FORM EVENTS
// ==========================================

getElement("clinicSettingsForm").addEventListener(
    "submit",
    saveClinicSettings
);

getElement("clinicSettingsForm").addEventListener(
    "reset",
    () => {
        setTimeout(loadClinicSettings, 0);
    }
);


// ==========================================
// 14. INITIALIZE SETTINGS PAGE
// ==========================================

async function initializeSettings() {
    const authenticated = await initializeUser();

    if (!authenticated) {
        return;
    }

    configurePermissions();

    await loadClinicSettings();

    if (isAdmin()) {
        await loadStaff();
    }

    console.log("ClinicCare Settings module initialized.");
}

await initializeSettings();

});
