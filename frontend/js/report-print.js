(function () {
    const facilityName = "NAMULONGE HEALTH CENTRE III";
    const facilityLocation = "Namulonge, Wakiso District, Uganda.";
    const footerText = `${facilityName} | Management Information System | Official System-Generated Report`;

    function currentUser() {
        try {
            return JSON.parse(localStorage.getItem("user") || "null");
        } catch (error) {
            console.error("Unable to read report user details:", error);
            return null;
        }
    }

    function tokenStaffName() {
        const token = localStorage.getItem("token");
        if (!token) return "";
        try {
            const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
            return payload.staff_name || "";
        } catch {
            return "";
        }
    }

    function generatedBy() {
        const user = currentUser();
        return user?.staff_name || tokenStaffName() || user?.username || "Administrator";
    }

    function formatDateTime(date = new Date()) {
        return date.toLocaleString("en-UG", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function reportPeriod(doc, options) {
        if (options.period) return options.period;
        const start = doc.getElementById("reportStartDate") ||
            doc.getElementById("auditStartDate");
        const end = doc.getElementById("reportEndDate") ||
            doc.getElementById("auditEndDate");
        if (start?.value && end?.value) {
            return start.value === end.value
                ? start.value
                : `${start.value} to ${end.value}`;
        }
        return `As of ${new Date().toLocaleDateString("en-UG")}`;
    }

    function ensurePrintStyles(doc) {
        if (doc.getElementById("mis-report-print-styles")) return;
        const style = doc.createElement("style");
        style.id = "mis-report-print-styles";
        style.textContent = `
            .mis-report-header,
            .mis-report-footer { display: none; }
            @page {
                size: A4 portrait;
                margin: 16mm 15mm 24mm;
                @bottom-right {
                    content: "Page " counter(page);
                    color: #64748b;
                    font: 8pt Arial, sans-serif;
                }
            }
            @media print {
                html, body {
                    width: auto !important;
                    min-height: 0 !important;
                    background: #fff !important;
                    color: #172b3b !important;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                }
                .mis-report-header {
                    display: block !important;
                    position: static !important;
                    width: 100%;
                    margin: 0 0 7mm;
                    padding: 0 0 4mm;
                    border-bottom: 0.8pt solid #8995a1;
                    background: #fff !important;
                    text-align: center;
                }
                .mis-report-mark {
                    display: none !important;
                }
                .mis-report-facility {
                    margin: 0;
                    color: #172b3b !important;
                    font: bold 16pt Arial, sans-serif;
                    letter-spacing: 0.3pt;
                }
                .mis-report-location {
                    margin: 1mm 0 0;
                    color: #334155 !important;
                    font: 9pt Arial, sans-serif;
                }
                .mis-report-meta {
                    display: flex;
                    flex-wrap: wrap;
                    justify-content: center;
                    gap: 2mm 7mm;
                    margin-top: 3mm;
                    color: #475569 !important;
                    font: 8pt Arial, sans-serif;
                }
                .mis-report-footer {
                    position: fixed !important;
                    z-index: 20;
                    right: 0;
                    bottom: -19mm;
                    left: 0;
                    display: block !important;
                    padding-top: 2mm;
                    border-top: 0.6pt solid #94a3b8;
                    background: #fff !important;
                    color: #475569 !important;
                    text-align: center;
                    font: 8pt Arial, sans-serif;
                }
                main, main.main-content, .main-content, .visit-summary {
                    position: relative;
                    z-index: 1;
                    width: 100% !important;
                    margin: 0 !important;
                    padding: 0 !important;
                }
                aside.sidebar, .report-actions, .audit-filters,
                .report-filters, #reportMessage, #auditMessage,
                #printReportButton, .admin-reports-back-link {
                    display: none !important;
                }
                .content-card {
                    box-shadow: none !important;
                }
                table {
                    width: 100%;
                    border-collapse: collapse;
                    break-inside: auto;
                }
                thead { display: table-header-group; }
                tfoot { display: table-footer-group; }
                tr, img, canvas, .chart-card, .report-card {
                    break-inside: avoid-page;
                    page-break-inside: avoid;
                }
                .visit-summary section,
                .summary-footer {
                    break-inside: avoid-page;
                    page-break-inside: avoid;
                }
                .mis-report-generated { display: inline !important; }
            }
        `;
        doc.head.appendChild(style);
    }

    function decorateDocument(doc, options = {}) {
        const target = doc.querySelector("main") || doc.querySelector(".visit-summary") ||
            doc.body;
        if (!target) return;
        ensurePrintStyles(doc);
        doc.querySelector(".mis-report-header")?.remove();
        doc.querySelector(".mis-report-footer")?.remove();

        const title = options.title ||
            doc.querySelector("main h1, main h2, .visit-summary > header p")?.textContent?.trim() ||
            "System Report";
        const period = options.period || reportPeriod(doc, options);
        const generated = formatDateTime();
        const who = options.generatedBy || generatedBy();

        const header = doc.createElement("header");
        header.className = "mis-report-header";
        const identity = doc.createElement("div");
        const facility = doc.createElement("p");
        facility.className = "mis-report-facility";
        facility.textContent = facilityName;
        const location = doc.createElement("p");
        location.className = "mis-report-location";
        location.textContent = facilityLocation;
        const meta = doc.createElement("div");
        meta.className = "mis-report-meta";
        [
            `Report: ${title}`,
            `Period: ${period}`,
            `Generated: ${generated}`,
            `Generated by: ${who}`
        ].forEach(text => {
            const item = doc.createElement("span");
            item.textContent = text;
            meta.appendChild(item);
        });
        identity.append(facility, location, meta);
        header.append(identity);

        const footer = doc.createElement("footer");
        footer.className = "mis-report-footer";
        footer.textContent = `${footerText} | Generated ${generated}`;
        doc.body.prepend(header);
        doc.body.append(footer);
    }

    function prepareCurrentReport() {
        const main = document.querySelector("main");
        if (!main) return;
        const existing = document.querySelector(".mis-report-header");
        if (!existing) {
            const placeholder = document.createElement("div");
            placeholder.className = "mis-report-branding-anchor";
            main.prepend(placeholder);
        }
        decorateDocument(document);
    }

    function print() {
        prepareCurrentReport();
        window.print();
    }

    window.MISReportPrint = { decorateDocument, print };
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", prepareCurrentReport, { once: true });
    } else {
        prepareCurrentReport();
    }
})();
