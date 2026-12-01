const reportFilterForm = document.getElementById("reportFilterForm");
const periodSelect = document.getElementById("reportPeriod");
const monthInput = document.getElementById("reportMonth");
const monthInputContainer = document.getElementById("reportMonthContainer");
const startDateInput = document.getElementById("reportStartDate");
const endDateInput = document.getElementById("reportEndDate");
const doctorFilter = document.getElementById("doctorFilter");
const generateButton = document.getElementById("generateReportButton");
const reportMessage = document.getElementById("reportMessage");

const charts = new Map();
let reportRequestId = 0;


// =====================================================
// CHART COLOUR SYSTEM
// =====================================================

const chartColors = [
    "#24558A", // Blue
    "#269B83", // Teal
    "#E39A32", // Orange
    "#8964B0", // Purple
    "#D65B5B", // Red
    "#3996B5", // Light blue
    "#718096", // Grey
    "#A3A83D", // Olive
    "#C16B9B", // Pink
    "#5267C5"  // Indigo
];

const statusColors = {
    completed: "#269B83",
    pending: "#E39A32",
    failed: "#D65B5B",
    general: "#24558A"
};


// =====================================================
// DOCTOR COLOUR ASSIGNMENT
// =====================================================

function getDoctorColor(doctorId) {
    const id = String(doctorId ?? "");

    let hash = 0;

    for (let i = 0; i < id.length; i++) {
        hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
    }

    return chartColors[hash % chartColors.length];
}


// =====================================================
// DATE FUNCTIONS
// =====================================================

function getLocalDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function getLocalMonth(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}


function updateDateRange() {
    const now = new Date();
    const today = getLocalDate(now);
    const currentMonth = getLocalMonth(now);
    const period = periodSelect.value;

    monthInput.max = currentMonth;

    if (!monthInput.value || monthInput.value > currentMonth) {
        monthInput.value = currentMonth;
    }

    monthInputContainer.classList.toggle("d-none", period !== "monthly");
    startDateInput.readOnly = period === "monthly";
    endDateInput.readOnly = period === "monthly";

    if (period === "daily") {

        startDateInput.value = today;
        endDateInput.value = today;

    } else if (period === "weekly") {

        const start = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate()
        );

        start.setDate(start.getDate() - 6);

        startDateInput.value = getLocalDate(start);
        endDateInput.value = today;

    } else if (period === "monthly") {

        const [year, month] = monthInput.value.split("-").map(Number);
        const selectedMonthStart = new Date(year, month - 1, 1);
        const selectedMonthIsCurrent = monthInput.value === currentMonth;
        const selectedMonthEnd = selectedMonthIsCurrent
            ? now
            : new Date(year, month, 0);

        startDateInput.value = getLocalDate(selectedMonthStart);
        endDateInput.value = getLocalDate(selectedMonthEnd);
    }
}


// =====================================================
// REPORT MESSAGES
// =====================================================

function setReportMessage(message, type = "warning") {
    reportMessage.textContent = message;

    reportMessage.className = message
        ? `alert alert-${type}`
        : "alert";
}


// =====================================================
// SUMMARY CARDS
// =====================================================

