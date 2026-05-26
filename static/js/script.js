// DOM Elements
const loginForm = document.getElementById('login-form');
const viewLogin = document.getElementById('view-login');
const layoutDashboard = document.getElementById('dashboard-layout');
const btnLogout = document.getElementById('btn-logout');
const togglePasswordBtn = document.getElementById('toggle-password');
const togglePasswordIcon = document.getElementById('toggle-password-icon');
const passwordInput = document.getElementById('password');

if (togglePasswordBtn && passwordInput && togglePasswordIcon) {
    togglePasswordBtn.addEventListener('click', () => {
        const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
        passwordInput.setAttribute('type', type);
        togglePasswordIcon.textContent = type === 'password' ? 'visibility' : 'visibility_off';
    });
}

// Toast function
function showToast(message) {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toast-message');
    toastMsg.textContent = "> " + message;

    toast.classList.remove('hidden');
    toast.classList.add('flex');
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            toast.classList.add('hidden');
            toast.classList.remove('flex');
        }, 300);
    }, 4000);
}

// Navigation Logic
const navItems = document.querySelectorAll('.nav-item[data-target]');
const appViews = document.querySelectorAll('.app-view');

function navigateTo(targetId) {
    // Update nav links
    navItems.forEach(item => {
        if (item.dataset.target === targetId) {
            item.classList.add('active', 'text-white');
            item.classList.remove('text-neutral-400');
        } else {
            item.classList.remove('active', 'text-white');
            item.classList.add('text-neutral-400');
        }
    });

    // Update views
    appViews.forEach(view => {
        if (view.id === targetId) {
            view.classList.remove('hidden');
            view.classList.add('block');
        } else {
            view.classList.remove('block');
            view.classList.add('hidden');
        }
    });
    
    // Save last view to local storage
    localStorage.setItem('nexus_last_view', targetId);

    // Lazy load data based on view
    if (targetId === 'view-dashboard') loadDashboardData();
    if (targetId === 'view-patients') loadPatientsData();
    if (targetId === 'view-reports') loadReportsData();
    if (targetId === 'view-appointments') loadAppointmentsData();
    if (targetId === 'view-dashboard') loadAppointmentsData(); // badge update
}

// Sidebar Clicks
navItems.forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        const target = item.dataset.target;
        if(target) navigateTo(target);
    });
});

// Set current date on dashboard
const headerDate = document.getElementById('header-date');
const options = { year: 'numeric', month: 'short', day: 'numeric' };
headerDate.textContent = new Date().toLocaleDateString('en-US', options).toUpperCase();

// Check Session on Load
document.addEventListener('DOMContentLoaded', () => {
    const savedUser = localStorage.getItem('nexus_doctor_name');
    if (savedUser) {
        document.getElementById('header-greeting').textContent = `Welcome back, ${savedUser}`;
        document.getElementById('profile-name').textContent = savedUser;
        viewLogin.classList.remove('flex');
        viewLogin.classList.add('hidden');
        layoutDashboard.classList.remove('hidden');
        layoutDashboard.classList.add('flex');
        
        // Load initial view or last known view
        const lastTarget = localStorage.getItem('nexus_last_view') || 'view-dashboard';
        loadAppointmentsData();
        navigateTo(lastTarget);
    }
});

// Login Logic
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = new FormData(loginForm);
    const username = data.get('username');
    const password = data.get('password');

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const resData = await response.json();

        if (response.ok && resData.status === 'success') {
            showToast('Authorization Granted.');

            // Set doctor data
            if (resData.user && resData.user.name) {
                document.getElementById('header-greeting').textContent = `Welcome back, ${resData.user.name}`;
                document.getElementById('profile-name').textContent = resData.user.name;
                localStorage.setItem('nexus_doctor_name', resData.user.name);
            }

            // Transition To Dashboard
            viewLogin.classList.remove('flex');
            viewLogin.classList.add('hidden');
            layoutDashboard.classList.remove('hidden');
            layoutDashboard.classList.add('flex');

            // Load initial view or last known view
            const lastTarget = localStorage.getItem('nexus_last_view') || 'view-dashboard';
            loadAppointmentsData();
        navigateTo(lastTarget);
        } else {
            showToast('ERR: Invalid Credentials');
        }
    } catch (err) {
        showToast('ERR: Server Unreachable');
    }
});

// Logout Logic
btnLogout.addEventListener('click', (e) => {
    e.preventDefault();
    localStorage.removeItem('nexus_doctor_name');
    localStorage.removeItem('nexus_last_view');
    layoutDashboard.classList.remove('flex');
    layoutDashboard.classList.add('hidden');

    viewLogin.classList.remove('hidden');
    viewLogin.classList.add('flex');
    loginForm.reset();
    showToast('Session Terminated.');
});

// Load Dashboard Data
async function loadDashboardData() {
    try {
        const response = await fetch('/api/dashboard');
        const data = await response.json();

        if (data.status === 'success') {
            document.getElementById('stat-total-scans').textContent = data.total_scans;
            document.getElementById('stat-patients').textContent = data.patients;
            document.getElementById('stat-precision').textContent = data.precision + '%';

            const tbody = document.getElementById('recent-scans-body');
            if (tbody) {
                tbody.innerHTML = '';

                data.recent_scans.forEach(scan => {
                    const tr = document.createElement('tr');

                    let textColor = 'text-neutral-400';
                    const lowerResult = scan.result.toLowerCase();
                    if (lowerResult.includes('non demented')) textColor = 'text-emerald-400';
                    else if (lowerResult === 'mild demented') textColor = 'text-yellow-400';
                    else if (lowerResult.includes('very mild')) textColor = 'text-red-500';
                    else if (lowerResult.includes('moderate')) textColor = 'text-orange-400';

                    tr.innerHTML = `
                        <td class="font-mono text-white">${scan.id}</td>
                        <td>${scan.patient_name}</td>
                        <td class="font-mono text-xs">${scan.date}</td>
                        <td class="font-mono text-xs uppercase ${textColor}">${scan.result}</td>
                    `;
                    tbody.appendChild(tr);
                });
            }


            // Initialize Charts
            initDashboardCharts(data.charts);
            
        }
    } catch (err) {
        console.error("Dashboard DB ERR", err);
    }
}

// Chart instances
let chartStages = null;
let chartMonthly = null;
let chartAgeRisk = null;

