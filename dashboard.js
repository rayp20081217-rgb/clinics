// ============================================
// CLINICCARE DASHBOARD
// PROFILE, LOGOUT AND CORE FUNCTIONS
// ============================================

document.addEventListener("DOMContentLoaded", () => {

    "use strict";

    const supabase = window.clinicCareSupabase;

    if (!supabase) {
        console.error("ClinicCare Supabase connection missing.");
        return;
    }

    // ============================================
    // 1. DASHBOARD ELEMENTS
    // ============================================

    const elements = {
        staffName: document.getElementById("staffName"),
        staffRole: document.getElementById("staffRole"),
        staffAvatar: document.getElementById("staffAvatar"),
        topAvatar: document.getElementById("topAvatar"),

        totalPatients: document.getElementById("totalPatients"),
        totalAppointments: document.getElementById("totalAppointments"),
        totalStock: document.getElementById("totalStock"),
        totalPayments: document.getElementById("totalPayments"),

        logoutBtn: document.getElementById("logoutBtn"),

        notificationButton: document.getElementById("notificationButton"),
        notificationPanel: document.getElementById("notificationPanel"),
        notificationCount: document.getElementById("notificationCount"),
        notificationList: document.getElementById("notificationList"),
        closeNotifications: document.getElementById("closeNotifications"),
        markAllRead: document.getElementById("markAllNotificationsRead")
    };

    let currentStaffId = null;
    let notifications = [];

    // ============================================
    // 2. GENERAL HELPERS
    // ============================================

    function formatNumber(value) {
        return Number(value || 0).toLocaleString("en-UG");
    }

    function formatCurrency(value) {
        return Number(value || 0).toLocaleString("en-UG", {
            style: "currency",
            currency: "UGX",
            maximumFractionDigits: 0
        });
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function setText(element, value) {
        if (element) {
            element.textContent = value;
        }
    }

    function showDashboardError(message) {
        console.error("ClinicCare Dashboard:", message);
    }

    // ============================================
    // 3. STAFF PROFILE
    // ============================================

    function initializeStaffProfile(staff) {

        if (!staff) return;

        currentStaffId = staff.id || null;

        const name = staff.full_name || "Staff Member";
        const role = staff.role || "Staff";

        const initials = name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map(word => word[0])
            .join("")
            .toUpperCase();

        setText(elements.staffName, name);

        setText(
            elements.staffRole,
            role.replace(/_/g, " ")
        );

        setText(elements.staffAvatar, initials);
        setText(elements.topAvatar, initials);
    }

    document.addEventListener(
        "clinicCareAuthenticated",
        event => {
            initializeStaffProfile(event.detail);
            initializeDashboard();
        }
    );

    // ============================================
    // 4. LOGOUT SYSTEM
    // ============================================

    if (elements.logoutBtn) {

        elements.logoutBtn.addEventListener("click", async () => {

            elements.logoutBtn.disabled = true;
            elements.logoutBtn.textContent = "Signing out...";

            try {

                const { error } = await supabase.auth.signOut();

                if (error) throw error;

                window.location.replace("index.html");

            } catch (error) {

                showDashboardError(error.message);

                alert("Sign out failed. Please try again.");

                elements.logoutBtn.disabled = false;
                elements.logoutBtn.textContent = "↪ Sign out";
            }

        });

    }

    // ============================================
    // 5. DASHBOARD INITIALIZATION
    // ============================================

    async function initializeDashboard() {

        console.log("ClinicCare Dashboard initialized.");

        await loadDashboardStatistics();

        // Notifications will be initialized in Part 3.

    }

    // ============================================
    // PART 2 WILL CONTINUE HERE
    // ============================================