function setSummary(summary) {

    const values = {
        totalVisits: summary.total_visits,
        totalConsultations: summary.total_consultations,
        totalLabRequests: summary.total_lab_requests,
        totalPrescriptions: summary.total_prescriptions,
        prescriptionsWithDispensing:
            summary.prescriptions_with_dispensing
    };

    Object.entries(values).forEach(([id, value]) => {

        const element = document.getElementById(id);

        if (element) {
            element.textContent = String(Number(value) || 0);
        }
    });


    // Laboratory completion rate

    const totalRequests = Number(summary.total_lab_requests) || 0;

    const completedRequests =
        Number(summary.completed_lab_requests) || 0;

    const completionRate = totalRequests === 0
        ? 0
        : (completedRequests / totalRequests) * 100;

    document.getElementById("labCompletionRate").textContent =
        `${completionRate.toFixed(1)}%`;

    document.getElementById("completedLabCount").textContent =
        String(completedRequests);

    document.getElementById("pendingLabCount").textContent =
        String(Number(summary.pending_lab_requests) || 0);


    // Patient attendance

    document.getElementById("newPatientsTotal").textContent =
        String(Number(summary.new_patients) || 0);

    document.getElementById("returningVisitsTotal").textContent =
        String(Number(summary.returning_visits) || 0);


    // Reporting period

    const periodLabel = document.getElementById("reportPeriodLabel");

    periodLabel.textContent =
        `${startDateInput.value} to ${endDateInput.value}`;


    // Patient visit coverage information

    const note = document.getElementById("visitCoverageNote");

    const unclassified =
        Number(summary.unclassified_first_visits) || 0;

    const noVisits =
        Number(summary.patients_without_visit_records) || 0;

    const noteParts = [
        "Attendance counts use recorded patient_visits records.",
        "New patients require a first recorded visit and registration date within the selected period.",
        "Returning visits count visits after the first recorded visit."
    ];

    if (unclassified > 0) {

        noteParts.push(
            `${unclassified} first recorded visit(s) could not be classified as new because the registration date is missing or outside this period.`
        );
    }

    if (noVisits > 0) {

        noteParts.push(
            `${noVisits} registered patient record(s) have no visit records and are excluded from attendance counts.`
        );
    }

    note.textContent = noteParts.join(" ");


    // Dispensing information

    const missingQuantity =
        Number(summary.dispensing_records_without_quantity) || 0;

    document.getElementById("dispensingRecordCount").textContent =
        String(Number(summary.dispensing_records) || 0);

    document.getElementById("dispensingQuantityTotal").textContent =
        String(Number(summary.quantity_dispensed) || 0);

    document.getElementById("dispensingCoverageNote").textContent =
        `${Number(summary.dispensing_records) || 0} dispensing record(s); ` +
        `${Number(summary.quantity_dispensed) || 0} actual unit(s) recorded in this period.` +
        (missingQuantity > 0
            ? ` ${missingQuantity} historical dispensing record(s) do not have a recorded quantity and are excluded from the unit total.`
            : "");
}


// =====================================================
// DATE FORMATTING
// =====================================================

function formatReportDate(value) {

    const date = new Date(
        `${String(value).slice(0, 10)}T12:00:00`
    );

    return Number.isNaN(date.getTime())
        ? String(value)
        : date.toLocaleDateString(undefined, {
            month: "short",
            day: "numeric"
        });
}


function formatPrescriptionDateTime(value) {

    if (!value) return "Not recorded";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "Not recorded"
        : new Intl.DateTimeFormat("en-GB", {
            dateStyle: "medium",
            timeStyle: "short"
        }).format(date);
}


// =====================================================
// REPORT DATE LABELS
// =====================================================

function getDateLabels() {

    const start = new Date(
        `${startDateInput.value}T12:00:00`
    );

    const end = new Date(
        `${endDateInput.value}T12:00:00`
    );

    const labels = [];

    for (
        const date = new Date(start);
        date <= end;
        date.setDate(date.getDate() + 1)
    ) {
        labels.push(getLocalDate(date));
    }

    return labels;
}


// =====================================================
// DAILY REPORT SERIES
// =====================================================

function fillDailySeries(labels, rows, dateKey, valueKey) {

    const valuesByDate = new Map(
        rows.map(row => [
            String(row[dateKey]).slice(0, 10),
            Number(row[valueKey]) || 0
        ])
    );

    return labels.map(label =>
        valuesByDate.get(label) || 0
    );
}


// =====================================================
// CHART RENDERING FUNCTION
// =====================================================