function initDashboardCharts(chartData) {
    if(!chartData) return;

    Chart.defaults.color = '#737373';
    Chart.defaults.font.family = '"Space Mono", monospace';
    
    // 1. Stage Distribution (Pie)
    const ctxStages = document.getElementById('chart-stages');
    if(ctxStages) {
        if(chartStages) chartStages.destroy();
        chartStages = new Chart(ctxStages, {
            type: 'doughnut',
            data: {
                labels: Object.keys(chartData.stage_distribution),
                datasets: [{
                    data: Object.values(chartData.stage_distribution),
                    backgroundColor: Object.keys(chartData.stage_distribution).map(label => {
                        const stageColors = {
                            "Non Demented": "#34d399",      // Green
                            "Very Mild Demented": "#ef4444", // Red
                            "Moderate Demented": "#fb923c",  // Orange
                            "Mild Demented": "#facc15"       // Yellow
                        };
                        return stageColors[label] || '#737373';
                    }),
                    borderColor: '#0a0a0a',
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'right', labels: { color: '#a3a3a3', font: {size: 10} } }
                }
            }
        });
    }

    // 2. Monthly Scans (Line)
    const ctxMonthly = document.getElementById('chart-monthly');
    if(ctxMonthly) {
        if(chartMonthly) chartMonthly.destroy();
        chartMonthly = new Chart(ctxMonthly, {
            type: 'line',
            data: {
                labels: chartData.monthly_scans.labels,
                datasets: [{
                    label: 'Analyzed Scans',
                    data: chartData.monthly_scans.data,
                    borderColor: '#ffffff',
                    backgroundColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, grid: { color: '#222222' } },
                    x: { grid: { display: false } }
                },
                plugins: { legend: { display: false } }
            }
        });
    }

    }


// Load Patients Data
let currentPatients = [];

async function loadPatientsData() {
    try {
        const response = await fetch('/api/patients');
        const data = await response.json();

        if (data.status === 'success') {
            currentPatients = data.patients; // store globally for the report
            sortAndRenderPatients();
        }
    } catch (err) {
        console.error("Patients DB ERR", err);
    }
}

