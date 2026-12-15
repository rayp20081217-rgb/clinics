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

// ==========================================
// 3. REPORT DATA STORAGE
// ==========================================

let reportData = {
    patients: [],
    appointments: [],
    medicines: [],
    laboratory: [],
    invoices: [],
    payments: []
};

let currentUser = null;

// ==========================================
// 4. CURRENCY FORMATTER
// ==========================================

function formatCurrency(amount) {
    return new Intl.NumberFormat("en-UG", {
        style: "currency",
        currency: "UGX",
        maximumFractionDigits: 0
    }).format(Number(amount) || 0);
}

// ==========================================
// 5. SAFE HTML HELPER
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
// 6. REPORT MESSAGE
// ==========================================

function showReportMessage(message, isError = false) {
    const element = getElement("reportMessage");

    if (!element) return;

    element.textContent = message;
    element.style.color = isError ? "#b42318" : "#146c43";
}

// ==========================================
// 7. DATE HELPERS
// ==========================================

function getToday() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function initializeDateFilters() {
    const today = getToday();

    getElement("reportStartDate").value = today;
    getElement("reportEndDate").value = today;
}

function getReportDateRange() {
    const startDate = getElement("reportStartDate").value;
    const endDate = getElement("reportEndDate").value;

    if (!startDate || !endDate) {
        throw new Error("Please select both report dates.");
    }

    if (startDate > endDate) {
        throw new Error(
            "The start date cannot be after the end date."
        );
    }

    return {
        start: `${startDate}T00:00:00`,
        end: `${endDate}T23:59:59.999`,
        startDate,
        endDate
    };
}

// ==========================================
// 8. DATE FILTERING
// ==========================================

function isWithinDateRange(value, range) {
    if (!value) return false;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return false;
    }

    const start = new Date(range.start);
    const end = new Date(range.end);

    return date >= start && date <= end;
}

// ==========================================
// 9. AUTHENTICATION
// ==========================================

async function initializeUser() {
    try {
        const { data, error } = await supabase.auth.getUser();

        if (error || !data.user) {
            window.location.href = "index.html";
            return false;
        }

        const { data: staff, error: staffError } = await supabase
            .from("staff")
            .select("id, full_name, role, is_active")
            .eq("id", data.user.id)
            .maybeSingle();

        if (staffError) {
            throw staffError;
        }

        if (!staff || !staff.is_active) {
            alert("Your staff account is inactive or not registered.");

            await supabase.auth.signOut();

            window.location.href = "index.html";
            return false;
        }

        currentUser = staff;

        const nameElement = getElement("sidebarUserName");
        const roleElement = getElement("sidebarUserRole");

        if (nameElement) {
            nameElement.textContent =
                staff.full_name || "Staff";
        }

        if (roleElement) {
            roleElement.textContent =
                staff.role.charAt(0).toUpperCase() +
                staff.role.slice(1);
        }

        return true;

    } catch (error) {
        console.error("Reports authentication error:", error);

        showReportMessage(
            "Unable to verify your account: " + error.message,
            true
        );

        return false;
    }
}

// ==========================================
// PART 2 CONTINUES BELOW
// ==========================================