function renderChart(
    canvasId,
    type,
    labels,
    datasets,
    options = {}
) {

    const canvas = document.getElementById(canvasId);

    if (!canvas || typeof Chart === "undefined") {
        return false;
    }

    // Destroy previous chart

    charts.get(canvasId)?.destroy();
    charts.delete(canvasId);


    // Remove previous empty message

    const parent = canvas.parentElement;

    parent.querySelector(".chart-empty-message")?.remove();


    // Check whether actual data exists

    const hasData = labels.length > 0 &&
        datasets.some(dataset =>
            Array.isArray(dataset.data) &&
            dataset.data.some(value => Number(value) > 0)
        );


    // Display empty-state message

    if (!hasData) {

        canvas.style.display = "none";

        const emptyMessage = document.createElement("p");

        emptyMessage.className =
            "chart-empty-message text-muted text-center py-5";

        emptyMessage.textContent =
            "No recorded data available for this period.";

        parent.appendChild(emptyMessage);

        return true;
    }

    canvas.style.display = "block";


    const isCircular =
        type === "pie" || type === "doughnut";


    // Prepare chart datasets

    const preparedDatasets = datasets.map((dataset, index) => {

        let backgroundColor = dataset.backgroundColor;
        let borderColor = dataset.borderColor;

        if (!backgroundColor) {

            if (isCircular) {

                backgroundColor = labels.map((_, colorIndex) =>
                    chartColors[colorIndex % chartColors.length]
                );

            } else {

                backgroundColor =
                    chartColors[index % chartColors.length];
            }
        }

        if (!borderColor) {
            borderColor = backgroundColor;
        }

        return {
            ...dataset,

            backgroundColor,
            borderColor,

            borderWidth: 1,

            borderRadius: type === "bar" ? 5 : 0,

            tension: type === "line" ? 0.3 : undefined,

            fill: false,

            pointRadius: type === "line" ? 3 : undefined,

            pointHoverRadius: type === "line" ? 6 : undefined
        };
    });


    // Chart configuration

    const chart = new Chart(canvas, {

        type,

        data: {
            labels,
            datasets: preparedDatasets
        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            indexAxis: options.horizontal ? "y" : "x",

            plugins: {

                legend: {

                    display:
                        isCircular || datasets.length > 1,

                    position: "bottom",

                    labels: {
                        padding: 18,
                        usePointStyle: true,
                        pointStyle: "circle"
                    }
                },

                tooltip: {

                    mode: "index",

                    intersect: false,

                    backgroundColor: "#1F2937",

                    titleColor: "#FFFFFF",

                    bodyColor: "#FFFFFF",

                    padding: 12,

                    cornerRadius: 6
                }
            },

            scales: isCircular ? {} : {

                x: {

                    beginAtZero: true,

                    grid: {
                        color: "rgba(0, 0, 0, 0.06)"
                    },

                    ticks: options.horizontal
                        ? { precision: 0 }
                        : { maxTicksLimit: 12 }
                },

                y: {

                    beginAtZero: true,

                    ticks: {
                        precision: 0
                    },

                    grid: {
                        color: "rgba(0, 0, 0, 0.06)"
                    }
                }
            }
        }
    });

    charts.set(canvasId, chart);

    return true;
}


// =====================================================
// REPORT TABLE RENDERING
// =====================================================

function renderTable(bodyId, rows, columns, emptyMessage) {

    const body = document.getElementById(bodyId);

    if (!body) return;

    body.replaceChildren();

    if (rows.length === 0) {

        const row = body.insertRow();

        const cell = row.insertCell();

        cell.colSpan = columns.length;

        cell.className = "text-muted text-center";

        cell.textContent = emptyMessage;

        return;
    }

    rows.forEach(item => {

        const row = body.insertRow();

        columns.forEach(column => {

            const cell = row.insertCell();

            cell.textContent =
                String(item[column.key] ?? "0");
        });
    });
}


// =====================================================
// DOCTOR FILTER
// =====================================================