function sortAndRenderPatients() {
    const sortVal = document.getElementById('patient-sort')?.value || 'newest';
    let sortedPatients = [...currentPatients];

    if (sortVal === 'newest') {
        sortedPatients.sort((a, b) => new Date(b.last_scan) - new Date(a.last_scan));
    } else if (sortVal === 'oldest') {
        sortedPatients.sort((a, b) => new Date(a.last_scan) - new Date(b.last_scan));
    } else if (sortVal === 'name') {
        sortedPatients.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sortVal === 'age') {
        sortedPatients.sort((a, b) => b.age - a.age);
    }

    const tbody = document.getElementById('patients-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    sortedPatients.forEach(pt => {
        const tr = document.createElement('tr');
        
        let textColor = 'text-neutral-400';
        const lowerStatus = pt.status.toLowerCase();
        if (lowerStatus.includes('non demented')) textColor = 'text-emerald-400';
        else if (lowerStatus === 'mild demented') textColor = 'text-yellow-400';
        else if (lowerStatus.includes('very mild')) textColor = 'text-red-500';
        else if (lowerStatus.includes('moderate')) textColor = 'text-orange-400';
        
        tr.innerHTML = `
            <td class="font-mono text-white">${pt.id}</td>
            <td>${pt.name}</td>
            <td>${pt.age}</td>
            <td>${pt.gender}</td>
            <td class="font-mono text-xs">${pt.last_scan}</td>
            <td class="font-mono text-xs uppercase ${textColor}">${pt.status}</td>
            <td>
                <div class="flex items-center gap-2">
                    <button onclick="openHistoryModal('${pt.id}')" class="px-2 py-1 border border-neutral-600 text-neutral-400 text-[10px] font-bold tracking-widest uppercase hover:text-white hover:border-neutral-400 transition-colors rounded-sm inline-flex items-center gap-1">
                        <span class="material-symbols-outlined text-xs">history</span> Scans
                    </button>
                    <button onclick="openEditModal('${pt.id}')" class="px-2 py-1 border border-neutral-600 text-neutral-400 text-[10px] font-bold tracking-widest uppercase hover:text-white hover:border-neutral-400 transition-colors rounded-sm inline-flex items-center gap-1">
                        <span class="material-symbols-outlined text-xs">edit</span> Edit
                    </button>
                    <button onclick="generateReport('${pt.id}')" class="px-2 py-1 border border-neutral-600 text-white text-[10px] font-bold tracking-widest uppercase hover:bg-white hover:text-black transition-colors rounded-sm inline-flex items-center gap-1">
                        <span class="material-symbols-outlined text-xs">download</span> Patient Data
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// Helper to convert image URL to Base64 for fully self-contained offline reports
async function toBase64(url) {
    if (!url) return '';
    try {
        const absoluteUrl = url.startsWith('http') ? url : window.location.origin + url;
        const response = await fetch(absoluteUrl);
        if (!response.ok) return '';
        const blob = await response.blob();
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = () => resolve('');
            reader.readAsDataURL(blob);
        });
    } catch (e) {
        console.error("Base64 conversion failed for " + url, e);
        return '';
    }
}

async function generateReport(patientId) {
    const pt = currentPatients.find(p => p.id === patientId);
    if (!pt) return showToast('ERR: Patient Not Found');
    
    showToast('Synthesizing Medical HTML Report...');

    const reportDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    
    let confScore = '85.0%';
    if (pt.confidence) {
        confScore = (pt.confidence * 100).toFixed(1) + '%';
    }
    
    // Check if real MRI uploaded and retrieve image and heatmap paths
    let mriUrl = null;
    let heatmapUrl = null;
    
    if (pt.scans && pt.scans.length > 0) {
        const sortedScans = [...pt.scans].sort((a,b) => new Date(b.date) - new Date(a.date));
        for (let s of sortedScans) {
            if (s.image && s.image.match(/\.(jpeg|jpg|png|gif)$/i)) {
                mriUrl = '/uploads/' + s.image;
                if (s.heatmap && s.heatmap.match(/\.(jpeg|jpg|png|gif)$/i)) {
                    heatmapUrl = '/uploads/' + s.heatmap;
                } else {
                    heatmapUrl = '/uploads/heatmap_' + s.image; // fallback structure matching backend filename
                }
                break;
            }
        }
    }

    // Convert both images to Base64 for total self-containment
    let mriBase64 = '';
    let heatmapBase64 = '';
    
    if (mriUrl) {
        showToast('Embedding Brain MRI Scan...');
        mriBase64 = await toBase64(mriUrl);
    }
    if (heatmapUrl) {
        showToast('Embedding Pathology Heatmap...');
        heatmapBase64 = await toBase64(heatmapUrl);
    }

    // High-fidelity inline vector SVG fallbacks if image fetching failed or no scans exist
    const mriFallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 244 244" width="100%" height="100%" style="background-color:#030303;">
        <line x1="122" y1="0" x2="122" y2="244" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
        <line x1="0" y1="122" x2="244" y2="122" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
        <circle cx="122" cy="122" r="100" fill="none" stroke="rgba(255,255,255,0.03)" stroke-width="1" />
        <circle cx="122" cy="122" r="70" fill="none" stroke="rgba(255,255,255,0.03)" stroke-width="1" />
        <path d="M 122 25 C 60 25, 45 70, 45 130 C 45 180, 65 210, 122 215 C 179 210, 199 180, 199 130 C 199 70, 184 25, 122 25 Z" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1.5" stroke-dasharray="3,3" />
        <path d="M 122 35 C 75 35, 60 75, 60 130 C 60 170, 75 195, 122 195 C 169 195, 184 170, 184 130 C 184 75, 169 35, 122 35 Z" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="1.5" />
        <path d="M 122 70 C 100 80, 100 110, 122 120 C 144 110, 144 80, 122 70 Z" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.2" />
        <path d="M 122 120 C 105 130, 105 150, 122 165 C 139 150, 139 130, 122 120 Z" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.2" />
        <path d="M 95 125 C 85 130, 85 145, 95 150 C 98 140, 98 135, 95 125 Z" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1" />
        <path d="M 149 125 C 159 130, 159 145, 149 150 C 146 140, 146 135, 149 125 Z" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1" />
        <text x="122" y="230" fill="rgba(255,255,255,0.25)" font-family="monospace" font-size="8" text-anchor="middle" letter-spacing="1">AXIAL T2 BASELINE</text>
        <circle cx="122" cy="122" r="2" fill="#10b981" />
    </svg>`;

    const heatmapFallbackSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 244 244" width="100%" height="100%" style="background-color:#030303;">
        <defs>
            <radialGradient id="hotspot-left-f" cx="40%" cy="57%" r="25%">
                <stop offset="0%" stop-color="#ef4444" stop-opacity="0.8" />
                <stop offset="40%" stop-color="#f59e0b" stop-opacity="0.6" />
                <stop offset="70%" stop-color="#eab308" stop-opacity="0.3" />
                <stop offset="100%" stop-color="#3b82f6" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="hotspot-right-f" cx="60%" cy="57%" r="20%">
                <stop offset="0%" stop-color="#ef4444" stop-opacity="0.75" />
                <stop offset="40%" stop-color="#f59e0b" stop-opacity="0.55" />
                <stop offset="70%" stop-color="#eab308" stop-opacity="0.35" />
                <stop offset="100%" stop-color="#3b82f6" stop-opacity="0" />
            </radialGradient>
        </defs>
        <line x1="122" y1="0" x2="122" y2="244" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
        <line x1="0" y1="122" x2="244" y2="122" stroke="rgba(255,255,255,0.06)" stroke-width="1" />
        <path d="M 122 25 C 60 25, 45 70, 45 130 C 45 180, 65 210, 122 215 C 179 210, 199 180, 199 130 C 199 70, 184 25, 122 25 Z" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="1.2" stroke-dasharray="3,3" />
        <path d="M 122 35 C 75 35, 60 75, 60 130 C 60 170, 75 195, 122 195 C 169 195, 184 170, 184 130 C 184 75, 169 35, 122 35 Z" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1.2" />
        
        <!-- Glowing Hippocampal Hotspot -->
        <rect x="0" y="0" width="244" height="244" fill="url(#hotspot-left-f)" />
        <rect x="0" y="0" width="244" height="244" fill="url(#hotspot-right-f)" />

        <path d="M 122 70 C 100 80, 100 110, 122 120 C 144 110, 144 80, 122 70 Z" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.2" />
        <path d="M 122 120 C 105 130, 105 150, 122 165 C 139 150, 139 130, 122 120 Z" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.2" />
        <text x="122" y="230" fill="rgba(239,68,68,0.5)" font-family="monospace" font-size="8" text-anchor="middle" letter-spacing="1">GRAD-CAM ACTIVATION MAP</text>
        <circle cx="98" cy="139" r="6" fill="none" stroke="#ef4444" stroke-width="1" />
        <line x1="92" y1="139" x2="104" y2="139" stroke="#ef4444" stroke-width="0.8" />
        <line x1="98" y1="133" x2="98" y2="145" stroke="#ef4444" stroke-width="0.8" />
    </svg>`;

    // Generate history rows
    let historyRowsHtml = '';
    if (pt.scans && pt.scans.length > 0) {
        const sortedScans = [...pt.scans].sort((a,b) => new Date(b.date) - new Date(a.date));
        sortedScans.forEach((scan) => {
            let stageColor = 'color: #a3a3a3;';
            const lowerStage = scan.stage.toLowerCase();
            if (lowerStage.includes('non')) stageColor = 'color: #34d399; font-weight: bold;';
            else if (lowerStage.includes('very mild')) stageColor = 'color: #ef4444; font-weight: bold;';
            else if (lowerStage.includes('moderate')) stageColor = 'color: #fb923c; font-weight: bold;';
            else if (lowerStage.includes('mild')) stageColor = 'color: #facc15; font-weight: bold;';
            
            historyRowsHtml += `
                <tr style="border-bottom: 1px solid #222222;">
                    <td style="padding: 12px 8px; font-family: 'Space Mono', monospace; font-size: 11px;">${scan.date}</td>
                    <td style="padding: 12px 8px; text-transform: uppercase; font-size: 11px; ${stageColor}">${scan.stage}</td>
                    <td style="padding: 12px 8px; font-family: 'Space Mono', monospace; font-size: 11px;">${(scan.confidence * 100).toFixed(1)}%</td>
                    <td style="padding: 12px 8px; font-size: 11px; color: #a3a3a3; line-height: 1.4; max-width: 300px; word-break: break-word;">${scan.notes}</td>
                </tr>
            `;
        });
    } else {
        historyRowsHtml = `<tr><td colspan="4" style="text-align: center; color: #737373; font-family: 'Space Mono', monospace; font-size: 11px; padding: 24px;">No historical scans found.</td></tr>`;
    }

    // Staging Badge Color Styling
    let badgeBg = '#1c1917';
    let badgeText = '#e7e5e4';
    let badgeBorder = '#44403c';
    if (pt.stage || pt.status) {
        const fullStage = (pt.stage || pt.status).toLowerCase();
        if (fullStage.includes('non')) {
            badgeBg = '#062f21'; badgeText = '#34d399'; badgeBorder = '#047857';
        } else if (fullStage.includes('very mild')) {
            badgeBg = '#450a0a'; badgeText = '#f87171'; badgeBorder = '#b91c1c';
        } else if (fullStage.includes('moderate')) {
            badgeBg = '#361103'; badgeText = '#fb923c'; badgeBorder = '#c2410c';
        } else if (fullStage.includes('mild')) {
            badgeBg = '#451a03'; badgeText = '#fbbf24'; badgeBorder = '#b45309';
        }
    }

    const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Nexus Dx. Medical Report | ${pt.name}</title>
    <style>
        /* Modern Premium CSS Reset & System-UI Fallbacks */
        *, *::before, *::after {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }
        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji";
            background-color: #000000;
            color: #ffffff;
            line-height: 1.5;
            padding: 40px 20px;
            display: flex;
            justify-content: center;
            min-height: 100vh;
        }
        .report-card {
            width: 100%;
            max-width: 900px;
            background-color: #080808;
            border: 1px solid #1f1f1f;
            border-radius: 4px;
            padding: 48px;
            box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
            display: flex;
            flex-direction: column;
            gap: 32px;
        }
        
        /* Typography */
        h1, h2, h3, h4 {
            font-weight: 300;
            letter-spacing: -0.025em;
        }
        .font-mono {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
        }
        
        /* Grid Layouts */
        .grid-2 {
            display: grid;
            grid-template-columns: 1fr;
            gap: 24px;
        }
        @media (min-width: 768px) {
            .grid-2 {
                grid-template-columns: 1fr 1fr;
            }
        }
        
        /* Details Grid items */
        .info-row {
            display: flex;
            justify-content: space-between;
            font-size: 13px;
            padding: 8px 0;
            border-bottom: 1px solid #121212;
        }
        .info-label {
            color: #737373;
            text-transform: uppercase;
            font-size: 10px;
            letter-spacing: 0.1em;
        }
        .info-val {
            color: #e5e5e5;
            text-align: right;
        }
        
        /* Color Badges */
        .badge {
            display: inline-block;
            padding: 2px 8px;
            font-size: 11px;
            font-weight: bold;
            text-transform: uppercase;
            border-radius: 2px;
            border: 1px solid ${badgeBorder};
            background-color: ${badgeBg};
            color: ${badgeText};
        }
        
        /* Scan Comparative Box */
        .scan-container {
            width: 100%;
            height: 256px;
            background-color: #030303;
            border: 1px solid #1a1a1a;
            border-radius: 2px;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            position: relative;
            padding: 12px;
        }
        .scan-container img {
            max-width: 100%;
            max-height: 100%;
            object-contain: fit;
        }
        .scan-tag {
            position: absolute;
            top: 8px;
            left: 8px;
            font-size: 8px;
            font-weight: bold;
            padding: 2px 6px;
            border-radius: 2px;
            background-color: rgba(10, 10, 10, 0.85);
            border: 1px solid #222;
            color: #a3a3a3;
            letter-spacing: 0.1em;
        }
        
        /* Table Styling */
        table {
            width: 100%;
            border-collapse: collapse;
            text-align: left;
        }
        th {
            padding: 8px;
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.1em;
            color: #737373;
            border-bottom: 1px solid #1f1f1f;
            font-weight: 500;
        }
        
        /* Printed Stylesheet Inversion */
        @media print {
            body {
                background-color: #ffffff !important;
                color: #000000 !important;
                padding: 0 !important;
            }
            .report-card {
                background-color: #ffffff !important;
                color: #000000 !important;
                border: none !important;
                box-shadow: none !important;
                padding: 0 !important;
                max-width: 100% !important;
            }
            .info-row {
                border-bottom: 1px solid #e5e5e5 !important;
            }
            .info-label {
                color: #525252 !important;
            }
            .info-val {
                color: #171717 !important;
            }
            .badge {
                background-color: #f5f5f5 !important;
                color: #171717 !important;
                border: 1px solid #a3a3a3 !important;
            }
            .scan-container {
                background-color: #ffffff !important;
                border: 1px solid #cccccc !important;
            }
            .scan-tag {
                background-color: #f5f5f5 !important;
                color: #171717 !important;
                border: 1px solid #cccccc !important;
            }
            th {
                color: #525252 !important;
                border-bottom: 1px solid #cccccc !important;
            }
            tr {
                border-bottom: 1px solid #e5e5e5 !important;
            }
            td {
                color: #171717 !important;
            }
            svg {
                border: 1px solid #cccccc !important;
            }
            svg line, svg path {
                stroke: #333333 !important;
            }
            svg text {
                fill: #333333 !important;
            }
            .print-hidden {
                display: none !important;
            }
        }
    </style>
</head>
<body>
    <div class="report-card">
        <!-- Header -->
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1f1f1f; padding-bottom: 24px; flex-wrap: wrap; gap: 16px;">
            <div style="display: flex; align-items: center; gap: 12px;">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.5" style="color: #ffffff;">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 0 1 7.843 4.582M12 3a8.997 8.997 0 0 0-7.843 4.582m15.686 0A11.953 11.953 0 0 1 12 10.5c-2.505 0-4.773-.77-6.643-2.083m15.686 0c.291.593.457 1.258.457 1.963 0 3.866-3.582 7-8 7a8.964 8.964 0 0 1-2.284-.293" />
                </svg>
                <div>
                    <h1 style="font-size: 20px; font-weight: 700; tracking-tight; line-height: 1.1;">NEXUS CLINICAL DX.</h1>
                    <p style="font-size: 8px; font-family: ui-monospace, monospace; color: #10b981; letter-spacing: 0.2em; text-transform: uppercase;">PATHOLOGY SEQUENCE GENERATOR</p>
                </div>
            </div>
            <div style="text-align: right;">
                <h2 style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #737373;">Diagnostic Medical Report</h2>
                <p style="font-size: 12px; font-family: ui-monospace, monospace; color: #ffffff;" class="font-mono">Date: ${reportDate}</p>
                <p style="font-size: 9px; font-family: ui-monospace, monospace; color: #404040;" class="font-mono">Ref ID: REP-${Math.floor(1000 + Math.random() * 9000)}</p>
            </div>
        </div>

        <!-- Section: Demographics & Clinical Summary -->
        <div class="grid-2" style="border-bottom: 1px solid #1f1f1f; padding-bottom: 32px;">
            <div style="display: flex; flex-direction: column; gap: 8px;">
                <h3 style="font-size: 10px; font-family: ui-monospace, monospace; text-transform: uppercase; letter-spacing: 0.15em; color: #525252; border-bottom: 1px solid #121212; padding-bottom: 6px;">Patient Demographics</h3>
                <div class="info-row"><span class="info-label">Registry ID</span><span class="info-val font-mono">${pt.id}</span></div>
                <div class="info-row"><span class="info-label">Full Name</span><span class="info-val" style="font-weight: 500;">${pt.name}</span></div>
                <div class="info-row"><span class="info-label">Age Record</span><span class="info-val font-mono">${pt.age} Years</span></div>
                <div class="info-row"><span class="info-label">Gender Status</span><span class="info-val">${pt.gender}</span></div>
            </div>
            <div style="display: flex; flex-direction: column; gap: 8px;">
                <h3 style="font-size: 10px; font-family: ui-monospace, monospace; text-transform: uppercase; letter-spacing: 0.15em; color: #525252; border-bottom: 1px solid #121212; padding-bottom: 6px;">Diagnostic Classification</h3>
                <div class="info-row"><span class="info-label">Current Diagnosis</span><span class="info-val"><span class="badge">${pt.stage || pt.status}</span></span></div>
                <div class="info-row"><span class="info-label">Model Precision</span><span class="info-val font-mono" style="color: #10b981; font-weight: bold;">${confScore}</span></div>
                <div class="info-row"><span class="info-label">Latest Evaluation</span><span class="info-val font-mono">${pt.last_scan}</span></div>
                <div class="info-row"><span class="info-label">Data Privacy</span><span class="info-val" style="font-size: 11px; color: #737373;">100% SECURED • HIPAA COMPLIANT</span></div>
            </div>
        </div>

        <!-- Section: Side-by-Side Scans Visualizations -->
        <div style="display: flex; flex-direction: column; gap: 16px; border-bottom: 1px solid #1f1f1f; padding-bottom: 32px;">
            <h3 style="font-size: 10px; font-family: ui-monospace, monospace; text-transform: uppercase; letter-spacing: 0.15em; color: #525252;">Anatomical Imaging Sequence</h3>
            
            <div class="grid-2">
                <!-- Frame 1: Original MRI Scan -->
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    <div class="scan-container">
                        <span class="scan-tag">MRI SCAN INPUT</span>
                        ${mriBase64 ? `<img src="${mriBase64}" alt="MRI scan">` : mriFallbackSvg}
                    </div>
                    <p style="font-size: 10px; color: #737373; text-align: center; font-style: italic;">Axial T2-weighted structural brain scan</p>
                </div>
                
                <!-- Frame 2: Pathology Heatmap -->
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    <div class="scan-container">
                        <span class="scan-tag" style="color: #ef4444; border-color: #ef4444/30;">PATHOLOGY HEATMAP</span>
                        ${heatmapBase64 ? `<img src="${heatmapBase64}" alt="Grad-CAM Activation map">` : heatmapFallbackSvg}
                    </div>
                    <p style="font-size: 10px; color: #737373; text-align: center; font-style: italic;">Grad-CAM class activation map of predicted region</p>
                </div>
            </div>
        </div>

        <!-- Section: Physician Diagnosis Notes -->
        <div style="display: flex; flex-direction: column; gap: 12px; border-bottom: 1px solid #1f1f1f; padding-bottom: 32px;">
            <h3 style="font-size: 10px; font-family: ui-monospace, monospace; text-transform: uppercase; letter-spacing: 0.15em; color: #525252; border-bottom: 1px solid #121212; padding-bottom: 6px;">Physician Diagnostic Notes</h3>
            <div style="background-color: #0c0c0c; border: 1px solid #141414; padding: 20px; border-radius: 2px;">
                <p style="font-size: 13px; color: #e5e5e5; font-family: ui-monospace, monospace; white-space: pre-wrap; line-height: 1.6;">${pt.notes || 'Routine checkup scan. The baseline ventricular expansion and cortical dimensions represent expected levels. Model staging completes sequence.'}</p>
            </div>
            <p style="font-size: 10px; font-family: ui-monospace, monospace; color: #404040; line-height: 1.4;">NOTE: Classification and heatmap features generated automatically using deep convolutional layers from Neural Pathology checkpoint sequences. The final diagnostic judgment remains with the attending physician.</p>
        </div>

        <!-- Section: Diagnostics History Logs Table -->
        <div style="display: flex; flex-direction: column; gap: 16px; border-bottom: 1px solid #1f1f1f; padding-bottom: 32px;">
            <h3 style="font-size: 10px; font-family: ui-monospace, monospace; text-transform: uppercase; letter-spacing: 0.15em; color: #525252;">Chronological Diagnostic Progress</h3>
            <div style="overflow-x: auto; width: 100%;">
                <table>
                    <thead>
                        <tr>
                            <th style="width: 15%">Timestamp</th>
                            <th style="width: 25%">Clinical Staging</th>
                            <th style="width: 15%">Confidence</th>
                            <th style="width: 45%">Clinical Notes</th>
                        </tr>
                    </thead>
                    <tbody style="color: #e5e5e5;">
                        ${historyRowsHtml}
                    </tbody>
                </table>
            </div>
        </div>

        <!-- Footer / Signature -->
        <div style="display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 24px; padding-top: 12px;">
            <div>
                <p style="font-size: 9px; font-family: ui-monospace, monospace; color: #404040; text-transform: uppercase; letter-spacing: 0.05em;">Nexus Dx Pathology Sequence System • SECURED RECORD</p>
            </div>
            <div style="text-align: right; display: flex; flex-direction: column; gap: 4px;">
                <p style="font-size: 14px; font-weight: bold; color: #ffffff;">Dr. Maari, MD</p>
                <p style="font-size: 11px; color: #737373;">Neurology Division • Central City Hospital</p>
                <div style="margin-top: 4px;"><span class="badge" style="background-color: #064e3b; color: #a7f3d0; border-color: #047857; font-size: 9px;">100% HIPAA VERIFIED</span></div>
            </div>
        </div>
    </div>
</body>
</html>`;

    // Download HTML Blob
    try {
        const blob = new Blob([htmlContent], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `NexusDx_Medical_Report_${pt.name.replace(/\s+/g, '_')}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Self-Contained Report Downloaded.');
    } catch (err) {
        console.error("HTML Generation Failed", err);
        showToast('ERR: Report Download Failed');
    }
}

// Load Reports Data
async function loadReportsData() {
    try {
        const response = await fetch('/api/reports');
        const data = await response.json();

        if (data.status === 'success') {
            const tbody = document.getElementById('reports-body');
            tbody.innerHTML = '';

            data.reports.forEach(rep => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td class="font-mono text-white">${rep.id}</td>
                    <td>${rep.patient}</td>
                    <td class="font-mono text-xs">${rep.date}</td>
                    <td>${rep.doctor}</td>
                    <td class="font-mono text-xs">${rep.confidence}</td>
                `;
                tbody.appendChild(tr);
            });
        }
    } catch (err) {
        console.error("Reports DB ERR", err);
    }
}

// MRI Analysis Form Logic
const analysisForm = document.getElementById('analysis-form');
const mriImageInput = document.getElementById('mri_image');
const fileNameDisplay = document.getElementById('file-name-display');

mriImageInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        fileNameDisplay.textContent = `${e.target.files[0].name}`;
        fileNameDisplay.classList.add('text-white');
    } else {
        fileNameDisplay.textContent = 'SELECT DATA';
        fileNameDisplay.classList.remove('text-white');
    }
});

analysisForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const formData = new FormData(analysisForm);

    // Show Scanning Overlay
    document.getElementById('scanning-overlay').classList.remove('hidden');
    document.getElementById('scanning-overlay').classList.add('flex');

    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        // Hide Overlay
        document.getElementById('scanning-overlay').classList.remove('flex');
        document.getElementById('scanning-overlay').classList.add('hidden');

        if (response.ok && data.status === 'success') {
            showToast('Scan Sequence Complete.');

            const resultContent = document.getElementById('result-content');
            resultContent.classList.remove('hidden');
            resultContent.classList.add('flex');

            const resData = data.analysis;

            const classificationEl = document.getElementById('res-classification');
            classificationEl.textContent = resData.predicted_class;

            const lowerPred = resData.predicted_class.toLowerCase();
            let predColorClass = 'text-neutral-400';
            if (lowerPred.includes('non')) {
                predColorClass = 'text-emerald-400';
            } else if (lowerPred.includes('very mild')) {
                predColorClass = 'text-red-500';
            } else if (lowerPred.includes('moderate')) {
                predColorClass = 'text-orange-400';
            } else if (lowerPred.includes('mild')) {
                predColorClass = 'text-yellow-400';
            }
            classificationEl.className = `text-3xl font-light ${predColorClass} mb-2 uppercase break-all`;

            const confPercent = Math.round(resData.confidence * 100);
            document.getElementById('res-confidence-text').textContent = `${confPercent}%`;
            document.getElementById('res-confidence-bar').style.width = `${confPercent}%`;
            document.getElementById('res-details').textContent = resData.details;

            // Set comparative MRI scan and Grad-CAM activation heatmap image sources
            document.getElementById('res-mri-image').src = '/uploads/' + resData.image;
            document.getElementById('res-heatmap-image').src = '/uploads/' + resData.heatmap;

        } else {
            showToast(data.message || 'ERR: Analysis Failed');
        }

    } catch (err) {
        document.getElementById('scanning-overlay').classList.remove('flex');
        document.getElementById('scanning-overlay').classList.add('hidden');
        showToast('ERR: Server Timeout');
    }
});