function populateDoctorFilter(doctors) {

    const selected = doctorFilter.value;

    doctorFilter.replaceChildren(
        new Option("All doctors", "")
    );

    doctors.forEach(doctor => {

        doctorFilter.add(
            new Option(
                doctor.doctor_name,
                doctor.doctor_id
            )
        );
    });

    if (
        doctors.some(doctor =>
            String(doctor.doctor_id) === selected
        )
    ) {
        doctorFilter.value = selected;
    }
}


// =====================================================
// RENDER COMPLETE PERFORMANCE REPORT
// =====================================================

function renderReport(report) {

    setSummary(report.summary);

    populateDoctorFilter(report.doctors);


    // =================================================
    // DOCTOR PERFORMANCE TABLE
    // =================================================

    const selectedDoctor = doctorFilter.value;

    const doctorRecords = selectedDoctor
        ? report.doctors.filter(doctor =>
            String(doctor.doctor_id) === selectedDoctor
        )
        : report.doctors;


    renderTable(
        "doctorTableBody",

        doctorRecords.map(doctor => ({
            doctor: doctor.doctor_name,
            consultations: doctor.consultations,
            lab_requests: doctor.lab_requests
        })),

        [
            { key: "doctor" },
            { key: "consultations" },
            { key: "lab_requests" }
        ],

        "No doctor records are available."
    );


    // =================================================
    // DIAGNOSIS TABLE
    // =================================================

    const diagnosisRows = report.diagnoses.map(row => ({

        diagnosis: row.diagnosis,

        consultations: row.consultations

    }));


    renderTable(
        "diagnosisTableBody",

        diagnosisRows,

        [
            { key: "diagnosis" },
            { key: "consultations" }
        ],

        "No recorded diagnoses for this period."
    );


    // =================================================
    // PRESCRIPTION TABLE
    // =================================================

    renderTable(
        "prescriptionTableBody",

        report.prescriptions.map(prescription => ({

            prescription_id: prescription.prescription_id,

            prescription_datetime:
                formatPrescriptionDateTime(
                    prescription.prescription_datetime
                ),

            patient: prescription.patient_name ||
                (prescription.patient_id
                    ? `Patient #${prescription.patient_id}`
                    : "—"),

            doctor: prescription.doctor_name || "—",

            medicines:
                prescription.medicines || "No medicines recorded"

        })),

        [
            { key: "prescription_id" },
            { key: "prescription_datetime" },
            { key: "patient" },
            { key: "doctor" },
            { key: "medicines" }
        ],

        "No prescriptions were recorded in this period."
    );


    // =================================================
    // CHART DATA
    // =================================================

    const dateLabels = getDateLabels();

    const displayDates = dateLabels.map(formatReportDate);

    const attendanceRows = report.attendanceTrend;

    const consultationRows = report.consultationTrend;

    const labRows = report.laboratoryTrend;

    const dispensingRows = report.dispensingTrend;


    // =================================================
    // DOCTOR COLOUR ASSIGNMENT
    // =================================================

    const doctorRows = report.doctors;

    const doctorConsultationCounts = doctorRows.map(row =>
        Number(row.consultations) || 0
    );

    const doctorLabCounts = doctorRows.map(row =>
        Number(row.lab_requests) || 0
    );

    const doctorColors = doctorRows.map(row =>
        getDoctorColor(row.doctor_id)
    );


    // =================================================
    // RENDER ALL CHARTS
    // =================================================

    const chartsLoaded = [

        // 1. Patient visits by gender

        renderChart(
            "genderChart",
            "doughnut",

            report.patientGenderVisits.map(row => row.gender),

            [{
                label: "Patient visits",

                data: report.patientGenderVisits.map(row =>
                    Number(row.visits) || 0
                )
            }]
        ),


        // 2. Patient attendance trend

        renderChart(
            "attendanceChart",
            "line",

            displayDates,

            [{
                label: "Patient visits",

                data: fillDailySeries(
                    dateLabels,
                    attendanceRows,
                    "report_date",
                    "visits"
                ),

                borderColor: "#24558A",

                backgroundColor: "#24558A"
            }]
        ),


        // 3. New patients versus returning visits

        renderChart(
            "newReturningChart",
            "bar",

            ["New patients", "Returning visits"],

            [{
                label: "Patient visits",

                data: [
                    Number(report.summary.new_patients) || 0,

                    Number(report.summary.returning_visits) || 0
                ],

                backgroundColor: [
                    "#269B83",
                    "#24558A"
                ],

                borderColor: [
                    "#269B83",
                    "#24558A"
                ]
            }]
        ),


        // 4. Consultations by doctor

        renderChart(
            "doctorConsultationsChart",
            "bar",

            doctorRows.map(row => row.doctor_name),

            [{
                label: "Consultations",

                data: doctorConsultationCounts,

                backgroundColor: doctorColors,

                borderColor: doctorColors
            }],

            { horizontal: true }
        ),


        // 5. Share of consultations by doctor

        renderChart(
            "doctorShareChart",
            "doughnut",

            doctorRows.map(row => row.doctor_name),

            [{
                label: "Consultations",

                data: doctorConsultationCounts,

                backgroundColor: doctorColors,

                borderColor: doctorColors
            }]
        ),


        // 6. Laboratory requests by doctor

        renderChart(
            "doctorLabsChart",
            "bar",

            doctorRows.map(row => row.doctor_name),

            [{
                label: "Laboratory requests",

                data: doctorLabCounts,

                backgroundColor: doctorColors,

                borderColor: doctorColors
            }],

            { horizontal: true }
        ),


        // 7. Consultation trend

        renderChart(
            "doctorTrendChart",
            "line",

            displayDates,

            [{
                label: selectedDoctor
                    ? "Selected doctor consultations"
                    : "Consultations",

                data: fillDailySeries(
                    dateLabels,
                    consultationRows,
                    "report_date",
                    "consultations"
                ),

                borderColor: "#24558A",

                backgroundColor: "#24558A"
            }]
        ),


        // 8. Doctor diagnoses

        renderChart(
            "doctorDiagnosisChart",
            "bar",

            report.doctorDiagnoses.map(row => row.diagnosis),

            [{
                label: "Consultations",

                data: report.doctorDiagnoses.map(row =>
                    Number(row.consultations) || 0
                ),

                backgroundColor: "#8964B0"
            }],

            { horizontal: true }
        ),


        // 9. Most recorded diagnoses

        renderChart(
            "diagnosisChart",
            "bar",

            report.diagnoses.map(row => row.diagnosis),

            [{
                label: "Consultations",

                data: report.diagnoses.map(row =>
                    Number(row.consultations) || 0
                ),

                backgroundColor: "#24558A"
            }],

            { horizontal: true }
        ),


        // 10. Laboratory completion status

        renderChart(
            "labCompletionChart",
            "doughnut",

            ["With results", "Pending"],

            [{
                label: "Laboratory requests",

                data: [
                    Number(report.summary.completed_lab_requests) || 0,

                    Number(report.summary.pending_lab_requests) || 0
                ],

                backgroundColor: [
                    statusColors.completed,
                    statusColors.pending
                ],

                borderColor: [
                    statusColors.completed,
                    statusColors.pending
                ]
            }]
        ),


        // 11. Laboratory investigations

        renderChart(
            "labInvestigationChart",
            "bar",

            report.labInvestigations.map(row => row.investigation),

            [

                {
                    label: "Requests",

                    data: report.labInvestigations.map(row =>
                        Number(row.requests) || 0
                    ),

                    backgroundColor: "#24558A"
                },

                {
                    label: "With results",

                    data: report.labInvestigations.map(row =>
                        Number(row.completed) || 0
                    ),

                    backgroundColor: statusColors.completed
                }

            ],

            { horizontal: true }
        ),


        // 12. Laboratory activity trend

        renderChart(
            "labTrendChart",
            "line",

            displayDates,

            [

                {
                    label: "Laboratory requests",

                    data: fillDailySeries(
                        dateLabels,
                        labRows,
                        "report_date",
                        "requests"
                    ),

                    borderColor: "#24558A",

                    backgroundColor: "#24558A"
                },

                {
                    label: "Requests with results",

                    data: fillDailySeries(
                        dateLabels,
                        labRows,
                        "report_date",
                        "completed"
                    ),

                    borderColor: statusColors.completed,

                    backgroundColor: statusColors.completed
                }

            ]
        ),


        // 13. Prescription dispensing status

        renderChart(
            "prescriptionDispensingChart",
            "doughnut",

            [
                "With dispensing records",
                "Without dispensing records"
            ],

            [{

                label: "Prescriptions",

                data: [

                    Number(
                        report.summary.prescriptions_with_dispensing
                    ) || 0,

                    Math.max(
                        0,

                        (Number(report.summary.total_prescriptions) || 0) -
                        (Number(report.summary.prescriptions_with_dispensing) || 0)
                    )
                ],

                backgroundColor: [
                    statusColors.completed,
                    statusColors.pending
                ],

                borderColor: [
                    statusColors.completed,
                    statusColors.pending
                ]

            }]
        ),


        // 14. Medicines dispensed

        renderChart(
            "dispensedMedicinesChart",
            "bar",

            report.dispensedMedicines
                .filter(row =>
                    Number(row.quantity_dispensed) > 0
                )
                .map(row => row.medicine),

            [{

                label: "Actual quantity dispensed",

                data: report.dispensedMedicines
                    .filter(row =>
                        Number(row.quantity_dispensed) > 0
                    )
                    .map(row =>
                        Number(row.quantity_dispensed) || 0
                    ),

                backgroundColor: "#269B83"

            }],

            { horizontal: true }
        ),


        // 15. Dispensing activity trend

        renderChart(
            "dispensingTrendChart",
            "line",

            displayDates,

            [

                {
                    label: "Dispensing records",

                    data: fillDailySeries(
                        dateLabels,
                        dispensingRows,
                        "report_date",
                        "dispensing_records"
                    ),

                    borderColor: "#24558A",

                    backgroundColor: "#24558A"
                },

                {
                    label: "Actual units dispensed",

                    data: fillDailySeries(
                        dateLabels,
                        dispensingRows,
                        "report_date",
                        "quantity_dispensed"
                    ),

                    borderColor: "#269B83",

                    backgroundColor: "#269B83"
                }

            ]
        ),


        // 16. Overall facility activity

        renderChart(
            "facilityTrendChart",
            "line",

            displayDates,

            [

                {
                    label: "Patient visits",

                    data: fillDailySeries(
                        dateLabels,
                        attendanceRows,
                        "report_date",
                        "visits"
                    ),

                    borderColor: "#24558A",

                    backgroundColor: "#24558A"
                },

                {
                    label: "Consultations",

                    data: fillDailySeries(
                        dateLabels,
                        report.facilityConsultationTrend,
                        "report_date",
                        "consultations"
                    ),

                    borderColor: "#269B83",

                    backgroundColor: "#269B83"
                },

                {
                    label: "Laboratory requests",

                    data: fillDailySeries(
                        dateLabels,
                        labRows,
                        "report_date",
                        "requests"
                    ),

                    borderColor: "#E39A32",

                    backgroundColor: "#E39A32"
                },

                {
                    label: "Dispensing records",

                    data: fillDailySeries(
                        dateLabels,
                        dispensingRows,
                        "report_date",
                        "dispensing_records"
                    ),

                    borderColor: "#8964B0",

                    backgroundColor: "#8964B0"
                }

            ]
        )

    ].every(Boolean);


    // =================================================
    // CHART LIBRARY CHECK
    // =================================================

    if (!chartsLoaded) {

        setReportMessage(
            "Chart library is unavailable. Record totals and tables are still shown.",
            "warning"
        );
    }
}