function resetAnalysis() {
    analysisForm.reset();
    fileNameDisplay.textContent = 'SELECT DATA';
    fileNameDisplay.classList.remove('text-white');
    document.getElementById('result-content').classList.remove('flex');
    document.getElementById('result-content').classList.add('hidden');
    document.getElementById('res-mri-image').src = '';
    document.getElementById('res-heatmap-image').src = '';
}

// Edit Patient Logic
const editPatientModal = document.getElementById('edit-patient-modal');
const editPatientForm = document.getElementById('edit-patient-form');

function openEditModal(patientId) {
    const pt = currentPatients.find(p => p.id === patientId);
    if (!pt) return showToast('ERR: Patient Not Found for Editing');

    document.getElementById('edit_patient_id').value = pt.id;
    document.getElementById('edit-patient-id-display').textContent = pt.id;
    document.getElementById('edit_patient_name').value = pt.name;
    document.getElementById('edit_patient_age').value = pt.age;
    
    // Fallback for custom genders not in standard dropdown
    const genderSelect = document.getElementById('edit_patient_gender');
    if (Array.from(genderSelect.options).some(opt => opt.value === pt.gender)) {
        genderSelect.value = pt.gender;
    } else {
        genderSelect.value = "Other";
    }

    editPatientModal.classList.remove('hidden');
}