// =====================================================
// LOAD PERFORMANCE REPORT
// =====================================================

async function loadPerformanceReport() {
    const currentRequestId = ++reportRequestId;

    if (
        !startDateInput.value ||
        !endDateInput.value ||
        startDateInput.value > endDateInput.value
    ) {

        setReportMessage(
            "Select a valid start and end date.",
            "warning"
        );

        return;
    }


    generateButton.disabled = true;

    generateButton.textContent = "Generating...";

    setReportMessage("");


    try {

        const params = new URLSearchParams({

            startDate: startDateInput.value,

            endDate: endDateInput.value

        });


        if (doctorFilter.value) {

            params.set("doctorId", doctorFilter.value);
        }


        const response = await apiRequest(
            `/performance-reports?${params}`
        );


        if (
            !response?.data ||
            !Array.isArray(response.data.doctors) ||
            !Array.isArray(response.data.prescriptions)
        ) {

            throw new Error(
                "The performance report response was invalid."
            );
        }


        if (currentRequestId !== reportRequestId) return;

        renderReport(response.data);


    } catch (error) {

        console.error(
            "Performance report loading error:",
            error
        );

        setReportMessage(
            error.message || "Unable to generate the report.",
            "danger"
        );


        // Clear summary values

        [

            "totalVisits",
            "totalConsultations",
            "totalLabRequests",
            "labCompletionRate",
            "totalPrescriptions",
            "prescriptionsWithDispensing",
            "newPatientsTotal",
            "returningVisitsTotal",
            "completedLabCount",
            "pendingLabCount",
            "dispensingRecordCount",
            "dispensingQuantityTotal"

        ].forEach(id => {

            document.getElementById(id).textContent = "—";
        });


        // Clear existing charts

        charts.forEach(chart => chart.destroy());

        charts.clear();


        // Restore canvases and remove empty messages

        document.querySelectorAll("canvas").forEach(canvas => {

            canvas.style.display = "block";

            canvas.parentElement
                .querySelector(".chart-empty-message")
                ?.remove();
        });


        // Clear tables

        renderTable(
            "doctorTableBody",
            [],
            [
                { key: "doctor" },
                { key: "consultations" },
                { key: "lab_requests" }
            ],
            "Report data is unavailable."
        );


        renderTable(
            "diagnosisTableBody",
            [],
            [
                { key: "diagnosis" },
                { key: "consultations" }
            ],
            "Report data is unavailable."
        );


        renderTable(
            "prescriptionTableBody",
            [],
            [
                { key: "prescription_id" },
                { key: "prescription_datetime" },
                { key: "patient" },
                { key: "doctor" },
                { key: "medicines" }
            ],
            "Report data is unavailable."
        );


    } finally {

        if (currentRequestId === reportRequestId) {

            generateButton.disabled = false;

            generateButton.textContent = "Generate Report";
        }
    }
}


// =====================================================
// EVENT LISTENERS
// =====================================================

periodSelect.addEventListener("change", () => {

    updateDateRange();

    if (periodSelect.value !== "custom") {

        loadPerformanceReport();
    }
});

monthInput.addEventListener("change", () => {
    updateDateRange();
    loadPerformanceReport();
});


reportFilterForm.addEventListener("submit", event => {

    event.preventDefault();

    loadPerformanceReport();
});


doctorFilter.addEventListener("change", loadPerformanceReport);


// =====================================================
// PRINT AND PDF EXPORT
// =====================================================

document.getElementById("printReportButton")
    .addEventListener("click", () => {

        window.MISReportPrint.print();
    });


document.getElementById("exportPdfButton")
    .addEventListener("click", () => {

        window.MISReportPrint.print();
    });


// =====================================================
// INITIAL REPORT LOAD
// =====================================================

updateDateRange();

loadPerformanceReport();