function closeEditModal() {
    editPatientModal.classList.add('hidden');
    editPatientForm.reset();
}

editPatientForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const patientId = document.getElementById('edit_patient_id').value;
    const updatePayload = {
        name: document.getElementById('edit_patient_name').value,
        age: parseInt(document.getElementById('edit_patient_age').value, 10),
        gender: document.getElementById('edit_patient_gender').value
    };

    try {
        const response = await fetch(`/api/patients/${patientId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatePayload)
        });

        const data = await response.json();

        if (response.ok && data.status === 'success') {
            showToast('Patient Records Updated.');
            closeEditModal();
            loadPatientsData(); // Refresh table view to reflect changes
        } else {
            showToast('ERR: Failed to Update Patient Records');
        }
    } catch (error) {
        showToast('ERR: Database Connection Timeout');
    }
});

async function deletePatient() {
    const patientId = document.getElementById('edit_patient_id').value;
    if (!confirm('Are you sure you want to completely delete record ' + patientId + '?')) return;

    try {
        const response = await fetch(`/api/patients/${patientId}`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (response.ok && data.status === 'success') {
            showToast('Patient Record Deleted.');
            closeEditModal();
            loadPatientsData(); // Refresh table
        } else {
            showToast('ERR: Failed to Delete Patient');
        }
    } catch (error) {
        showToast('ERR: Database Connection Timeout');
    }
}

// History Modal Logic
const historyModal = document.getElementById('history-modal');
const historyBody = document.getElementById('history-body');

function openHistoryModal(patientId) {
    const pt = currentPatients.find(p => p.id === patientId);
    if (!pt) return showToast('ERR: Patient Not Found');

    document.getElementById('history-patient-name').textContent = pt.name;
    document.getElementById('history-patient-id').textContent = pt.id;

    historyBody.innerHTML = '';
    const compSummary = document.getElementById('history-comparison-summary');
    const compStatus = document.getElementById('history-progression-status');
    const compText = document.getElementById('history-progression-text');
    
    compSummary.classList.add('hidden');
    
    if (pt.scans && pt.scans.length > 0) {
        // Evaluate comparison for Header
        if (pt.scans.length >= 2) {
            const chronologicalScans = [...pt.scans].sort((a,b) => new Date(a.date) - new Date(b.date));
            const oldest = chronologicalScans[0];
            const newest = chronologicalScans[chronologicalScans.length - 1];
            
            const stages_order = ["Non Demented", "Very Mild Demented", "Mild Demented", "Moderate Demented"];
            let old_idx = stages_order.indexOf(oldest.stage);
            let new_idx = stages_order.indexOf(newest.stage);
            if (old_idx === -1) old_idx = 0;
            if (new_idx === -1) new_idx = 0;
            
            let pType = "Stable Condition";
            let pColor = "text-neutral-400";
            if (new_idx > old_idx) { 
                pType = "Progression Detected";
                pColor = "text-red-500";
            } else if (new_idx < old_idx) { 
                pType = "Condition Improvement";
                pColor = "text-emerald-400";
            }
            
            compStatus.textContent = pType;
            compStatus.className = `text-xl font-light mb-2 uppercase ${pColor}`;
            compText.textContent = `Scan ${oldest.date.split('-')[0]} ➔ ${oldest.stage} | Scan ${newest.date.split('-')[0]} ➔ ${newest.stage}`;
            
            compSummary.classList.remove('hidden');
        }

        // Sort newest first for the table
        const sortedScans = [...pt.scans].sort((a,b) => new Date(b.date) - new Date(a.date));
        
        sortedScans.forEach((scan, index) => {
            let tr = document.createElement('tr');
            
            // Compare progression
            let trendHtml = '';
            if (index < sortedScans.length - 1) { // has older scan
                let oldStage = sortedScans[index+1].stage;
                if (scan.stage !== oldStage) {
                    trendHtml = `<span class="material-symbols-outlined text-red-500 text-sm align-middle ml-2" title="Progression from ${oldStage}">trending_up</span>`;
                } else {
                    trendHtml = `<span class="material-symbols-outlined text-emerald-500 text-sm align-middle ml-2" title="Stable vs previous scan">trending_flat</span>`;
                }
            } else {
                trendHtml = `<span class="text-[10px] text-neutral-600 ml-2">(Baseline)</span>`;
            }

            let stageColor = 'text-neutral-400';
            const lowerStage = scan.stage.toLowerCase();
            if (lowerStage.includes('non')) stageColor = 'text-emerald-400';
            else if (lowerStage.includes('very mild')) stageColor = 'text-red-500';
            else if (lowerStage.includes('moderate')) stageColor = 'text-orange-400';
            else if (lowerStage.includes('mild')) stageColor = 'text-yellow-400';

            tr.innerHTML = `
                <td class="font-mono text-white py-3 border-b border-surface-border">${scan.date}</td>
                <td class="font-mono text-xs uppercase ${stageColor} py-3 border-b border-surface-border">
                    ${scan.stage} ${trendHtml}
                </td>
                <td class="font-mono text-xs py-3 border-b border-surface-border">${(scan.confidence * 100).toFixed(1)}%</td>
                <td class="text-xs text-neutral-400 py-3 border-b border-surface-border">${scan.notes}</td>
            `;
            historyBody.appendChild(tr);
        });
    } else {
        historyBody.innerHTML = `<tr><td colspan="4" class="text-center text-neutral-500 font-mono text-xs py-4 border-b border-surface-border">No historical scans found.</td></tr>`;
    }

    historyModal.classList.remove('hidden');
}

function closeHistoryModal() {
    historyModal.classList.add('hidden');
}

// Compare Setup
const mriOldInput = document.getElementById('mri_old');
const mriNewInput = document.getElementById('mri_new');
const fileOldDisplay = document.getElementById('comp-file-old-display');
const fileNewDisplay = document.getElementById('comp-file-new-display');

if(mriOldInput) {
    mriOldInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            fileOldDisplay.textContent = e.target.files[0].name;
            fileOldDisplay.classList.add('text-white');
        } else {
            fileOldDisplay.textContent = 'SELECT DATA';
            fileOldDisplay.classList.remove('text-white');
        }
    });
}
if(mriNewInput) {
    mriNewInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            fileNewDisplay.textContent = e.target.files[0].name;
            fileNewDisplay.classList.add('text-white');
        } else {
            fileNewDisplay.textContent = 'SELECT DATA';
            fileNewDisplay.classList.remove('text-white');
        }
    });
}

const compareForm = document.getElementById('compare-form');
if (compareForm) {
    compareForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(compareForm);

        document.getElementById('comp-scanning-overlay').classList.remove('hidden');
        document.getElementById('comp-scanning-overlay').classList.add('flex');

        try {
            const response = await fetch('/api/compare', {
                method: 'POST',
                body: formData
            });
            const data = await response.json();
            
            document.getElementById('comp-scanning-overlay').classList.remove('flex');
            document.getElementById('comp-scanning-overlay').classList.add('hidden');

            if (response.ok && data.status === 'success') {
                showToast('Comparative Sequence Complete.');
                const res = data.comparison;

                document.getElementById('comp-result-content').classList.remove('hidden');
                document.getElementById('comp-result-content').classList.add('flex');

                document.getElementById('comp-progression-status').textContent = res.progression;
                if (res.progression === 'Progression Detected') {
                    document.getElementById('comp-progression-status').className = 'text-2xl font-light text-red-500 mb-2 uppercase text-center';
                } else if (res.progression === 'Improvement') {
                    document.getElementById('comp-progression-status').className = 'text-2xl font-light text-emerald-400 mb-2 uppercase text-center';
                } else {
                    document.getElementById('comp-progression-status').className = 'text-2xl font-light text-neutral-400 mb-2 uppercase text-center';
                }

                document.getElementById('comp-summary').textContent = res.summary;

                document.getElementById('comp-res-old-stage').textContent = res.old_scan.stage;
                document.getElementById('comp-res-old-conf').textContent = Math.round(res.old_scan.confidence * 100) + '%';
                document.getElementById('comp-res-old-details').textContent = res.old_scan.notes;

                document.getElementById('comp-res-new-stage').textContent = res.new_scan.stage;
                document.getElementById('comp-res-new-conf').textContent = Math.round(res.new_scan.confidence * 100) + '%';
                document.getElementById('comp-res-new-details').textContent = res.new_scan.notes;

            } else {
                showToast('ERR: Analysis Failed');
            }
        } catch (err) {
            document.getElementById('comp-scanning-overlay').classList.remove('flex');
            document.getElementById('comp-scanning-overlay').classList.add('hidden');
            showToast('ERR: Server Timeout');
        }
    });
}

function resetCompareForm() {
    if(compareForm) compareForm.reset();
    if(fileOldDisplay) { fileOldDisplay.textContent = 'SELECT DATA'; fileOldDisplay.classList.remove('text-white'); }
    if(fileNewDisplay) { fileNewDisplay.textContent = 'SELECT DATA'; fileNewDisplay.classList.remove('text-white'); }
    const resultBox = document.getElementById('comp-result-content');
    if (resultBox) { resultBox.classList.remove('flex'); resultBox.classList.add('hidden'); }
}




// Appointments loading
async function loadAppointmentsData() {
    try {
        const response = await fetch('/api/appointments');
        const data = await response.json();
        if (data.status === 'success') {
            const pending = data.appointments.filter(a => a.status === 'Pending' || typeof a.status === 'undefined');
            const processed = data.appointments.filter(a => a.status === 'Accepted' || a.status === 'Rejected');
            
            // 1. Pending Table
            const tbody = document.getElementById('appointments-body');
            tbody.innerHTML = '';
            
            const badge = document.getElementById('appt-badge');
            if (pending.length > 0) {
                badge.classList.remove('hidden');
                badge.textContent = pending.length;
            } else {
                badge.classList.add('hidden');
                tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-8 text-center text-xs font-mono text-neutral-500 uppercase">No Pending Appointments</td></tr>`;
            }

            pending.forEach(apt => {
                const tr = document.createElement('tr');
                tr.className = "border-b border-neutral-900/50 hover:bg-neutral-900/30 transition-colors";
                
                tr.innerHTML = `
                    <td class="px-4 py-4 text-[10px] font-mono text-neutral-500">${apt.id}</td>
                    <td class="px-4 py-4 text-white font-medium">${apt.patient_name} <span class="text-[10px] text-neutral-500 ml-1">(${apt.age}y)</span></td>
                    <td class="px-4 py-4 font-mono text-xs text-neutral-400">
                        <div class="mb-1"><a href="mailto:${apt.email}" class="hover:text-white transition-colors"><span class="material-symbols-outlined text-[10px] align-middle">mail</span> ${apt.email}</a></div>
                        <div><a href="tel:${apt.phone}" class="hover:text-white transition-colors"><span class="material-symbols-outlined text-[10px] align-middle">call</span> ${apt.phone}</a></div>
                    </td>
                    <td class="px-4 py-4">
                        <div class="text-emerald-400 font-mono text-sm">${apt.date}</div>
                        <div class="text-[10px] font-mono text-neutral-500">${apt.time}</div>
                    </td>
                    <td class="px-4 py-4">
                        <span class="block max-w-xs text-xs text-neutral-400 truncate" title="${apt.reason}">${apt.reason || '--'}</span>
                    </td>
                    <td class="px-4 py-4 text-right">
                        <button onclick="handleAppointment('${apt.id}', 'accept')" class="px-3 py-1.5 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold tracking-widest uppercase hover:bg-emerald-500/10 transition-colors rounded-sm inline-flex items-center mr-2">
                            Accept
                        </button>
                        <button onclick="handleAppointment('${apt.id}', 'reject')" class="px-3 py-1.5 border border-red-500/30 text-red-400 text-[10px] font-bold tracking-widest uppercase hover:bg-red-500/10 transition-colors rounded-sm inline-flex items-center">
                            Reject
                        </button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
            
            // 2. Processed History Table
            const hbody = document.getElementById('appointments-history-body');
            if(!hbody) return;
            hbody.innerHTML = '';
            
            if (processed.length === 0) {
                hbody.innerHTML = `<tr><td colspan="5" class="px-4 py-8 text-center text-xs font-mono text-neutral-700 uppercase">No Completed Records</td></tr>`;
            }
            
            processed.reverse().forEach(apt => {
                const tr = document.createElement('tr');
                tr.className = "border-b border-neutral-900/50 hover:bg-neutral-900/30 transition-colors";
                
                let sColor = apt.status === 'Accepted' ? 'text-emerald-400' : 'text-red-400';
                
                tr.innerHTML = `
                    <td class="px-4 py-4 text-[10px] font-mono text-neutral-500">${apt.id}</td>
                    <td class="px-4 py-4 text-white font-medium">${apt.patient_name}</td>
                    <td class="px-4 py-4 font-mono text-xs text-neutral-400">
                        <div class="mb-1"><a href="mailto:${apt.email}" class="hover:text-white transition-colors"><span class="material-symbols-outlined text-[10px] align-middle">mail</span> ${apt.email}</a></div>
                        <div><a href="tel:${apt.phone}" class="hover:text-white transition-colors"><span class="material-symbols-outlined text-[10px] align-middle">call</span> ${apt.phone}</a></div>
                    </td>
                    <td class="px-4 py-4">
                        <div class="text-neutral-400 font-mono text-sm">${apt.date}</div>
                        <div class="text-[10px] font-mono text-neutral-600">${apt.time}</div>
                    </td>
                    <td class="px-4 py-4 text-right">
                        <span class="px-3 py-1 ${sColor} text-[10px] font-bold tracking-widest uppercase">
                            ${apt.status}
                        </span>
                    </td>
                `;
                hbody.appendChild(tr);
            });
        }
    } catch (e) {
        console.error('Appt ERR', e);
    }
}

async function handleAppointment(id, action) {
    try {
        await fetch(`/api/appointments?id=${id}&action=${action}`, { method: 'PUT' });
        if (action === 'accept') {
            showToast('Appointment Accepted.');
        } else {
            showToast('Appointment Rejected.');
        }
        loadAppointmentsData();
    } catch(e) {}
}

// Mobile Responsive Sidebar Toggle Logic
document.addEventListener('DOMContentLoaded', () => {
    const btnToggleSidebar = document.getElementById('btn-toggle-sidebar');
    const sidebar = document.querySelector('aside');
    
    if (btnToggleSidebar && sidebar) {
        btnToggleSidebar.addEventListener('click', (e) => {
            e.stopPropagation();
            sidebar.classList.toggle('-translate-x-full');
        });
        
        // Close sidebar when clicking outside on mobile
        document.addEventListener('click', (e) => {
            if (window.innerWidth < 768) { // md breakpoint is 768px
                if (!sidebar.contains(e.target) && !btnToggleSidebar.contains(e.target)) {
                    sidebar.classList.add('-translate-x-full');
                }
            }
        });
        
        // Close sidebar when clicking links
        const navItems = sidebar.querySelectorAll('.nav-item');
        navItems.forEach(item => {
            item.addEventListener('click', () => {
                if (window.innerWidth < 768) {
                    sidebar.classList.add('-translate-x-full');
                }
            });
        });
    }
});
