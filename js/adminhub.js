/** SUPER ADMIN, BROADCAST, ADMIN TOOL, Coaching & Monitoring
 * js/adminhub.js
 * Core logic for the Admin Panel Hub system - FULLY OPTIMIZED with Weekly Performance Dropdown
 * FIXED: momo has full admin access, 0000 sees NO admin features
 */

let ahCurrentSubTab = 'stats';
let ahZeroPerfInitialized = false; // Lazy load flag
let ahSelectedWeek = 'current'; // Track selected week for performance view
let ahAvailableWeeks = []; // Store available weeks for dropdown
let ahAllAgentsWeeklyData = []; // Store all agents weekly performance

const ahTeamColors = {
    BB: 'blue-500',
    PR: 'purple-500',
    RM: 'cyan-400'
};

// IDs that can log in but receive ZERO admin features
window._RESTRICTED_ADMIN_IDS = ['0000'];


const ADMIN_HUB_TABS = ['stats', 'rebuttals', 'performance', 'zero', 'targetboard', 'profiles', 'attendance', 'breaks', 'qa'];
const ADMIN_HUB_LEGACY_DEFAULT_HIDDEN = ['profiles', 'attendance'];

function _hiddenTabsFromPermissionMap(permissionMap) {
    if (!permissionMap || typeof permissionMap !== 'object' || Array.isArray(permissionMap)) return null;
    return ADMIN_HUB_TABS.filter(tab => tab === 'breaks' ? permissionMap[tab] === false : permissionMap[tab] !== true);
}

function _getCurrentAdminHubHiddenTabs() {
    let admin = {};
    try { admin = JSON.parse(sessionStorage.getItem('currentAdmin') || '{}'); } catch (e) {}
    const email = String(admin.email || '').trim().toLowerCase();
    if (admin.isSuper === true || admin.role === 'super_admin' || email === 'rose') return [];
    try {
        const directory = JSON.parse(localStorage.getItem('biz_admins_list_v1') || '{}');
        const latest = directory[email];
        if (latest) {
            const mappedHidden = _hiddenTabsFromPermissionMap(latest.adminHubPermissions);
            if (mappedHidden) return mappedHidden;
            if (Array.isArray(latest.adminHubHiddenTabs)) return latest.adminHubHiddenTabs;
        }
    } catch (e) {}
    const sessionMappedHidden = _hiddenTabsFromPermissionMap(admin.adminHubPermissions);
    if (sessionMappedHidden) return sessionMappedHidden;
    return Array.isArray(admin.adminHubHiddenTabs) ? admin.adminHubHiddenTabs : ADMIN_HUB_LEGACY_DEFAULT_HIDDEN.slice();
}

window.canAccessAdminHubTab = function(tabId) {
    const tab = String(tabId || '').trim().toLowerCase();
    if (!ADMIN_HUB_TABS.includes(tab)) return false;
    return !_getCurrentAdminHubHiddenTabs().includes(tab);
};

window.applyAdminHubPermissions = function() {
    const hidden = _getCurrentAdminHubHiddenTabs().map(v => String(v || '').trim().toLowerCase());
    const allowed = ADMIN_HUB_TABS.filter(tab => !hidden.includes(tab));

    // Fail closed in the DOM: a section that is not assigned is never displayed,
    // even for a frame while Admin Hub is loading or while live permissions change.
    ADMIN_HUB_TABS.forEach(tab => {
        const isAllowed = allowed.includes(tab);
        const btn = document.getElementById('ah-tab-' + tab);
        const section = document.getElementById('ah-sect-' + tab);
        if (btn) {
            btn.classList.toggle('hidden', !isAllowed);
            btn.style.display = isAllowed ? '' : 'none';
            btn.setAttribute('aria-hidden', isAllowed ? 'false' : 'true');
            btn.setAttribute('aria-disabled', isAllowed ? 'false' : 'true');
            if (!isAllowed) btn.classList.remove('active');
        }
        if (section && !isAllowed) section.classList.add('hidden');
    });

    // Keep the admin on an assigned section. If their current/active section was
    // removed, move directly to the first allowed one without exposing other tabs.
    let current = String(ahCurrentSubTab || '').trim().toLowerCase();
    const activeBtn = document.querySelector('.ah-tab-btn.active');
    if (activeBtn && activeBtn.id.indexOf('ah-tab-') === 0) {
        current = activeBtn.id.replace('ah-tab-', '');
    }

    if (!allowed.includes(current) || !document.getElementById('ah-tab-' + current)) {
        const first = allowed.find(tab => document.getElementById('ah-tab-' + tab));
        if (first && typeof window.switchAdminHubTab === 'function') {
            window.switchAdminHubTab(first);
        }
        return;
    }

    // If this is the first render, make the assigned current tab visible/active.
    const currentBtn = document.getElementById('ah-tab-' + current);
    const currentSection = document.getElementById('ah-sect-' + current);
    if (currentBtn && !currentBtn.classList.contains('active')) currentBtn.classList.add('active');
    if (currentSection && !document.querySelector('.ah-section:not(.hidden)')) currentSection.classList.remove('hidden');
};

window.ensureAgentProfileModal = async function() {
    if (document.getElementById('ap-modal-overlay')) return true;
    try {
        const html = await fetch('tabs/agentprofiles.html?v=11').then(r => r.ok ? r.text() : Promise.reject(new Error('Profile template unavailable')));
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const modal = doc.getElementById('ap-modal-overlay') || doc.getElementById('ap-modal');
        if (modal) {
            modal.id = 'ap-modal-overlay';
            document.body.appendChild(modal);
            return true;
        }
    } catch (e) { console.error('[AdminHub] Could not load agent profile modal:', e); }
    return false;
};

// Helper function to check permissions based on admin email
function getAdminPermissions(adminEmail) {
    const email = String(adminEmail || '').toLowerCase();
    
    // 0000 is COMPLETELY RESTRICTED
    const restricted = (window._RESTRICTED_ADMIN_IDS || ['0000']).map(s => String(s).toLowerCase());
    if (restricted.includes(email)) {
        return {
            isSuper: false, canSeeStats: false, canSeeAdminTools: false,
            canSeeTrivia: false, canSeeSuper: false, canSeeManagement: false
        };
    }
    
    // ROSE is SUPER ADMIN — sees everything including management tabs
    if (email === 'rose') {
        return {
            isSuper: true, canSeeStats: true, canSeeAdminTools: true,
            canSeeTrivia: true, canSeeSuper: true, canSeeManagement: true
        };
    }
    
    // MOMO and other admins — see stats/perf tabs only, NOT management
    if (email === 'momo') {
        return {
            isSuper: false, canSeeStats: true, canSeeAdminTools: false,
            canSeeTrivia: true, canSeeSuper: false, canSeeManagement: false
        };
    }
    
    // NADIA — stats + admin tools (file upload)
    if (email === 'nadia') {
        return {
            isSuper: false, canSeeStats: true, canSeeAdminTools: true,
            canSeeTrivia: true, canSeeSuper: false, canSeeManagement: false
        };
    }
    
    // Any other admin
    return {
        isSuper: false, canSeeStats: true, canSeeAdminTools: false,
        canSeeTrivia: false, canSeeSuper: false, canSeeManagement: false
    };
}

// Shared loaders for permission-controlled Admin Hub sections.
// These live in the main JS file (not only in the injected HTML fragment) so
// regular admins never get an empty Profiles/Attendance workspace.
window.loadAdminHubProfiles = async function() {
    const host = document.getElementById('ah-profiles-host');
    if (!host) {
        console.error('[AdminHub] Profiles host is missing from the Admin Hub DOM');
        return false;
    }

    // Mount from the inert template shipped inside adminpanel.html. This avoids a
    // second fetch and fixes deployments where the tab button appeared but the
    // nested profile fragment never rendered.
    if (!host.dataset.loaded) {
        const tpl = document.getElementById('ah-profiles-template');
        if (!tpl || !tpl.content) {
            host.innerHTML = '<div class="py-16 text-center text-red-400 text-xs font-black uppercase tracking-widest">Profiles template is unavailable. Reload the dashboard.</div>';
            return false;
        }
        host.replaceChildren(tpl.content.cloneNode(true));
        host.dataset.loaded = '1';
    }

    // Start/refresh the shared roster only after the profile DOM exists.
    try {
        if (typeof window.initAgentProfiles === 'function') await window.initAgentProfiles();
        if (typeof window.apFilterAgents === 'function') window.apFilterAgents();
    } catch (e) {
        console.error('[AdminHub] Profiles failed to initialize:', e);
        const list = document.getElementById('ap-agent-list');
        if (list) list.innerHTML = '<div class="col-span-full py-12 text-center text-red-400 text-xs font-black uppercase tracking-widest">Profiles could not initialize. Please reload and try again.</div>';
        return false;
    }
    return true;
};

window.loadAdminHubAttendance = async function() {
    const host = document.getElementById('ah-attendance-host');
    if (!host) {
        console.error('[AdminHub] Attendance host is missing from the Admin Hub DOM');
        return false;
    }

    // Mount the complete Attendance UI from a local inert template. No nested
    // page request is required, so the section cannot open as an empty panel.
    if (!host.dataset.loaded) {
        const tpl = document.getElementById('ah-attendance-template');
        if (!tpl || !tpl.content) {
            host.innerHTML = '<div class="py-16 text-center text-red-400 text-xs font-black uppercase tracking-widest">Attendance template is unavailable. Reload the dashboard.</div>';
            return false;
        }
        host.replaceChildren(tpl.content.cloneNode(true));
        host.dataset.loaded = '1';
    }

    try {
        // Attendance depends on the active roster. initAgentProfiles now starts
        // the subscription even if the Profiles workspace has never been opened.
        if (typeof window.initAgentProfiles === 'function') await window.initAgentProfiles();

        if (!ahAttSelectedDate) ahAttSelectedDate = ahGetTodayISO();
        if (typeof window.ahPopulateMonthSelect === 'function') window.ahPopulateMonthSelect();
        if (typeof window.ahSyncAttendancePicker === 'function') window.ahSyncAttendancePicker();
        if (typeof window.renderDailyAttendance === 'function') await window.renderDailyAttendance();
    } catch (e) {
        console.error('[AdminHub] Attendance failed to initialize:', e);
        const list = document.getElementById('att-daily-list');
        if (list) list.innerHTML = '<tr><td colspan="7" class="py-10 text-center text-red-400 text-xs font-black uppercase tracking-widest">Attendance could not initialize. Please reload and try again.</td></tr>';
        return false;
    }
    return true;
};

// Internal tab switcher. This is deliberately self-contained because Admin Hub
// HTML is lazy-injected and its inline handler may not yet be registered.
window.switchAdminHubTab = async function(tabId) {
    tabId = String(tabId || '').trim().toLowerCase();

    if (typeof window.canAccessAdminHubTab === 'function' && !window.canAccessAdminHubTab(tabId)) {
        console.warn('[AdminHub] Unauthorized section blocked:', tabId);
        if (typeof window.showDashboardAccessDenied === 'function') window.showDashboardAccessDenied();
        if (typeof window.applyAdminHubPermissions === 'function') window.applyAdminHubPermissions();
        return;
    }

    const currentAdmin = JSON.parse(sessionStorage.getItem('currentAdmin') || '{}');
    const permissions = getAdminPermissions(currentAdmin.email);

    if (tabId === 'stats' && !permissions.canSeeStats) {
        console.warn('Unauthorized access to Agent Stats blocked.');
        return;
    }

    ahCurrentSubTab = tabId;

    document.querySelectorAll('.ah-tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.id === `ah-tab-${tabId}`) btn.classList.add('active');
    });

    document.querySelectorAll('.ah-section').forEach(sect => sect.classList.add('hidden'));
    const target = document.getElementById(`ah-sect-${tabId}`);
    if (!target) {
        console.error('[AdminHub] Section missing from DOM:', tabId);
        return;
    }
    target.classList.remove('hidden');

    // These two are shared management workspaces and must mount their HTML first.
    if (tabId === 'profiles') {
        await window.loadAdminHubProfiles();
        return;
    }
    if (tabId === 'attendance') {
        await window.loadAdminHubAttendance();
        return;
    }

    // Lazy load expensive modules only when clicked.
    if (tabId === 'stats' && typeof window.renderAgentStatsHistory === 'function') window.renderAgentStatsHistory();
    if (tabId === 'rebuttals') initRebuttalIntel();
    if (tabId === 'performance') initWeeklyPerformance();
    if (tabId === 'targetboard') loadTargetBoard();
    if (tabId === 'qa' && typeof window.qaInit === 'function') await window.qaInit();

    if (tabId === 'zero') {
        ahInitZeroPerfLazy();
        ahZeroPerfInitialized = true;
    }
};

// If an agent is removed while Zero Performance is open, redraw immediately
// from the authoritative active roster so stale names disappear without reload.
if (!window.__adminHubRosterSyncListener) {
    window.__adminHubRosterSyncListener = true;
    const _refreshZeroIfVisible = function() {
        const section = document.getElementById('ah-sect-zero');
        if (section && !section.classList.contains('hidden')) ahInitZeroPerfLazy();
    };
    window.addEventListener('biz-agent-purged', _refreshZeroIfVisible);
    window.addEventListener('biz-active-roster-updated', _refreshZeroIfVisible);
    window.addEventListener('biz-deleted-agents-updated', _refreshZeroIfVisible);
}

// ========== TARGET BOARD FUNCTIONS ==========

// Each target belongs to one Guyana calendar day and must be set again tomorrow.
function getTodayISOGuyana() {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Guyana', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
}

let tbCurrentTeam = 'all';
let tbLoadGeneration = 0;
let tbLiveListenerAttached = false;
let tbLiveRefreshTimer = null;
const tbGoalListeners = new Map();
let tbRolloverTimer = null;

function tbSafeKey(value) {
    return String(value || '').trim().replace(/[.#$\[\]\/]/g, '_').replace(/\s+/g, '_');
}
function tbValidGoal(raw) {
    if (!raw || typeof raw !== 'object' || raw.active === false) return null;
    const low = Number(raw.low), high = Number(raw.high);
    return Number.isInteger(low) && Number.isInteger(high) && low >= 1 && high >= low
        ? { ...raw, low, high } : null;
}
function tbNormalizeName(value) {
    return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, ' ').replace(/\s+/g, ' ').trim();
}
// Format uniform-case name parts for display without changing saved roster data
// or altering names that already contain intentional mixed capitalization.
function tbDisplayName(value) {
    return String(value || '').trim().replace(/\p{L}[\p{L}\p{M}]*/gu, part => {
        if (part !== part.toUpperCase() && part !== part.toLowerCase()) return part;
        const letters = Array.from(part.toLowerCase());
        return letters.length ? letters[0].toUpperCase() + letters.slice(1).join('') : part;
    });
}
function tbDateISO(value) {
    if (value == null || value === '') return '';
    const raw = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return '';
    // Named date labels are calendar dates, not instants to shift into Guyana.
    if (/^(?:[A-Za-z]+,?\s+)?[A-Za-z]+\s+\d{1,2},?\s+\d{4}$/.test(raw)) {
        return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
    }
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guyana', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(parsed);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
}
function tbLiveIsToday(state, today) {
    if (!state) return false;
    for (const value of [state.dateISO, state.reportDate, state.date, state.dateLabel]) {
        if (value != null && String(value).trim()) return tbDateISO(value) === today;
    }
    return tbDateISO(state.pushedAt) === today;
}
function tbAgentActual(agent, stats) {
    const ids = [agent.ytelId, agent.userId, agent.id, agent.agentId].filter(v => v != null && String(v).trim()).map(v => String(v).trim().toLowerCase());
    const names = [agent.fullName, agent.name, agent.ytelName].map(tbNormalizeName).filter(Boolean);
    const stat = stats.find(row => {
        const rowIds = [row.ytelId, row.userId, row.id, row.agentId].filter(v => v != null && String(v).trim()).map(v => String(v).trim().toLowerCase());
        return ids.some(id => rowIds.includes(id));
    }) || stats.find(row => [row.name, row.fullName, row.agentName, row.ytelName].map(tbNormalizeName).some(name => name && names.includes(name)));
    const actual = Number(stat?.dailyLeads ?? stat?.transfers ?? stat?.count ?? 0);
    return Number.isFinite(actual) && actual >= 0 ? actual : 0;
}
async function tbReadAgentGoal(agent, today) {
    // Agent login and profile editing can use different identifiers. Try the
    // same priority as the agent widget, then the remaining roster identifiers.
    const keys = [...new Set([agent.ytelId, agent.userId, agent.id, agent.fullName, agent.name].map(tbSafeKey).filter(Boolean))];
    const snapshots = await Promise.all(keys.map(key =>
        window.rtdbGet(window.rtdbRef(`agent_goals/${key}/${today}`))
    ));
    return snapshots.map(snapshot => tbValidGoal(snapshot.val())).find(Boolean) || null;
}

function tbQueueRefresh() {
    const section = document.getElementById('ah-sect-targetboard');
    if (!section || section.classList.contains('hidden')) return;
    clearTimeout(tbLiveRefreshTimer);
    tbLiveRefreshTimer = setTimeout(() => window.loadTargetBoard(), 150);
}
function tbWatchGoals(agents, today) {
    if (typeof window.rtdbOnValue !== 'function') return;
    const paths = new Set(agents.flatMap(agent => [agent.ytelId, agent.userId, agent.id, agent.fullName, agent.name]
        .map(tbSafeKey).filter(Boolean).map(key => `agent_goals/${key}/${today}`)));
    for (const [path, unsubscribe] of tbGoalListeners) {
        if (!paths.has(path)) {
            if (typeof unsubscribe === 'function') unsubscribe();
            tbGoalListeners.delete(path);
        }
    }
    for (const path of paths) {
        if (tbGoalListeners.has(path)) continue;
        const unsubscribe = window.rtdbOnValue(window.rtdbRef(path), () => {
            tbQueueRefresh();
        }, error => console.warn('[Target Board] Live target update unavailable:', error));
        tbGoalListeners.set(path, unsubscribe);
    }
    if (!tbRolloverTimer) {
        let observedDay = today;
        tbRolloverTimer = setInterval(() => {
            const day = getTodayISOGuyana();
            if (day !== observedDay) { observedDay = day; tbQueueRefresh(); }
        }, 30000);
    }
}

window.loadTargetBoard = async function() {
    const tbody = document.getElementById('tb-table-body');
    if (!tbody) return;
    const generation = ++tbLoadGeneration;
    tbody.innerHTML = '<tr><td colspan="9" class="p-8 text-center text-slate-500"><i class="fas fa-spinner fa-spin mr-2"></i> Loading...</td></tr>';
    const today = getTodayISOGuyana();
    const dateEl = document.getElementById('tb-date');
    if (dateEl) dateEl.textContent = new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'America/Guyana' });

    try {
        if (typeof window.rtdbGet !== 'function' || typeof window.rtdbRef !== 'function') throw new Error('Database is still connecting. Please refresh.');
        const agents = typeof ahGetActiveRoster === 'function'
            ? await ahGetActiveRoster()
            : (window.allAgentProfiles || []).filter(a => a && !['inactive', 'quit', 'fired', 'deleted', 'archived'].includes(String(a.status || '').toLowerCase()));
        const filteredAgents = tbCurrentTeam === 'all' ? agents : agents.filter(a => a.team === tbCurrentTeam);
        const [liveSnapshot, goals] = await Promise.all([
            window.rtdbGet(window.rtdbRef('live_dashboard_state')),
            Promise.all(filteredAgents.map(agent => tbReadAgentGoal(agent, today)))
        ]);
        if (generation !== tbLoadGeneration) return;
        const liveState = liveSnapshot.val();
        const todayStats = tbLiveIsToday(liveState, today) && Array.isArray(liveState.agents) ? liveState.agents : [];
        const boardData = new Map(filteredAgents.map((agent, i) => [agent, { goal: goals[i], actual: tbAgentActual(agent, todayStats) }]));
        let goalsSet = 0, hitLow = 0, hitHigh = 0;
        filteredAgents.forEach(agent => {
            const { goal, actual } = boardData.get(agent);
            if (!goal) return;
            goalsSet++;
            if (actual >= goal.high) hitHigh++;
            else if (actual >= goal.low) hitLow++;
        });
        document.getElementById('tb-goal-set').textContent = goalsSet;
        document.getElementById('tb-hit-low').textContent = hitLow;
        document.getElementById('tb-hit-high').textContent = hitHigh;
        document.getElementById('tb-no-goal').textContent = filteredAgents.length - goalsSet;
        if (!filteredAgents.length) {
            tbody.innerHTML = '<tr><td colspan="9" class="p-8 text-center text-slate-500">No agents found</td></tr>';
            return;
        }
        // Render table rows
        let rows = '';
        filteredAgents.forEach((agent, idx) => {
            const { goal, actual } = boardData.get(agent);
            
            const teamClass = agent.team === 'BB' ? 'bg-blue-500/20 text-blue-400' : 
                             (agent.team === 'RM' ? 'bg-cyan-500/20 text-cyan-400' : 'bg-purple-500/20 text-purple-400');
            
            if (!goal) {
                rows += `
                    <tr class="border-b border-white/5">
                        <td class="p-3 text-slate-500">${idx + 1}</td>
                        <td class="p-3 font-bold text-white">${escapeHtml(tbDisplayName(agent.fullName || agent.name))}</td>
                        <td class="p-3"><span class="px-2 py-1 rounded text-[9px] font-black ${teamClass}">${agent.team === 'RM' ? 'GTM' : agent.team || 'PR'}</span></td>
                        <td class="p-3 text-center text-slate-500">—</td>
                        <td class="p-3 text-center text-slate-500">—</td>
                        <td class="p-3 text-center text-cyan-400 font-bold">${actual}</td>
                        <td class="p-3 text-center">—</td>
                        <td class="p-3 text-center">—</td>
                        <td class="p-3 text-center"><span class="px-2 py-1 rounded text-[9px] font-black bg-slate-500/20 text-slate-400">No Goal</span></td>
                    </tr>
                `;
                return;
            }
            
            const lowPct = Math.min(100, (actual / goal.low) * 100);
            const highPct = Math.min(100, (actual / goal.high) * 100);
            let statusClass = '', statusText = '';
            
            if (actual >= goal.high) {
                statusClass = 'bg-cyan-500/20 text-cyan-400';
                statusText = '🔥 High Hit!';
            } else if (actual >= goal.low) {
                statusClass = 'bg-green-500/20 text-green-400';
                statusText = '✅ Low Hit';
            } else {
                statusClass = 'bg-yellow-500/20 text-yellow-400';
                statusText = `${goal.low - actual} to low`;
            }
            
            rows += `
                <tr class="border-b border-white/5 hover:bg-white/5 transition">
                    <td class="p-3 text-slate-500">${idx + 1}</td>
                    <td class="p-3 font-bold text-white">${escapeHtml(tbDisplayName(agent.fullName || agent.name))}</td>
                    <td class="p-3"><span class="px-2 py-1 rounded text-[9px] font-black ${teamClass}">${agent.team === 'RM' ? 'GTM' : agent.team || 'PR'}</span></td>
                    <td class="p-3 text-center font-bold text-green-400">${goal.low}</td>
                    <td class="p-3 text-center font-bold text-cyan-400">${goal.high}</td>
                    <td class="p-3 text-center text-cyan-400 font-bold text-lg">${actual}</td>
                    <td class="p-3 text-center">
                        <div class="w-24 bg-black/40 rounded-full h-2 overflow-hidden inline-block">
                            <div class="h-full rounded-full bg-green-500" style="width: ${lowPct}%"></div>
                        </div>
                        <span class="text-[9px] text-slate-500 ml-1">${Math.round(lowPct)}%</span>
                    </td>
                    <td class="p-3 text-center">
                        <div class="w-24 bg-black/40 rounded-full h-2 overflow-hidden inline-block">
                            <div class="h-full rounded-full bg-cyan-500" style="width: ${highPct}%"></div>
                        </div>
                        <span class="text-[9px] text-slate-500 ml-1">${Math.round(highPct)}%</span>
                    </td>
                    <td class="p-3 text-center"><span class="px-2 py-1 rounded text-[9px] font-black ${statusClass}">${statusText}</span></td>
                </tr>
            `;
        });
        
        tbody.innerHTML = rows;
        tbWatchGoals(filteredAgents, today);
    } catch (error) {
        if (generation !== tbLoadGeneration) return;
        console.error('Target board error:', error);
        tbody.innerHTML = '<tr><td colspan="9" class="p-8 text-center text-red-400">Failed to load targets. Please refresh and check the database connection.</td></tr>';
    }

    if (!tbLiveListenerAttached && typeof window.listenForLiveDashboardState === 'function') {
        tbLiveListenerAttached = true;
        let first = true;
        window.listenForLiveDashboardState(() => {
            if (first) { first = false; return; }
            tbQueueRefresh();
        });
    }
};

// Filter target board by team
window.tbFilterTeam = function(team) {
    tbCurrentTeam = team;
    
    // Update active state on buttons
    const buttons = ['all', 'BB', 'PR', 'RM'];
    buttons.forEach(t => {
        const btn = document.getElementById(`tb-filter-${t.toLowerCase()}`);
        if (btn) {
            if (t === team) {
                btn.classList.add('active', 'bg-cyan-500/20');
                btn.classList.remove('bg-white/5');
                btn.style.color = '#22d3ee';
                btn.style.borderColor = '#06b6d4';
            } else {
                btn.classList.remove('active', 'bg-cyan-500/20');
                btn.classList.add('bg-white/5');
                btn.style.color = '#64748b';
                btn.style.borderColor = 'rgba(255,255,255,0.1)';
            }
        }
    });
    
    loadTargetBoard();
};

// Helper function to escape HTML
function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

// Daily Zero screenshot helper. Captures the entire card, including rows below the viewport.
function ahGetGuyanaDisplayDate() {
    try {
        return new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/Guyana',
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        }).format(new Date());
    } catch (e) {
        return new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    }
}

function ahGetGuyanaFileDate() {
    try {
        const parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Guyana', year: 'numeric', month: '2-digit', day: '2-digit'
        }).formatToParts(new Date());
        const out = {};
        parts.forEach(p => { if (p.type !== 'literal') out[p.type] = p.value; });
        return `${out.year}-${out.month}-${out.day}`;
    } catch (e) {
        return new Date().toISOString().slice(0, 10);
    }
}

function ahLoadHtml2Canvas() {
    if (window.html2canvas) return Promise.resolve(window.html2canvas);
    if (window.__ahHtml2CanvasPromise) return window.__ahHtml2CanvasPromise;

    window.__ahHtml2CanvasPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
        script.async = true;
        script.onload = () => window.html2canvas ? resolve(window.html2canvas) : reject(new Error('Screenshot library did not load.'));
        script.onerror = () => reject(new Error('Could not load the screenshot library. Check the internet connection and try again.'));
        document.head.appendChild(script);
    });
    return window.__ahHtml2CanvasPromise;
}

window.captureZeroPerformanceDaily = async function() {
    const card = document.getElementById('ah-zero-daily-card');
    const list = document.getElementById('ah-zero-daily-list');
    const button = document.getElementById('ah-zero-screenshot-btn');
    if (!card || !list) return;

    if (/Loading/i.test(list.textContent || '')) {
        alert('Daily Zero Performance is still loading. Try the screenshot again when the list is ready.');
        return;
    }

    const originalButtonHtml = button ? button.innerHTML : '';
    if (button) {
        button.disabled = true;
        button.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Creating Screenshot...';
    }

    try {
        const html2canvas = await ahLoadHtml2Canvas();

        // Capture the full rendered card rather than only the visible browser viewport.
        const canvas = await html2canvas(card, {
            backgroundColor: '#0f172a',
            scale: Math.min(2, Math.max(1, window.devicePixelRatio || 1)),
            useCORS: true,
            logging: false,
            width: card.scrollWidth,
            height: card.scrollHeight,
            windowWidth: Math.max(document.documentElement.clientWidth, card.scrollWidth),
            windowHeight: Math.max(document.documentElement.clientHeight, card.scrollHeight),
            scrollX: 0,
            scrollY: -window.scrollY
        });

        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', 1));
        if (!blob) throw new Error('Could not create screenshot image.');

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `zero-performance-daily-${ahGetGuyanaFileDate()}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);

        if (button) {
            button.innerHTML = '<i class="fas fa-check mr-2"></i>Screenshot Saved';
            setTimeout(() => {
                if (button) button.innerHTML = originalButtonHtml;
            }, 1800);
        }
    } catch (error) {
        console.error('[Zero Performance] Screenshot failed:', error);
        alert(`Screenshot failed: ${error.message}`);
        if (button) button.innerHTML = originalButtonHtml;
    } finally {
        if (button) button.disabled = false;
    }
};

// Lazy-loaded version of Zero Performance (only runs when clicked)
function ahInitZeroPerfLazy() {
    console.log('[AdminHub] Loading Zero Performance tab...');
    const dailyList = document.getElementById('ah-zero-daily-list');
    const weeklyList = document.getElementById('ah-zero-weekly-list');
    if (!dailyList || !weeklyList) return;

    const dailyDate = document.getElementById('ah-zero-daily-date');
    const dailyCount = document.getElementById('ah-zero-daily-count');
    if (dailyDate) dailyDate.textContent = ahGetGuyanaDisplayDate();
    if (dailyCount) dailyCount.textContent = 'Loading...';

    dailyList.innerHTML = '<div class="py-10 text-center text-cyan-400 font-bold uppercase text-[9px] tracking-widest"><i class="fas fa-spinner fa-spin mr-2"></i> Loading daily data...</div>';
    weeklyList.innerHTML = '<div class="py-10 text-center text-cyan-400 font-bold uppercase text-[9px] tracking-widest"><i class="fas fa-spinner fa-spin mr-2"></i> Loading weekly data...</div>';

    setTimeout(() => {
        let roster = Array.isArray(window.allAgentProfiles) ? window.allAgentProfiles.slice() : [];
        if (typeof window.filterDeletedAgents === 'function') roster = window.filterDeletedAgents(roster);
        if (typeof window.filterToActiveAgents === 'function') roster = window.filterToActiveAgents(roster);
        roster = roster.filter(p => {
            const status = String((p && p.status) || '').trim().toLowerCase();
            return p && !['inactive','quit','fired','deleted','archived'].includes(status);
        });
        const liveAgents = (window.agents || []).filter(a => !window.isActiveAgentRecord || window.isActiveAgentRecord(a));
        const reportsList = window.allAgentReports || [];

        function getCount(p, countMap) {
            const id1 = String(p.ytelId || '').trim();
            const id2 = String(p.userId || '').trim();
            const name = (p.name || p.fullName || '').trim().toUpperCase();
            
            if (id1 && countMap[id1] !== undefined) return countMap[id1];
            if (id2 && countMap[id2] !== undefined) return countMap[id2];
            if (name && countMap[name]) return countMap[name];
            return 0;
        }

        function todayStr() {
            const n = new Date();
            return `${String(n.getMonth()+1).padStart(2,'0')}/${String(n.getDate()).padStart(2,'0')}/${n.getFullYear()}`;
        }

        function parseReportDate(str) {
            if (!str) return null;
            const p = str.split('/');
            if (p.length !== 3) return null;
            return new Date(`${p[2]}-${p[0]}-${p[1]}T12:00:00`);
        }

        function weekStart() {
            const n = new Date();
            const diff = (n.getDay() === 0 ? -6 : 1) - n.getDay();
            const mon = new Date(n);
            mon.setDate(n.getDate() + diff);
            mon.setHours(0, 0, 0, 0);
            return mon;
        }

        function countXfers(rows) {
            const map = {};
            (rows || []).forEach(row => {
                const uid = String(row.agentId || '').trim();
                if (!uid) return;
                // Skip PH training accounts
                const rawName = row.rawName || row.agentName || '';
                if (/^PH(?![A-Za-z])/i.test(rawName)) return;
                if (!map[uid]) map[uid] = 0;
                if (String(row.status || row.currentStatus || row['Current Status'] || '').toUpperCase() === 'XFER') map[uid]++;
            });
            return map;
        }

        function renderRow(p, xfers, hasUpload, isWeekly) {
            const team = p.team || 'PR';
            const teamLabel = team === 'RM' ? 'GTM' : team;
            const hasXfer = xfers > 0;
            const dotColor = hasXfer ? 'bg-green-500 shadow-[0_0_5px_rgba(34,197,94,0.5)]' : 'bg-slate-700';
            const xferColor = hasXfer ? 'text-cyan-400' : (isWeekly ? 'text-orange-400' : 'text-red-400');
            let xferLabel;
            if (!hasUpload) xferLabel = '—';
            else if (hasXfer) xferLabel = `${xfers} XFER${xfers !== 1 ? 'S' : ''}`;
            else xferLabel = isWeekly ? '0 WEEKLY XFERS' : '0 XFERS';

            return `
                <div class="bg-white/5 border border-white/5 rounded-2xl p-4 flex justify-between items-center group hover:bg-white/10 transition">
                    <div class="flex items-center gap-3">
                        <div class="w-2 h-2 rounded-full ${dotColor}"></div>
                        <div>
                            <div class="text-[12px] font-black text-white uppercase tracking-tight">${(p.name || p.fullName || 'Unknown').toUpperCase()}</div>
                            <div class="text-[8px] text-slate-500 font-bold uppercase tracking-widest">${p.ytelId || p.userId || '----'} | ${teamLabel}</div>
                        </div>
                    </div>
                    <div class="text-right">
                        <div class="text-[10px] font-black ${xferColor} uppercase italic">${xferLabel}</div>
                    </div>
                </div>`;
        }

        function getDailyCount(p) {
            const pId = String(p.userId || '').trim();
            const pName = String(p.fullName || '').trim().toUpperCase();
            const live = liveAgents.find(a => String(a.ytelId).trim() === pId || (a.name && a.name.toUpperCase() === pName));
            if (live) return Number(live.dailyLeads) || 0;

            const todayReport = reportsList.find(r => r.reportDate === todayStr());
            if (todayReport) {
                const row = todayReport.data.find(d => String(d.agentId).trim() === pId || (d.agentName && d.agentName.toUpperCase() === pName));
                return row ? (Number(row.dailyLeads) || 0) : 0;
            }
            return 0;
        }

        if (roster.length === 0) {
            if (dailyCount) dailyCount.textContent = '0 Agents';
            dailyList.innerHTML = '<div class="py-10 text-center text-slate-600 font-bold uppercase text-[9px] tracking-widest">No agents in roster yet</div>';
        } else {
            const zeros = roster.filter(p => getDailyCount(p) === 0);
            zeros.sort((a, b) => {
                const ta = String(a.team || '');
                const tb = String(b.team || '');
                if (ta !== tb) return ta.localeCompare(tb);
                return String(a.name || a.fullName || '').localeCompare(String(b.name || b.fullName || ''));
            });
            if (dailyCount) dailyCount.textContent = `${zeros.length} Agent${zeros.length === 1 ? '' : 's'}`;
            if (zeros.length === 0) {
                dailyList.innerHTML = '<div class="py-10 text-center text-green-500 font-bold uppercase text-[9px] tracking-widest">✅ All agents have transfers today!</div>';
            } else {
                dailyList.innerHTML = zeros.map(p => renderRow(p, 0, true, false)).join('');
            }
        }

        const mon = weekStart();
        const weekReports = reportsList.filter(r => {
            const d = parseReportDate(r.reportDate);
            return d && d >= mon;
        });

        if (weekReports.length === 0) {
            weeklyList.innerHTML = '<div class="py-10 text-center text-slate-600 font-bold uppercase text-[9px] tracking-widest">Awaiting this week\'s report upload...</div>';
        } else {
            const weeklyCounts = {};
            weekReports.forEach(r => {
                const day = countXfers(r.data);
                Object.entries(day).forEach(([uid, n]) => {
                    weeklyCounts[uid] = (weeklyCounts[uid] || 0) + n;
                });
            });

            const zeros = roster.filter(p => getCount(p, weeklyCounts) === 0);
            if (zeros.length === 0) {
                weeklyList.innerHTML = '<div class="py-10 text-center text-green-500 font-bold uppercase text-[9px] tracking-widest">✅ All agents have transfers this week!</div>';
            } else {
                weeklyList.innerHTML = zeros.map(p => renderRow(p, 0, true, true)).join('');
            }
        }
    }, 50);
}

// ========== UPDATED WEEKLY PERFORMANCE WITH DROPDOWN AND ALL AGENTS TABLE ==========
function initWeeklyPerformance() {
    // Build available weeks from reports
    buildAvailableWeeks();
    
    // Populate dropdown
    populateWeekDropdown();
    
    // Load current week data by default
    loadWeeklyDataForWeek('current');
}

function getReportActualDate(report) {
    // Priority: reportDate (actual CSV date) > filename date > uploadedAt (upload timestamp - least reliable)
    if (report.reportDate) {
        const d = new Date(report.reportDate);
        if (!isNaN(d.getTime())) return d;
    }
    // Try to parse date from filename e.g. xfer_report04_20_2026.csv
    if (report.filename) {
        const m = report.filename.match(/(\d{2})_(\d{2})_(\d{4})/);
        if (m) {
            const d = new Date(`${m[3]}-${m[1]}-${m[2]}`);
            if (!isNaN(d.getTime())) return d;
        }
    }
    // Fallback to uploadedAt
    return new Date(report.uploadedAt);
}

function buildAvailableWeeks() {
    const reports = window.allAgentReports || [];
    if (!reports.length) {
        ahAvailableWeeks = [];
        return;
    }
    
    // Get unique weeks from reports — use ACTUAL report date, not upload timestamp
    const weekMap = new Map();
    
    reports.forEach(report => {
        const reportDate = getReportActualDate(report);
        if (isNaN(reportDate.getTime())) return;
        // Get the Monday of that week
        const day = reportDate.getDay();
        const diff = (day === 0 ? -6 : 1) - day;
        const monday = new Date(reportDate);
        monday.setDate(reportDate.getDate() + diff);
        monday.setHours(0, 0, 0, 0);
        
        const sunday = new Date(monday);
        sunday.setDate(monday.getDate() + 6);
        sunday.setHours(23, 59, 59, 999);
        
        const weekKey = monday.toISOString().split('T')[0];
        const weekLabel = `${monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${sunday.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
        
        if (!weekMap.has(weekKey)) {
            weekMap.set(weekKey, { key: weekKey, label: weekLabel, monday: monday, sunday: sunday });
        }
    });
    
    // Convert to array and sort by date descending (newest first)
    ahAvailableWeeks = Array.from(weekMap.values())
        .sort((a, b) => b.monday - a.monday);
}

function populateWeekDropdown() {
    const dropdown = document.getElementById('ah-week-select');
    if (!dropdown) return;
    
    // Get current week label
    const now = new Date();
    const currentDay = now.getDay();
    const daysToMonday = currentDay === 0 ? 6 : currentDay - 1;
    const currentMonday = new Date(now);
    currentMonday.setDate(now.getDate() - daysToMonday);
    currentMonday.setHours(0, 0, 0, 0);
    const currentSunday = new Date(currentMonday);
    currentSunday.setDate(currentMonday.getDate() + 6);
    const currentWeekLabel = `${currentMonday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${currentSunday.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    
    let options = `<option value="current" selected>📅 Current Week (${currentWeekLabel})</option>`;
    
    ahAvailableWeeks.forEach(week => {
        options += `<option value="${week.key}">📊 ${week.label}</option>`;
    });
    
    dropdown.innerHTML = options;
    
    // Add event listener if not already added
    if (!dropdown._hasListener) {
        dropdown.addEventListener('change', (e) => {
            ahSelectedWeek = e.target.value;
            loadWeeklyDataForWeek(ahSelectedWeek);
        });
        dropdown._hasListener = true;
    }
}

// Weekly performance must use the same duplicate-lead rule as Agent Stats:
// for the same agent + phone number, only the agent's last call to that number
// can qualify as a lead.
function ahNormalizeLeadNumber(raw) {
    if (!raw) return '';
    const digits = String(raw).replace(/\D/g, '');
    return digits ? digits.slice(-10) : '';
}

function ahGetCountableLeadSet(rows) {
    const source = Array.isArray(rows) ? rows : [];
    const countable = new Set();
    const lastByAgentAndNumber = new Map();

    source.forEach((row, idx) => {
        const num = ahNormalizeLeadNumber(row && row.leadNumber);
        if (!num) return;
        const agentKey = String((row && (row.agentName || row.rawName || row.name)) || '').trim().toUpperCase();
        const key = `${agentKey}::${num}`;
        const existing = lastByAgentAndNumber.get(key);
        if (!existing) {
            lastByAgentAndNumber.set(key, { row, idx });
            return;
        }
        const hasTimes = typeof row.callTime === 'number' && typeof existing.row.callTime === 'number';
        if (hasTimes) {
            if (row.callTime > existing.row.callTime) lastByAgentAndNumber.set(key, { row, idx });
        } else {
            lastByAgentAndNumber.set(key, { row, idx });
        }
    });

    source.forEach(row => {
        const num = ahNormalizeLeadNumber(row && row.leadNumber);
        if (!num) {
            countable.add(row);
            return;
        }
        const agentKey = String((row && (row.agentName || row.rawName || row.name)) || '').trim().toUpperCase();
        const key = `${agentKey}::${num}`;
        const winner = lastByAgentAndNumber.get(key);
        if (winner && winner.row === row) countable.add(row);
    });

    return countable;
}

async function loadWeeklyDataForWeek(weekKey) {
    const reports = window.allAgentReports || [];
    const roster = window.allAgentProfiles || [];
    
    let weekStart, weekEnd;
    let weekLabel = '';
    
    if (weekKey === 'current') {
        // Current week
        const now = new Date();
        const currentDay = now.getDay();
        const daysToMonday = currentDay === 0 ? 6 : currentDay - 1;
        weekStart = new Date(now);
        weekStart.setDate(now.getDate() - daysToMonday);
        weekStart.setHours(0, 0, 0, 0);
        weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        weekEnd.setHours(23, 59, 59, 999);
        weekLabel = `${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${weekEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    } else {
        // Selected historical week
        const weekInfo = ahAvailableWeeks.find(w => w.key === weekKey);
        if (weekInfo) {
            weekStart = weekInfo.monday;
            weekEnd = weekInfo.sunday;
            weekLabel = weekInfo.label;
        } else {
            console.warn('Week not found:', weekKey);
            return;
        }
    }
    
    // Update range display
    const rangeEl = document.getElementById('ah-weekly-range');
    if (rangeEl) {
        rangeEl.innerText = weekLabel;
    }
    
    // Filter reports for this week using ACTUAL report date (not upload timestamp)
    const weekReportsRaw = reports.filter(r => {
        const actualDate = getReportActualDate(r);
        return actualDate >= weekStart && actualDate <= weekEnd;
    });

    // Deduplicate: keep only the latest-uploaded report per actual calendar date
    // so re-uploads of the same day don't double-count, but every distinct day in
    // the week still contributes its own data.
    const dayMap = new Map();
    weekReportsRaw.forEach(report => {
        const actualDate = getReportActualDate(report);
        const dateKey = `${actualDate.getFullYear()}-${String(actualDate.getMonth()+1).padStart(2,'0')}-${String(actualDate.getDate()).padStart(2,'0')}`;
        const existing = dayMap.get(dateKey);
        if (!existing || new Date(report.uploadedAt) > new Date(existing.uploadedAt)) {
            dayMap.set(dateKey, report);
        }
    });
    const weekReports = Array.from(dayMap.values());

    // ----- Build a roster lookup so we can resolve every row to a single agent
    // by ID first, falling back to a normalized-name match. This prevents the
    // same person from appearing twice (once from a CSV row, once from the
    // roster) when their CSV name differs slightly from their roster name.
    const normalizeName = (n) => String(n || '')
        .replace(/^(GYP|GYB|GTM|RM)\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toUpperCase();

    const rosterById = new Map();
    const rosterByName = new Map();
    roster.forEach(agent => {
        const id = String(agent.userId || agent.ytelId || '').trim();
        const displayName = agent.fullName || agent.name || '';
        // The CURRENT master roster is authoritative for team assignment.
        // Historical report rows may contain a stale BB/PR value after an agent
        // is moved to another office/team.
        const team = normalizeTeam(agent.team, displayName);
        const entry = { id, displayName, team };
        if (id) rosterById.set(id, entry);
        const nameKey = normalizeName(displayName);
        if (nameKey) {
            if (!rosterByName.has(nameKey)) rosterByName.set(nameKey, []);
            rosterByName.get(nameKey).push(entry);
        }
    });

    // Resolve a row (or roster record) to a stable canonical key + display info.
    // Preference order:
    //   1. Match by agentId on the roster (most reliable)
    //   2. Match by normalized name on the roster
    //   3. Use the row's own agentId
    //   4. Use the row's normalized name
    function resolveAgent({ id, name, team, rawName }) {
        const cleanId = String(id || '').trim();
        const nameKey = normalizeName(name || rawName || '');
        const reportTeam = normalizeTeam(team, rawName || name);
        let rosterEntry = null;

        // ID is authoritative and must accept BOTH raw CSV `agentId` and saved
        // historical `ytelId` (the caller supplies either one here).
        if (cleanId && rosterById.has(cleanId)) {
            rosterEntry = rosterById.get(cleanId);
        } else if (nameKey && rosterByName.has(nameKey)) {
            const matches = rosterByName.get(nameKey);
            if (matches.length === 1) {
                rosterEntry = matches[0];
            } else if (matches.length > 1) {
                // Avoid assigning a same-name PR agent to BB (or vice versa).
                // Use the report/prefix team only to disambiguate duplicate names;
                // the matched roster record still supplies the final team.
                rosterEntry = matches.find(entry => entry.team === reportTeam) || null;
            }
        }

        const finalId = (rosterEntry && rosterEntry.id) || cleanId;
        const finalName = (rosterEntry && rosterEntry.displayName) || name || rawName || '';
        const finalTeam = rosterEntry && rosterEntry.team ? normalizeTeam(rosterEntry.team, rosterEntry.displayName) : reportTeam;
        const key = finalId ? `id:${finalId}` : `name:${nameKey}`;
        return { key, id: finalId, name: finalName, team: finalTeam };
    }

    // ----- Walk every row of every day-deduped report and accumulate transfers
    const teamTotals = { PR: 0, BB: 0, RM: 0 };
    const agentWeeklyMap = new Map(); // canonical key -> { id, name, team, transfers }

    weekReports.forEach(report => {
        const reportRows = report.data || [];
        const countable = ahGetCountableLeadSet(reportRows);

        reportRows.forEach(row => {
            const agentName = row.agentName || row.name || row['Agent Name'] || '';
            const rawName = row.rawName || agentName;
            if (!agentName && !row.agentId && !row.ytelId) return;

            // Skip PH training accounts that slipped into old Firebase records
            if (/^PH(?![A-Za-z])/i.test(rawName)) return;

            // Use the SAME rule as Agent Stats / Daily:
            // raw calls count only when duration >= 120 AND this is the last call
            // by this agent to this Lead Number. Aggregated rows use dailyLeads.
            const hasDuration = row.duration !== undefined && row.duration !== null && row.duration !== '';
            let leadCount = hasDuration
                ? (countable.has(row) && Number(row.duration) >= 120 ? 1 : 0)
                : (Number(row.dailyLeads) || 0);
            if (leadCount <= 0) return;

            const resolved = resolveAgent({
                // Raw CSV rows use agentId; saved historical reports commonly use
                // ytelId. Weekly must recognize both or team resolution can fall
                // back to stale report metadata.
                id: row.agentId || row.ytelId,
                name: agentName,
                team: row.team,
                rawName
            });

            teamTotals[resolved.team] = (teamTotals[resolved.team] || 0) + leadCount;

            if (!agentWeeklyMap.has(resolved.key)) {
                agentWeeklyMap.set(resolved.key, {
                    id: resolved.id,
                    name: resolved.name,
                    team: resolved.team,
                    transfers: 0
                });
            }
            agentWeeklyMap.get(resolved.key).transfers += leadCount;
        });
    });

    // ----- Add roster agents with zero transfers so the table shows everyone
    roster.forEach(agent => {
        const resolved = resolveAgent({
            id: agent.userId || agent.ytelId,
            name: agent.fullName || agent.name,
            team: agent.team
        });
        if (!resolved.name) return;
        if (!agentWeeklyMap.has(resolved.key)) {
            agentWeeklyMap.set(resolved.key, {
                id: resolved.id,
                name: resolved.name,
                team: resolved.team,
                transfers: 0
            });
        }
    });

    // Convert to array, sort by transfers desc then name asc for stable ties
    ahAllAgentsWeeklyData = Array.from(agentWeeklyMap.values())
        .sort((a, b) => (b.transfers - a.transfers) || a.name.localeCompare(b.name));
    
    // Render team rankings
    renderWeeklyTeamRankings(teamTotals);
    
    // Render top 5 agents
    renderWeeklyTopAgents(ahAllAgentsWeeklyData.slice(0, 5));
    
    // Render all agents table
    renderAllAgentsWeeklyTable(ahAllAgentsWeeklyData);
}

function renderWeeklyTeamRankings(teamTotals) {
    const list = document.getElementById('ah-weekly-team-list');
    if (!list) return;
    
    const teams = [
        { name: 'Providence', code: 'PR', xfers: teamTotals.PR || 0, color: 'purple-500' },
        { name: 'Berbice', code: 'BB', xfers: teamTotals.BB || 0, color: 'blue-500' },
        { name: 'Remote', code: 'GTM', xfers: teamTotals.RM || 0, color: 'cyan-400' }
    ].sort((a, b) => b.xfers - a.xfers);
    
    const max = teams[0].xfers || 1;
    
    list.innerHTML = teams.map((t, i) => `
        <div class="relative mb-4">
            <div class="flex justify-between items-center mb-2">
                <div class="flex items-center gap-3">
                    <span class="text-xl font-black text-slate-700">${i+1}</span>
                    <div>
                        <div class="text-[12px] font-black text-white uppercase tracking-tight">${t.name}</div>
                        <div class="text-[8px] text-${t.color} font-bold uppercase tracking-widest">${t.code} TEAM</div>
                    </div>
                </div>
                <div class="text-right">
                    <div class="text-lg font-black text-white italic">${t.xfers} <span class="text-[9px] text-slate-500 not-italic">Xfers</span></div>
                </div>
            </div>
            <div class="h-3 bg-white/5 rounded-full overflow-hidden p-0.5 border border-white/5">
                <div class="h-full bg-${t.color} rounded-full transition-all duration-1000" style="width: ${(t.xfers/max)*100}%"></div>
            </div>
        </div>
    `).join('');
}

function renderWeeklyTopAgents(topAgents) {
    const list = document.getElementById('ah-weekly-agent-list');
    if (!list) return;
    
    if (topAgents.length === 0) {
        list.innerHTML = '<div class="py-10 text-center text-slate-600 font-bold uppercase text-[9px] tracking-widest">No agent data available</div>';
        return;
    }
    
    list.innerHTML = topAgents.map((a, i) => {
        const color = ahTeamColors[a.team] || 'slate-500';
        return `
            <div class="flex items-center gap-4 bg-white/5 border border-white/5 p-3 rounded-2xl hover:bg-white/10 transition group">
                <div class="w-8 h-8 rounded-xl bg-black/40 flex items-center justify-center font-black text-[10px] text-slate-500 group-hover:text-white transition">${i+1}</div>
                <div class="flex-1 overflow-hidden">
                    <div class="text-[11px] font-black text-white uppercase truncate">${a.name}</div>
            <div class="text-[7px] text-${color} font-bold uppercase tracking-widest">${a.team === 'RM' ? 'GTM' : a.team}</div>
                </div>
                <div class="text-right">
                    <div class="text-[12px] font-black text-white italic">${a.transfers}</div>
                    <div class="text-[7px] text-slate-600 font-bold uppercase tracking-tighter">XFERS</div>
                </div>
            </div>
        `;
    }).join('');
}

function renderAllAgentsWeeklyTable(allAgents) {
    const container = document.getElementById('ah-weekly-agents-table-container');
    if (!container) return;
    
    if (allAgents.length === 0) {
        container.innerHTML = '<div class="py-10 text-center text-slate-500">No agent data available for this week</div>';
        return;
    }
    
    // Split into teams for organized display
    const prAgents = allAgents.filter(a => a.team === 'PR').sort((a, b) => b.transfers - a.transfers);
    const bbAgents = allAgents.filter(a => a.team === 'BB').sort((a, b) => b.transfers - a.transfers);
    const rmAgents = allAgents.filter(a => a.team === 'RM').sort((a, b) => b.transfers - a.transfers);
    const otherAgents = allAgents.filter(a => !['PR', 'BB', 'RM'].includes(a.team)).sort((a, b) => b.transfers - a.transfers);
    
    let html = `
        <div class="space-y-6">
            ${renderTeamTable('🦁 Berbice (BB)', bbAgents, 'blue-500')}
            ${renderTeamTable('🐆 Providence (PR)', prAgents, 'purple-500')}
            ${renderTeamTable('🌐 Remote (GTM)', rmAgents, 'cyan-400')}
            ${otherAgents.length > 0 ? renderTeamTable('📌 Other Teams', otherAgents, 'slate-500') : ''}
        </div>
    `;
    
    container.innerHTML = html;
}

function renderTeamTable(title, agents, colorClass) {
    if (agents.length === 0) return '';
    
    return `
        <div class="glass rounded-2xl border border-white/5 overflow-hidden">
            <div class="bg-${colorClass}/10 px-4 py-3 border-b border-white/5">
                <h4 class="text-sm font-black text-${colorClass} uppercase tracking-widest">${title}</h4>
                <p class="text-[9px] text-slate-500">${agents.length} agents • ${agents.reduce((sum, a) => sum + a.transfers, 0)} total transfers</p>
            </div>
            <div class="overflow-x-auto max-h-[400px] overflow-y-auto">
                <table class="w-full text-left">
                    <thead class="sticky top-0 bg-black/80">
                        <tr class="text-[9px] font-black text-slate-500 uppercase tracking-widest border-b border-white/5">
                            <th class="p-3">Rank</th>
                            <th class="p-3">Agent ID</th>
                            <th class="p-3">Agent Name</th>
                            <th class="p-3 text-center">Team</th>
                            <th class="p-3 text-right">Weekly Xfers</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-white/5">
                        ${agents.map((agent, idx) => `
                            <tr class="hover:bg-white/5 transition group text-[11px]">
                                <td class="p-3 text-slate-500 font-black">${idx + 1}</td>
                                <td class="p-3 text-slate-400 font-mono">${escapeHtml(agent.id || '—')}</td>
                                <td class="p-3 font-bold text-white uppercase">${escapeHtml(agent.name)}</td>
                                <td class="p-3 text-center">
                                    <span class="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-${colorClass}/10 text-${colorClass} border border-${colorClass}/20">${agent.team === 'RM' ? 'GTM' : agent.team}</span>
                                </td>
                                <td class="p-3 text-right">
                                    <span class="text-lg font-black text-${colorClass} italic">${agent.transfers}</span>
                                </td>
                             </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

// Helper function to escape HTML
function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

// ============================================================================
// REBUTTAL USAGE TRACKING
// ============================================================================
// Two event types are recorded per agent action:
//   - 'view' : agent opened the rebuttal panel (a glance / click)
//   - 'use'  : agent pressed the "Used in Call" confirmation button
// The ratio of use:view tells us whether agents are actually delivering the
// rebuttal on calls or just clicking around.

function _rebuttalCurrentAgent() {
    // Prefer the real agent profile (set at agent login). Fall back to admin
    // session for testing, then a hard "Unknown" so we never crash.
    try {
        const profile = JSON.parse(sessionStorage.getItem('currentAgentProfile') || '{}');
        if (profile && (profile.fullName || profile.name)) {
            return {
                agentId: String(profile.userId || profile.ytelId || '').trim(),
                agentName: profile.fullName || profile.name,
                team: profile.team || ''
            };
        }
    } catch (e) {}
    try {
        const admin = JSON.parse(sessionStorage.getItem('currentAdmin') || '{}');
        if (admin && admin.email) {
            return { agentId: '', agentName: admin.email, team: 'ADMIN' };
        }
    } catch (e) {}
    return { agentId: '', agentName: 'Unknown', team: '' };
}

function _logRebuttalEvent(id, title, eventType) {
    const who = _rebuttalCurrentAgent();
    const data = {
        rebuttalId: id,
        rebuttalTitle: title,
        agentId: who.agentId,
        agentName: who.agentName,
        team: who.team,
        eventType: eventType,
        timestamp: Date.now()
    };
    if (typeof window.saveRebuttalUsage === 'function') {
        window.saveRebuttalUsage(data);
    }
}

window.logRebuttalUsage = function(id, title) {
    _logRebuttalEvent(id, title, 'view');
};

window.markRebuttalUsed = function(id, title) {
    _logRebuttalEvent(id, title, 'use');
};

function initRebuttalIntel() {
    if (window.ahRebuttalSubscribed) return;
    if (typeof window.listenToRebuttalUsage === 'function') {
        window.listenToRebuttalUsage((usage) => {
            window._ahRebuttalUsage = usage || [];
            renderRebuttalIntel(window._ahRebuttalUsage);
        });
        window.ahRebuttalSubscribed = true;
    }
}

// Tracks which agent row is currently expanded in the All Agents panel.
window._ahRebuttalExpandedAgent = null;

window.ahToggleAgentRebuttal = function(key) {
    window._ahRebuttalExpandedAgent =
        (window._ahRebuttalExpandedAgent === key) ? null : key;
    renderRebuttalIntel(window._ahRebuttalUsage || []);
};

function renderRebuttalIntel(usage) {
    const chart = document.getElementById('ah-rebuttal-chart');
    const table = document.getElementById('ah-rebuttal-table-body');
    const signals = document.getElementById('ah-coaching-signals');
    const agentsBox = document.getElementById('ah-rebuttal-agents');
    if (!chart || !table) return;

    usage = usage || [];

    // ---------- Top Rebuttals (uses, with views as context) ----------
    const perRebuttal = {}; // title -> { views, uses }
    usage.forEach(u => {
        const t = u.rebuttalTitle || 'Untitled';
        if (!perRebuttal[t]) perRebuttal[t] = { views: 0, uses: 0 };
        if (u.eventType === 'use') perRebuttal[t].uses++;
        else perRebuttal[t].views++;
    });

    const sortedRebuttals = Object.entries(perRebuttal)
        .sort((a, b) => (b[1].uses - a[1].uses) || (b[1].views - a[1].views));
    const top5 = sortedRebuttals.slice(0, 5);
    const max = top5[0] ? Math.max(top5[0][1].uses, top5[0][1].views, 1) : 1;

    chart.innerHTML = top5.length === 0
        ? '<div class="py-10 text-center text-slate-600 font-bold uppercase text-[10px] tracking-widest">No rebuttal activity recorded yet</div>'
        : top5.map(([title, c]) => `
            <div class="space-y-2 mb-4">
                <div class="flex justify-between items-center text-[10px] font-black uppercase tracking-widest text-slate-400">
                    <span class="truncate pr-2">${escapeHtml(title)}</span>
                    <span class="text-white whitespace-nowrap">${c.uses} used <span class="text-slate-500">/ ${c.views} viewed</span></span>
                </div>
                <div class="h-2 bg-white/5 rounded-full overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full" style="width: ${(c.uses/max)*100}%"></div>
                </div>
            </div>
        `).join('');

    // ---------- Full rebuttal table ----------
    table.innerHTML = `
        <tr class="text-[9px] font-black text-slate-500 uppercase tracking-widest border-b border-white/5">
            <th class="p-3 text-left">Rebuttal</th>
            <th class="p-3 text-center">Views</th>
            <th class="p-3 text-center">Uses</th>
            <th class="p-3 text-center">Use Rate</th>
        </table>
    ` + (sortedRebuttals.length === 0
        ? `<tr><td colspan="4" class="p-6 text-center text-slate-500 text-[11px]">No rebuttal events yet</td></tr>`
        : sortedRebuttals.map(([title, c]) => {
            const total = c.views + c.uses;
            const rate = total > 0 ? Math.round((c.uses / total) * 100) : 0;
            const rateColor = rate >= 50 ? 'text-emerald-400' : rate >= 20 ? 'text-amber-400' : 'text-red-400';
            return `
                <tr class="hover:bg-white/5 transition border-b border-white/5">
                    <td class="p-3 text-[12px] font-black text-white uppercase tracking-tight">${escapeHtml(title)}</td>
                    <td class="p-3 text-center font-black text-slate-300 tabular-nums">${c.views}</td>
                    <td class="p-3 text-center font-black text-emerald-400 tabular-nums">${c.uses}</td>
                    <td class="p-3 text-center font-black tabular-nums ${rateColor}">${rate}%</td>
                </tr>
            `;
        }).join(''));
    
    // ---------- Per-agent aggregation ----------
    // Key by agentId when available so we don't split the same person across
    // sessions, but display the most recent name we saw for them.
    const roster = window.allAgentProfiles || [];
    const agentMap = new Map(); // key -> { id, name, team, views, uses, perRebuttal }

    function getKey(u) {
        const id = String(u.agentId || '').trim();
        if (id) return 'id:' + id;
        return 'name:' + String(u.agentName || 'Unknown').trim().toUpperCase();
    }

    usage.forEach(u => {
        const key = getKey(u);
        if (!agentMap.has(key)) {
            agentMap.set(key, {
                id: u.agentId || '',
                name: u.agentName || 'Unknown',
                team: u.team || '',
                views: 0,
                uses: 0,
                lastAt: 0,
                perRebuttal: {} // title -> { views, uses }
            });
        }
        const a = agentMap.get(key);
        if (u.timestamp && u.timestamp > a.lastAt) {
            a.lastAt = u.timestamp;
            if (u.agentName) a.name = u.agentName; // keep freshest name
            if (u.team) a.team = u.team;
        }
        const t = u.rebuttalTitle || 'Untitled';
        if (!a.perRebuttal[t]) a.perRebuttal[t] = { views: 0, uses: 0 };
        if (u.eventType === 'use') { a.uses++; a.perRebuttal[t].uses++; }
        else { a.views++; a.perRebuttal[t].views++; }
    });

    // Add roster agents with no activity so admins see EVERYONE
    roster.forEach(p => {
        const id = String(p.userId || p.ytelId || '').trim();
        const key = id ? 'id:' + id : 'name:' + String(p.fullName || p.name || '').trim().toUpperCase();
        if (!key || key === 'name:') return;
        if (!agentMap.has(key)) {
            agentMap.set(key, {
                id: id,
                name: p.fullName || p.name || 'Unknown',
                team: p.team || '',
                views: 0,
                uses: 0,
                lastAt: 0,
                perRebuttal: {}
            });
        }
    });

    const agents = Array.from(agentMap.entries())
        .map(([key, a]) => ({ key, ...a }))
        .sort((a, b) => (b.uses + b.views) - (a.uses + a.views) || a.name.localeCompare(b.name));

    // ---------- Coaching Signals: who clicks but doesn't use ----------
    const totalEvents = usage.length;
    const clickWithoutUse = agents.filter(a => a.views >= 5 && a.uses === 0);
    const lowConverters = agents.filter(a => {
        const total = a.views + a.uses;
        return total >= 8 && (a.uses / total) < 0.2 && a.uses > 0;
    });
    const heavyUsers = agents.filter(a => totalEvents > 0 && (a.views + a.uses) > totalEvents / 3);

    if (signals) {
        const cards = [];
        clickWithoutUse.slice(0, 4).forEach(a => cards.push(`
            <div class="bg-red-500/5 border border-red-500/20 p-3 rounded-2xl">
                <div class="text-[10px] font-black text-white uppercase tracking-tight mb-1">${escapeHtml(a.name)}</div>
                <div class="text-[9px] text-red-400 font-bold uppercase tracking-widest">Just Clicking — ${a.views} views, 0 uses</div>
                <div class="text-[9px] text-slate-500 mt-2 font-bold leading-relaxed italic">Coach to actually deliver the rebuttal on calls, not just open the panel.</div>
            </div>
        `));
        lowConverters.slice(0, 4).forEach(a => {
            const total = a.views + a.uses;
            const pct = Math.round((a.uses / total) * 100);
            cards.push(`
                <div class="bg-amber-500/5 border border-amber-500/20 p-3 rounded-2xl">
                    <div class="text-[10px] font-black text-white uppercase tracking-tight mb-1">${escapeHtml(a.name)}</div>
                    <div class="text-[9px] text-amber-400 font-bold uppercase tracking-widest">Low Conversion — ${pct}% used (${a.uses}/${total})</div>
                    <div class="text-[9px] text-slate-500 mt-2 font-bold leading-relaxed italic">Reviewing rebuttals more than delivering them. Live monitor recommended.</div>
                </div>
            `);
        });
        heavyUsers.slice(0, 3).forEach(a => cards.push(`
            <div class="bg-purple-500/5 border border-purple-500/20 p-3 rounded-2xl">
                <div class="text-[10px] font-black text-white uppercase tracking-tight mb-1">${escapeHtml(a.name)}</div>
                <div class="text-[9px] text-purple-400 font-bold uppercase tracking-widest">High Objection Volume (${a.views + a.uses} events)</div>
                <div class="text-[9px] text-slate-500 mt-2 font-bold leading-relaxed italic">Heavy rebuttal user — check closing tone on a live call.</div>
            </div>
        `));
        signals.innerHTML = cards.length
            ? cards.join('')
            : '<div class="py-6 text-center text-slate-600 font-bold uppercase text-[10px] tracking-widest">No coaching signals yet</div>';
    }

    // ---------- All Agents panel with drill-down ----------
    if (agentsBox) {
        if (agents.length === 0) {
            agentsBox.innerHTML = '<div class="py-10 text-center text-slate-600 font-bold uppercase text-[10px] tracking-widest">No agents in roster yet</div>';
            return;
        }

        const expandedKey = window._ahRebuttalExpandedAgent;

        agentsBox.innerHTML = agents.map(a => {
            const total = a.views + a.uses;
            const rate = total > 0 ? Math.round((a.uses / total) * 100) : 0;
            const rateColor = total === 0
                ? 'text-slate-500'
                : (rate >= 50 ? 'text-emerald-400' : rate >= 20 ? 'text-amber-400' : 'text-red-400');
            const lastSeen = a.lastAt
                ? new Date(a.lastAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                : '—';
            const isOpen = expandedKey === a.key;

            // Per-rebuttal breakdown for this agent (only visible when expanded)
            const rebuttalRows = Object.entries(a.perRebuttal)
                .sort((x, y) => (y[1].uses + y[1].views) - (x[1].uses + x[1].views));
            const detail = !isOpen ? '' : `
                <div class="border-t border-white/5 bg-black/30 p-4">
                    ${rebuttalRows.length === 0
                        ? '<div class="text-center text-slate-500 text-[10px] py-3">No rebuttal activity yet for this agent</div>'
                        : `<div class="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2">Rebuttals — Views vs. Uses</div>
                           <table class="w-full text-left text-[11px]">
                               <thead><tr class="text-[8px] font-black text-slate-600 uppercase tracking-widest">
                                   <th class="py-1 pr-2">Rebuttal</th>
                                   <th class="py-1 px-2 text-center">Views</th>
                                   <th class="py-1 px-2 text-center">Uses</th>
                                   <th class="py-1 pl-2 text-center">Use Rate</th>
                                  </tr></thead>
                               <tbody class="divide-y divide-white/5">
                               ${rebuttalRows.map(([title, c]) => {
                                   const tot = c.views + c.uses;
                                   const r = tot > 0 ? Math.round((c.uses / tot) * 100) : 0;
                                   const rc = r >= 50 ? 'text-emerald-400' : r >= 20 ? 'text-amber-400' : 'text-red-400';
                                   return `<tr>
                                       <td class="py-2 pr-2 font-bold text-white">${escapeHtml(title)}</td>
                                       <td class="py-2 px-2 text-center text-slate-300 tabular-nums">${c.views}</td>
                                       <td class="py-2 px-2 text-center text-emerald-400 font-black tabular-nums">${c.uses}</td>
                                       <td class="py-2 pl-2 text-center font-black tabular-nums ${rc}">${r}%</td>
                                      </tr>`;
                               }).join('')}
                               </tbody>
                             </table>`}
                </div>`;

            return `
                <div class="border border-white/5 rounded-2xl overflow-hidden bg-white/5">
                    <button type="button" onclick="ahToggleAgentRebuttal('${a.key.replace(/'/g, "\\'")}')"
                        class="w-full flex items-center gap-3 p-3 text-left hover:bg-white/5 transition">
                        <div class="w-8 h-8 rounded-xl bg-black/40 flex items-center justify-center text-[10px] font-black text-slate-400">
                            <i class="fas fa-${isOpen ? 'chevron-down' : 'chevron-right'}"></i>
                        </div>
                        <div class="flex-1 min-w-0">
                            <div class="text-[12px] font-black text-white uppercase truncate">${escapeHtml(a.name)}</div>
                            <div class="text-[8px] text-slate-500 font-bold uppercase tracking-widest">
                                ID ${escapeHtml(a.id || '—')} · ${escapeHtml(a.team || '—')} · Last ${lastSeen}
                            </div>
                        </div>
                        <div class="text-right">
                            <div class="text-[10px] font-black text-slate-300">${a.views} <span class="text-slate-500">views</span></div>
                            <div class="text-[10px] font-black text-emerald-400">${a.uses} <span class="text-slate-500">used</span></div>
                        </div>
                        <div class="w-16 text-right">
                            <div class="text-lg font-black tabular-nums ${rateColor}">${total > 0 ? rate + '%' : '—'}</div>
                            <div class="text-[8px] text-slate-600 font-bold uppercase tracking-widest">use rate</div>
                        </div>
                    </button>
                    ${detail}
                </div>
            `;
        }).join('');
    }
}

// Initialize Overview Data - OPTIMIZED
window.ahInitOverview = function() {
    const currentAdmin = JSON.parse(sessionStorage.getItem('currentAdmin') || '{}');
    const permissions = getAdminPermissions(currentAdmin.email);

    const updateClock = () => {
        const d = document.getElementById('ah-live-clock');
        if (d) {
            const now = new Date();
            d.innerText = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        }
    };
    updateClock();
    setInterval(updateClock, 1000);

    ahSyncRosterFromSheet();

    if (typeof window.initAgentProfiles === 'function') {
        window.initAgentProfiles();
    }

    if (typeof window.listenForLiveDashboardState === 'function') {
        window.listenForLiveDashboardState(handleLiveStateUpdate);
    }
    
    if (typeof window.ahListenForPresence === 'function') {
        window.ahListenForPresence(presence => {
            window.ahOnlinePresences = presence;
            if (window.agents) handleLiveStateUpdate({ agents: window.agents });
        });
    }

    if (typeof window.listenForAgentReports === 'function') {
        window.listenForAgentReports(reports => {
            // Always publish the reports list first so other features (like the
            // Weekly Performance dropdown) can see it, regardless of whether the
            // attendance dropdown is currently in the DOM.
            window.ahAllReports = reports;
            window.allAgentReports = reports;

            const select = document.getElementById('ah-att-report-select');
            if (select) {
                select.innerHTML = '<option value="live" class="bg-slate-900">Live Today</option>';

                const sorted = [...reports].sort((a,b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
                sorted.forEach(r => {
                    const opt = document.createElement('option');
                    opt.value = r.id;
                    opt.className = 'bg-slate-900';
                    opt.innerText = r.reportDate || r.filename;
                    select.appendChild(opt);
                });
            }

            // Refresh weekly performance if tab is active
            if (ahCurrentSubTab === 'performance') {
                buildAvailableWeeks();
                populateWeekDropdown();
                loadWeeklyDataForWeek(ahSelectedWeek);
            }
            
            // Refresh target board if tab is active
            if (ahCurrentSubTab === 'targetboard') {
                loadTargetBoard();
            }
        });
    }
};

// Refresh button handler for the Weekly Performance section.
window.refreshWeeklyPerformance = function() {
    buildAvailableWeeks();
    populateWeekDropdown();
    loadWeeklyDataForWeek(ahSelectedWeek || 'current');
};

let ahAttFilterTeam = 'ALL';
let ahAttCurrentView = 'daily';
let ahAttSelectedReportId = 'live';
let ahAttSelectedDate = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guyana' });
let _ahAttUnsubscribe = null;

function _getAttendanceEditorName() {
    try {
        const a = JSON.parse(sessionStorage.getItem('currentAdmin') || '{}');
        return a.name || a.email || 'Admin';
    } catch (e) { return 'Admin'; }
}


window.ahSelectAttReport = function(id) {
    ahAttSelectedReportId = id;
    renderDailyAttendance();
};

function ahAttParseISODate(iso) {
    const parts = String(iso || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) return null;
    // Midday local time avoids UTC/date-boundary weekday shifts in Guyana.
    return new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
}

function ahAttDateToISO(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function ahAttGetWorkWeek(dateIso) {
    const selected = ahAttParseISODate(dateIso) || new Date();
    const dow = selected.getDay(); // Sun=0 ... Sat=6
    const daysFromMonday = (dow + 6) % 7;
    const monday = new Date(selected);
    monday.setDate(selected.getDate() - daysFromMonday);
    monday.setHours(12, 0, 0, 0);
    const days = [];
    for (let i = 0; i < 5; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        days.push(ahAttDateToISO(d));
    }
    return days;
}

function ahAttHeaderParts(dateIso) {
    const d = ahAttParseISODate(dateIso);
    if (!d) return { weekday: '', date: dateIso };
    return {
        weekday: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
        date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()
    };
}

function ahGetTodayISO() {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Guyana' });
}

function ahAttDateToWeekValue(dateIso) {
    const d = ahAttParseISODate(dateIso) || ahAttParseISODate(ahGetTodayISO()) || new Date();
    const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const dayNum = utc.getUTCDay() || 7;
    utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
    const weekNum = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
    return `${utc.getUTCFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

function ahAttWeekValueToMondayISO(weekVal) {
    const m = String(weekVal || '').match(/^(\d{4})-W(\d{2})$/);
    if (!m) return null;
    const year = Number(m[1]);
    const week = Number(m[2]);
    if (!Number.isFinite(year) || !Number.isFinite(week) || week < 1 || week > 53) return null;
    const jan4 = new Date(Date.UTC(year, 0, 4));
    const jan4Day = jan4.getUTCDay() || 7;
    const monday = new Date(jan4);
    monday.setUTCDate(jan4.getUTCDate() - jan4Day + 1 + ((week - 1) * 7));
    return `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, '0')}-${String(monday.getUTCDate()).padStart(2, '0')}`;
}

function ahAttSyncMonthSelectFromDate() {
    const sel = document.getElementById('att-month-select');
    const monthVal = String(ahAttSelectedDate || ahGetTodayISO()).slice(0, 7);
    if (!sel) return monthVal;
    if (!sel.options || !sel.options.length) {
        if (typeof window.ahPopulateMonthSelect === 'function') window.ahPopulateMonthSelect();
    }
    const exists = Array.from(sel.options || []).some(o => o.value === monthVal);
    if (!exists && monthVal) {
        const [year, month] = monthVal.split('-').map(Number);
        if (Number.isFinite(year) && Number.isFinite(month)) {
            const d = new Date(year, month - 1, 1);
            const opt = document.createElement('option');
            opt.value = monthVal;
            opt.textContent = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
            sel.insertBefore(opt, sel.firstChild || null);
        }
    }
    sel.value = monthVal;
    return monthVal;
}

window.ahSyncAttendancePicker = function() {
    const view = ahAttCurrentView || 'daily';
    const modeSel = document.getElementById('att-range-mode');
    const helper = document.getElementById('att-picker-helper');
    const dailyWrap = document.getElementById('att-picker-daily-wrap');
    const weeklyWrap = document.getElementById('att-picker-weekly-wrap');
    const monthlyWrap = document.getElementById('att-picker-monthly-wrap');
    const dateInp = document.getElementById('att-date-picker');
    const weekInp = document.getElementById('att-week-picker');
    const monthInp = document.getElementById('att-month-picker');

    if (modeSel) modeSel.value = view;
    if (dailyWrap) dailyWrap.classList.toggle('hidden', view !== 'daily');
    if (weeklyWrap) weeklyWrap.classList.toggle('hidden', view !== 'weekly');
    if (monthlyWrap) monthlyWrap.classList.toggle('hidden', view !== 'monthly');

    if (!ahAttSelectedDate) ahAttSelectedDate = ahGetTodayISO();
    if (dateInp) dateInp.value = ahAttSelectedDate;
    if (weekInp) weekInp.value = ahAttDateToWeekValue(ahAttSelectedDate);
    const monthVal = String(ahAttSelectedDate).slice(0, 7);
    if (monthInp) monthInp.value = monthVal;
    ahAttSyncMonthSelectFromDate();

    if (helper) {
        let text = 'Choose a single date to view or edit attendance.';
        if (view === 'weekly') text = 'Choose any work week. Attendance will show Monday to Friday for that week.';
        if (view === 'monthly') text = 'Choose any month. Attendance will show Monday to Friday for the selected month.';
        helper.textContent = text;
    }
};

window.ahChangeAttPickerMode = function(mode) {
    const next = ['daily', 'weekly', 'monthly'].includes(String(mode)) ? String(mode) : 'daily';
    window.switchAttView(next);
};

window.ahAttWeekChanged = function(weekVal) {
    const monday = ahAttWeekValueToMondayISO(weekVal);
    if (!monday) return;
    ahAttSelectedDate = monday;
    if (typeof window.ahSyncAttendancePicker === 'function') window.ahSyncAttendancePicker();
    ahLoadWeeklyMatrix(ahAttFilterTeam);
};

window.ahAttMonthChanged = function(monthVal) {
    const m = String(monthVal || '').match(/^(\d{4}-\d{2})$/);
    if (!m) return;
    ahAttSelectedDate = `${m[1]}-01`;
    ahAttSyncMonthSelectFromDate();
    if (typeof window.ahSyncAttendancePicker === 'function') window.ahSyncAttendancePicker();
    ahLoadMonthlyMatrix();
};

function ahAttEscape(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function ahAttStatusMeta(status) {
    const key = String(status || '').trim();
    const map = {
        'Training':     { label: 'TRAINING', short: 'T',  cls: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20' },
        'Present':      { label: 'PRESENT',  short: 'P',  cls: 'text-green-400 bg-green-500/10 border-green-500/20' },
        'Late':         { label: 'LATE',     short: 'L',  cls: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' },
        'Absent':       { label: 'ABSENT',   short: 'A',  cls: 'text-red-400 bg-red-500/10 border-red-500/20' },
        'Personal Out': { label: 'P. OUT',   short: 'PO', cls: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
        'Vacation':     { label: 'VACATION', short: 'V',  cls: 'text-purple-400 bg-purple-500/10 border-purple-500/20' },
        'Sick':         { label: 'SICK',     short: 'S',  cls: 'text-rose-400 bg-rose-500/10 border-rose-500/20' },
        'Off':          { label: 'OFF',      short: 'O',  cls: 'text-slate-400 bg-slate-500/10 border-slate-500/20' },
        'Holiday':      { label: 'HOLIDAY',  short: 'H',  cls: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20' }
    };
    return map[key] || { label: '—', short: '—', cls: 'text-slate-600 bg-white/[0.02] border-white/5' };
}


// ===== ATTENDANCE NAVIGATION + AGENT HISTORY =====
// Monthly reports are wider than the viewport. Keep a second scrollbar and
// arrow controls at the top so admins never have to scroll to the bottom just
// to move sideways.
window.ahInitMonthlyScroll = function() {
    const main = document.getElementById('att-monthly-scroll');
    const top = document.getElementById('att-monthly-top-scroll');
    const spacer = document.getElementById('att-monthly-top-spacer');
    if (!main || !top || !spacer) return;

    const syncWidth = () => {
        spacer.style.width = Math.max(main.scrollWidth, main.clientWidth) + 'px';
        top.scrollLeft = main.scrollLeft;
    };
    syncWidth();

    let syncing = false;
    top.onscroll = function() {
        if (syncing) return;
        syncing = true;
        main.scrollLeft = top.scrollLeft;
        requestAnimationFrame(() => { syncing = false; });
    };
    main.onscroll = function() {
        if (syncing) return;
        syncing = true;
        top.scrollLeft = main.scrollLeft;
        requestAnimationFrame(() => { syncing = false; });
    };

    if (window.ResizeObserver && !main._ahMonthlyResizeObserver) {
        main._ahMonthlyResizeObserver = new ResizeObserver(syncWidth);
        main._ahMonthlyResizeObserver.observe(main);
        const table = main.querySelector('table');
        if (table) main._ahMonthlyResizeObserver.observe(table);
    }
};

window.ahScrollMonthly = function(direction) {
    const main = document.getElementById('att-monthly-scroll');
    if (!main) return;
    const amount = Math.max(320, Math.round(main.clientWidth * 0.72));
    main.scrollBy({ left: (Number(direction) < 0 ? -amount : amount), behavior: 'smooth' });
};

function ahEnsureAgentAttendanceHistoryModal() {
    let modal = document.getElementById('ah-agent-attendance-history-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'ah-agent-attendance-history-modal';
    modal.style.cssText = 'display:none;position:fixed;inset:0;z-index:10060;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.76);backdrop-filter:blur(8px);';
    modal.innerHTML = `
        <div id="ah-agent-attendance-history-card" style="width:min(980px,96vw);max-height:90vh;display:flex;flex-direction:column;background:#0b101b;border:1px solid rgba(56,189,248,.28);border-radius:24px;box-shadow:0 30px 90px rgba(0,0,0,.55);overflow:hidden;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 22px;border-bottom:1px solid rgba(255,255,255,.08);background:#0e1522;">
                <div style="min-width:0;">
                    <div style="font-size:10px;font-weight:900;letter-spacing:.18em;text-transform:uppercase;color:#38bdf8;">Agent Attendance History</div>
                    <div id="ah-agent-attendance-history-name" style="margin-top:4px;font-size:20px;font-weight:900;color:white;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">—</div>
                    <div id="ah-agent-attendance-history-id" style="font-size:11px;font-weight:800;color:#64748b;margin-top:2px;">—</div>
                </div>
                <button type="button" onclick="ahCloseAgentAttendanceHistory()" aria-label="Close attendance history" style="flex:0 0 auto;width:40px;height:40px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.05);color:#cbd5e1;cursor:pointer;font-size:18px;">×</button>
            </div>
            <div id="ah-agent-attendance-history-body" style="overflow:auto;padding:20px 22px 24px;min-height:260px;">
                <div style="padding:50px 10px;text-align:center;color:#60a5fa;font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:.12em;">Loading attendance…</div>
            </div>
        </div>`;
    modal.addEventListener('click', function(e) {
        if (e.target === modal) window.ahCloseAgentAttendanceHistory();
    });
    document.body.appendChild(modal);

    if (!window._ahAttendanceHistoryEscapeBound) {
        window._ahAttendanceHistoryEscapeBound = true;
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                const m = document.getElementById('ah-agent-attendance-history-modal');
                if (m && m.style.display !== 'none') window.ahCloseAgentAttendanceHistory();
            }
        });
    }
    return modal;
}

window.ahCloseAgentAttendanceHistory = function() {
    const modal = document.getElementById('ah-agent-attendance-history-modal');
    if (modal) modal.style.display = 'none';
    document.body.style.overflow = '';
};

window.ahOpenAgentAttendanceHistory = async function(encodedAgentId, encodedName) {
    const agentId = decodeURIComponent(String(encodedAgentId || ''));
    let agentName = decodeURIComponent(String(encodedName || ''));
    if (!agentName) {
        const profile = (window.allAgentProfiles || []).find(p => String(p.userId || p.ytelId || '') === agentId);
        agentName = profile ? (profile.fullName || profile.name || 'Agent') : 'Agent';
    }

    const modal = ahEnsureAgentAttendanceHistoryModal();
    const nameEl = document.getElementById('ah-agent-attendance-history-name');
    const idEl = document.getElementById('ah-agent-attendance-history-id');
    const body = document.getElementById('ah-agent-attendance-history-body');
    if (nameEl) nameEl.textContent = agentName;
    if (idEl) idEl.textContent = 'ID ' + (agentId || '—');
    if (body) body.innerHTML = '<div style="padding:50px 10px;text-align:center;color:#60a5fa;font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:.12em;"><i class="fas fa-spinner fa-spin" style="margin-right:8px"></i>Loading all attendance…</div>';
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    try {
        if (typeof window.rtdbGet !== 'function' || typeof window.rtdbRef !== 'function') {
            throw new Error('Attendance database service is not ready.');
        }
        const snap = await window.rtdbGet(window.rtdbRef('attendance'));
        const attendanceRoot = snap && typeof snap.val === 'function' ? (snap.val() || {}) : {};
        const rows = [];

        Object.entries(attendanceRoot).forEach(([date, dayRows]) => {
            if (!dayRows || typeof dayRows !== 'object') return;
            let rec = dayRows[agentId];
            if (!rec) {
                rec = Object.values(dayRows).find(r => r && String(r.agentId || r.userId || r.ytelId || '') === agentId);
            }
            if (!rec) return;
            rows.push({ date, ...rec });
        });
        rows.sort((a, b) => String(b.date).localeCompare(String(a.date)));

        const counts = {};
        rows.forEach(r => {
            const key = String(r.status || 'No Record');
            counts[key] = (counts[key] || 0) + 1;
        });
        const attended = rows.filter(r => ['Present','Late','Training'].includes(String(r.status || ''))).length;
        const attPct = rows.length ? Math.round(attended / rows.length * 100) : 0;

        const summaryOrder = ['Present','Late','Absent','Training','Personal Out','Vacation','Sick','Off','Holiday'];
        const summaryCards = summaryOrder.filter(k => counts[k]).map(k => {
            const meta = ahAttStatusMeta(k);
            return `<div class="rounded-2xl border border-white/10 bg-white/[0.035] px-4 py-3 min-w-[112px]">
                <div class="text-[9px] font-black uppercase tracking-widest text-slate-500">${ahAttEscape(k)}</div>
                <div class="text-xl font-black mt-1 ${meta.cls.split(' ')[0]}">${counts[k]}</div>
            </div>`;
        }).join('');

        let html = `<div class="flex flex-wrap gap-3 mb-5">
            <div class="rounded-2xl border border-blue-500/20 bg-blue-500/10 px-4 py-3 min-w-[120px]"><div class="text-[9px] font-black uppercase tracking-widest text-blue-300">Recorded Days</div><div class="text-xl font-black text-white mt-1">${rows.length}</div></div>
            <div class="rounded-2xl border border-cyan-500/20 bg-cyan-500/10 px-4 py-3 min-w-[120px]"><div class="text-[9px] font-black uppercase tracking-widest text-cyan-300">Attendance %</div><div class="text-xl font-black text-white mt-1">${rows.length ? attPct + '%' : '—'}</div></div>
            ${summaryCards}
        </div>`;

        if (!rows.length) {
            html += '<div class="rounded-2xl border border-white/10 bg-white/[0.025] py-14 text-center text-slate-500 text-[11px] font-black uppercase tracking-widest">No attendance records found for this agent.</div>';
        } else {
            html += `<div class="rounded-2xl border border-white/10 overflow-hidden">
                <div class="overflow-x-auto">
                    <table class="w-full min-w-[720px] text-left">
                        <thead><tr class="bg-white/[0.04] border-b border-white/10 text-[9px] font-black uppercase tracking-widest text-slate-500">
                            <th class="px-4 py-3">Date</th><th class="px-4 py-3">Day</th><th class="px-4 py-3">Status</th><th class="px-4 py-3">Clocked In</th><th class="px-4 py-3">Notes</th><th class="px-4 py-3">Updated By</th>
                        </tr></thead><tbody>`;
            rows.forEach(r => {
                const d = ahAttParseISODate(r.date);
                const dateLabel = d ? d.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }) : r.date;
                const dayLabel = d ? d.toLocaleDateString('en-US', { weekday:'long' }) : '—';
                const meta = ahAttStatusMeta(r.status || '');
                html += `<tr class="border-b border-white/5 hover:bg-white/[0.03]">
                    <td class="px-4 py-3 text-[11px] font-black text-white whitespace-nowrap">${ahAttEscape(dateLabel)}</td>
                    <td class="px-4 py-3 text-[10px] font-bold text-slate-400">${ahAttEscape(dayLabel)}</td>
                    <td class="px-4 py-3"><span class="inline-flex px-2 py-1 rounded-lg border text-[9px] font-black ${meta.cls}">${ahAttEscape(meta.label)}</span></td>
                    <td class="px-4 py-3 text-[10px] font-bold text-slate-300 whitespace-nowrap">${ahAttEscape(r.clockedAt || '--:--')}</td>
                    <td class="px-4 py-3 text-[10px] text-slate-400 max-w-[260px]">${ahAttEscape(r.notes || '—')}</td>
                    <td class="px-4 py-3 text-[10px] text-slate-500">${ahAttEscape(r.editedBy || '—')}</td>
                </tr>`;
            });
            html += '</tbody></table></div></div>';
        }
        if (body) body.innerHTML = html;
    } catch (err) {
        console.error('Agent attendance history load error:', err);
        if (body) body.innerHTML = `<div class="rounded-2xl border border-red-500/20 bg-red-500/10 p-6 text-center"><div class="text-red-400 font-black text-sm">Unable to load attendance history</div><div class="text-slate-500 text-[10px] mt-2">${ahAttEscape(err && err.message ? err.message : 'Please try again.')}</div><button type="button" class="mt-4 px-4 py-2 rounded-xl bg-white/10 text-white text-[10px] font-black" onclick="ahOpenAgentAttendanceHistory('${encodeURIComponent(agentId)}','${encodeURIComponent(agentName)}')">RETRY</button></div>`;
    }
};

window.ahAttDateChanged = function(dateStr) {
    if (dateStr) ahAttSelectedDate = dateStr;
    if (typeof window.ahSyncAttendancePicker === 'function') window.ahSyncAttendancePicker();

    if (ahAttCurrentView === 'weekly') {
        ahLoadWeeklyMatrix(ahAttFilterTeam);
        return;
    }

    if (ahAttCurrentView === 'monthly') {
        ahAttSyncMonthSelectFromDate();
        ahLoadMonthlyMatrix();
        return;
    }

    renderDailyAttendance();
};

window.switchAttView = function(view) {
    ahAttCurrentView = view;
    document.querySelectorAll('.att-view-content').forEach(v => v.classList.add('hidden'));
    const vEl = document.getElementById(`att-view-${view}`);
    if (vEl) vEl.classList.remove('hidden');

    ['daily', 'weekly', 'monthly'].forEach(v => {
        const b = document.getElementById(`att-v-${v}`);
        if (b) {
            b.className = (v === view)
                ? "px-4 py-2 rounded-xl text-[10px] font-black bg-blue-500 text-white shadow-lg shadow-blue-900/40"
                : "px-4 py-2 rounded-xl text-[10px] font-black text-slate-400 hover:text-white transition";
        }
    });

    if (typeof window.ahSyncAttendancePicker === 'function') window.ahSyncAttendancePicker();

    if (view === 'daily') renderDailyAttendance();
    if (view === 'weekly') ahLoadWeeklyMatrix(ahAttFilterTeam);
    if (view === 'monthly') {
        if (typeof window.ahPopulateMonthSelect === 'function') window.ahPopulateMonthSelect();
        ahAttSyncMonthSelectFromDate();
        ahLoadMonthlyMatrix();
    }
};

window.filterAttTeam = function(team) {
    ahAttFilterTeam = team;
    document.querySelectorAll('.att-team-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.id === `att-t-${team.toLowerCase()}`) btn.classList.add('active');
    });

    if (ahAttCurrentView === 'daily') renderDailyAttendance();
    if (ahAttCurrentView === 'weekly') ahLoadWeeklyMatrix(team);
    if (ahAttCurrentView === 'monthly') ahLoadMonthlyMatrix();
};

async function renderDailyAttendance() {
    const list = document.getElementById('att-daily-list');
    if (!list) return;

    if (typeof window.ahSyncAttendancePicker === 'function') window.ahSyncAttendancePicker();

    list.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-blue-400 text-[10px] font-black uppercase tracking-widest"><i class="fas fa-spinner fa-spin mr-2"></i>Loading attendance...</td></tr>';

    const roster = window.allAgentProfiles || [];
    let rtdbRecords = {};

    if (typeof window.getAttendanceForDate === 'function') {
        rtdbRecords = await window.getAttendanceForDate(ahAttSelectedDate);
    }

    // Merge roster with RTDB records
    const sourceData = roster
        .filter(p => p.status !== 'Inactive')
        .map(p => {
            const rec = rtdbRecords[String(p.userId)];
            return {
                name: p.fullName,
                ytelId: p.userId,
                team: p.team || '',
                shift: p.shift || '',
                status: rec ? rec.status : 'Absent',
                loginTime: rec ? rec.clockedAt : '--:--',
                notes: rec ? (rec.notes || '') : '',
                rawName: p.fullName
            };
        });

    const filtered = sourceData.filter(a => {
        if (ahAttFilterTeam === 'ALL') return true;
        return normalizeTeam(a.team, a.rawName || a.name) === ahAttFilterTeam;
    });

    // Update summary counters
    const _allStatuses = ['Training','Present','Late','Absent','Personal Out','Vacation','Sick','Off','Holiday'];
    const _sumColors = { Training:'text-indigo-400', Present:'text-green-400', Late:'text-yellow-400', Absent:'text-red-400', 'Personal Out':'text-orange-400', Vacation:'text-purple-400', Sick:'text-rose-400', Off:'text-slate-400', Holiday:'text-cyan-400' };
    const summaryEl = document.getElementById('att-summary-counts');
    if (summaryEl) {
        const parts = _allStatuses
            .map(s => { const n = filtered.filter(a => a.status === s).length; return n > 0 ? `<span class="${_sumColors[s]} font-black text-[11px]">${n} ${s}</span>` : ''; })
            .filter(Boolean).join('');
        summaryEl.innerHTML = parts + `<span class="text-slate-400 font-black text-[11px]">${filtered.length} Total</span>`;
    }

    if (filtered.length === 0) {
        list.innerHTML = '<tr><td colspan="6" class="py-10 text-center text-slate-500 font-bold uppercase tracking-widest">No agents found for this filter.</td></tr>';
        return;
    }

    // Sort: Present/Late first, then Absent
    filtered.sort((a, b) => {
        const order = { Present: 0, Late: 1, Absent: 2 };
        return (order[a.status] ?? 2) - (order[b.status] ?? 2);
    });

    list.innerHTML = filtered.map((a, i) => {
        const team = normalizeTeam(a.team, a.name);
        const colorClass = ahTeamColors[team] || 'slate-500';
        const _sc = { Training:'text-indigo-400', Present:'text-green-400', Late:'text-yellow-400', Absent:'text-red-400', 'Personal Out':'text-orange-400', Vacation:'text-purple-400', Sick:'text-rose-400', Off:'text-slate-400', Holiday:'text-cyan-400' };
        const _dc = { Training:'bg-indigo-500', Present:'bg-green-500', Late:'bg-yellow-500', Absent:'bg-red-500/60', 'Personal Out':'bg-orange-500', Vacation:'bg-purple-500', Sick:'bg-rose-500', Off:'bg-slate-500', Holiday:'bg-cyan-500' };
        const statusClass = _sc[a.status] || 'text-slate-400';
        const dotClass = _dc[a.status] || 'bg-slate-500';
        const nameEsc = encodeURIComponent(a.name);
        const teamEsc = encodeURIComponent(team);
        const idSafe = String(a.ytelId).replace(/[^a-zA-Z0-9_-]/g,'_');
        const notesEsc = encodeURIComponent(a.notes || '');
        return `<tr class="hover:bg-white/5 transition att-row" data-agent-id="${a.ytelId}" data-agent-name="${nameEsc}" data-agent-team="${teamEsc}" data-agent-status="${a.status}" data-agent-time="${a.loginTime}" data-agent-notes="${notesEsc}">
            <td class="py-3 px-2">
                <input type="checkbox" class="att-row-cb w-3.5 h-3.5 accent-blue-500 cursor-pointer" data-id="${a.ytelId}" onchange="ahUpdateBulkToolbar()">
            </td>
            <td class="py-3 px-2 text-[10px] font-black text-slate-600">${i+1}</td>
            <td class="py-3">
                <button type="button" onclick="ahOpenAgentAttendanceHistory('${encodeURIComponent(String(a.ytelId || ''))}','${nameEsc}')" class="text-left group" title="View full attendance history">
                    <div class="text-[12px] font-black text-white uppercase tracking-tight group-hover:text-cyan-300 transition">${ahAttEscape(a.name)}</div>
                    <div class="text-[8px] text-slate-500 font-bold group-hover:text-cyan-500 transition">${ahAttEscape(a.ytelId || '----')} · VIEW ATTENDANCE</div>
                </button>
            </td>
            <td class="py-3">
                <span class="px-2 py-1 rounded bg-${colorClass}/10 text-${colorClass} text-[8px] font-black uppercase tracking-widest border border-${colorClass}/20">${getTeamMeta(team).label}</span>
            </td>
            <td class="py-3">
                <span class="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest ${statusClass}">
                    <span class="w-1.5 h-1.5 rounded-full ${dotClass}"></span>
                    ${a.status}
                </span>
            </td>
            <td class="py-3 text-right tabular-nums text-[10px] text-slate-400 font-bold">${a.loginTime}</td>
            <td class="py-3 text-center">
                <button onclick="ahOpenAttEdit('${a.ytelId}','${nameEsc}','${teamEsc}','${a.status}','${a.loginTime}','${ahAttSelectedDate}','${notesEsc}')"
                    class="w-7 h-7 rounded-lg bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/30 text-yellow-400 text-[10px] transition" title="Edit">
                    <i class="fas fa-pen"></i>
                </button>
            </td>
        </tr>`;
    }).join('');
}
window.renderDailyAttendance = renderDailyAttendance;

// ===== BULK ATTENDANCE ACTIONS =====

window.ahUpdateBulkToolbar = function() {
    const cbs = document.querySelectorAll('.att-row-cb:checked');
    const toolbar = document.getElementById('att-bulk-toolbar');
    const countEl = document.getElementById('att-bulk-count');
    const selectAll = document.getElementById('att-select-all');
    const total = document.querySelectorAll('.att-row-cb').length;
    if (!toolbar) return;
    toolbar.style.display = cbs.length > 0 ? 'flex' : 'none';
    if (countEl) countEl.textContent = cbs.length + ' Selected';
    if (selectAll) selectAll.indeterminate = cbs.length > 0 && cbs.length < total;
    if (selectAll && cbs.length === total && total > 0) selectAll.checked = true;
    if (selectAll && cbs.length === 0) selectAll.checked = false;
};

window.ahToggleSelectAll = function(checked) {
    document.querySelectorAll('.att-row-cb').forEach(cb => cb.checked = checked);
    window.ahUpdateBulkToolbar();
};

window.ahBulkClearSelection = function() {
    document.querySelectorAll('.att-row-cb').forEach(cb => cb.checked = false);
    const sa = document.getElementById('att-select-all');
    if (sa) { sa.checked = false; sa.indeterminate = false; }
    const sel = document.getElementById('att-bulk-status-sel');
    if (sel) sel.value = '';
    window.ahUpdateBulkToolbar();
};

window.ahApplyBulkStatus = function() {
    const sel = document.getElementById('att-bulk-status-sel');
    if (!sel || !sel.value) { alert('Please choose a status first.'); return; }
    window.ahBulkMark(sel.value);
};

window.ahBulkMark = async function(status) {
    const cbs = document.querySelectorAll('.att-row-cb:checked');
    if (cbs.length === 0) return;

    const toolbar = document.getElementById('att-bulk-toolbar');
    const countEl = document.getElementById('att-bulk-count');
    if (countEl) countEl.textContent = 'Saving ' + cbs.length + ' agents...';

    const date = ahAttSelectedDate;
    const saves = [];

    cbs.forEach(cb => {
        const row = cb.closest('tr.att-row');
        if (!row) return;
        const agentId = row.dataset.agentId;
        const name = decodeURIComponent(row.dataset.agentName || '');
        const team = decodeURIComponent(row.dataset.agentTeam || '');
        const existingTime = row.dataset.agentTime;
        const record = {
            agentId: String(agentId),
            name: name,
            team: team,
            status: status,
            clockedAt: (existingTime && existingTime !== '--:--') ? existingTime : '--:--',
            editedAt: new Date().toISOString(),
            editedBy: _getAttendanceEditorName()
        };
        if (typeof window.rtdbSet === 'function' && typeof window.rtdbRef === 'function') {
            saves.push(window.rtdbSet(window.rtdbRef('attendance/' + date + '/' + agentId), record));
        }
    });

    try {
        await Promise.all(saves);
        window.ahBulkClearSelection();
        await renderDailyAttendance();
    } catch(e) {
        console.error('Bulk attendance save error:', e);
        if (countEl) countEl.textContent = 'Error saving — check console';
    }
};

// ===== ATTENDANCE EDIT FUNCTIONS =====

window.ahOpenAttEdit = function(agentId, encodedName, encodedTeam, status, time, date, encodedNotes) {
    const name = decodeURIComponent(encodedName);
    document.getElementById('att-edit-agent-id').value = agentId;
    document.getElementById('att-edit-agent-name').value = name;
    document.getElementById('att-edit-agent-team').value = decodeURIComponent(encodedTeam);
    document.getElementById('att-edit-date').value = date;
    document.getElementById('att-edit-name').textContent = name;
    const statusSel = document.getElementById('att-edit-status');
    if (statusSel) statusSel.value = status || 'Present';
    const timeInp = document.getElementById('att-edit-time');
    if (timeInp) {
        const t = (time && time !== '--:--') ? time : '';
        timeInp.value = t.length === 5 ? t : '';
    }
    const notesInp = document.getElementById('att-edit-notes');
    if (notesInp) notesInp.value = encodedNotes ? decodeURIComponent(encodedNotes) : '';
    const msg = document.getElementById('att-edit-status-msg');
    if (msg) msg.textContent = '';
    const panel = document.getElementById('att-edit-panel');
    if (panel) panel.style.display = 'flex';
    document.body.style.overflow = 'hidden';
};

window.ahSaveAttEdit = async function() {
    const agentId = document.getElementById('att-edit-agent-id').value;
    const agentName = document.getElementById('att-edit-agent-name').value;
    const agentTeam = document.getElementById('att-edit-agent-team').value;
    const date = document.getElementById('att-edit-date').value;
    const status = document.getElementById('att-edit-status').value;
    const time = document.getElementById('att-edit-time').value;
    const notesEl = document.getElementById('att-edit-notes');
    const notes = notesEl ? notesEl.value.trim() : '';
    const msg = document.getElementById('att-edit-status-msg');

    if (!agentId || !date) { if (msg) { msg.textContent = 'Missing agent or date.'; msg.className = 'text-[11px] text-center text-red-400'; } return; }

    if (msg) { msg.textContent = 'Saving...'; msg.className = 'text-[11px] text-center text-blue-400'; }

    try {
        const record = {
            agentId: String(agentId),
            name: agentName,
            team: agentTeam,
            status: status,
            clockedAt: time || '--:--',
            notes: notes,
            editedAt: new Date().toISOString(),
            editedBy: _getAttendanceEditorName(),
            adminEdited: true
        };
        if (typeof window.rtdbSet === 'function' && typeof window.rtdbRef === 'function') {
            await window.rtdbSet(window.rtdbRef(`attendance/${date}/${agentId}`), record);
        }
        if (msg) { msg.textContent = '✓ Saved successfully'; msg.className = 'text-[11px] text-center text-green-400 font-black'; }
        setTimeout(() => {
            ahCloseAttEdit();
            renderDailyAttendance();
        }, 800);
    } catch(e) {
        console.error('Att edit save error:', e);
        if (msg) { msg.textContent = 'Error saving. Check console.'; msg.className = 'text-[11px] text-center text-red-400'; }
    }
};

window.ahCloseAttEdit = function() {
    const panel = document.getElementById('att-edit-panel');
    if (panel) panel.style.display = 'none';
    document.body.style.overflow = '';
};

// ===== MONTHLY ATTENDANCE FUNCTIONS =====

window.ahPopulateMonthSelect = function() {
    const sel = document.getElementById('att-month-select');
    if (!sel) return;
    const baseDate = ahAttParseISODate(ahAttSelectedDate) || new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Guyana' }));
    sel.innerHTML = '';
    for (let i = 0; i < 12; i++) {
        const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
        const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = label;
        sel.appendChild(opt);
    }
    ahAttSyncMonthSelectFromDate();
};

window.ahLoadMonthlyMatrix = async function() {
    const container = document.getElementById('att-monthly-matrix');
    if (!container) return;
    const sel = document.getElementById('att-month-select');
    let monthVal = sel ? sel.value : null;
    if (!monthVal) monthVal = String(ahAttSelectedDate || ahGetTodayISO()).slice(0, 7);
    if (!monthVal) {
        container.innerHTML = '<div class="py-10 text-slate-500 text-center font-bold">Select a month above.</div>';
        return;
    }
    if (sel) sel.value = monthVal;
    ahAttSelectedDate = `${monthVal}-01`;
    if (typeof window.ahSyncAttendancePicker === 'function') window.ahSyncAttendancePicker();

    container.innerHTML = '<div class="py-10 text-blue-400 text-center font-bold text-[10px] uppercase tracking-widest"><i class="fas fa-spinner fa-spin mr-2"></i>Loading Monday–Friday monthly attendance...</div>';

    const [year, month] = monthVal.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const days = [];

    // Monthly attendance is Monday-Friday only. Build dates using local midday
    // so browser timezone conversion cannot move a date to the previous day.
    for (let day = 1; day <= daysInMonth; day++) {
        const local = new Date(year, month - 1, day, 12, 0, 0, 0);
        const dow = local.getDay();
        if (dow >= 1 && dow <= 5) days.push(ahAttDateToISO(local));
    }

    let roster = [];
    try {
        roster = await ahGetActiveRoster();
    } catch (e) {
        roster = (window.allAgentProfiles || []).slice();
    }
    roster = roster.filter(p => {
        const status = String(p.status || '').toLowerCase();
        if (['inactive','quit','fired','deleted','archived'].includes(status)) return false;
        if (ahAttFilterTeam === 'ALL') return true;
        return normalizeTeam(p.team, p.fullName) === ahAttFilterTeam;
    });

    if (roster.length === 0) {
        container.innerHTML = '<div class="py-10 text-slate-500 text-center font-bold">No agents found for this filter.</div>';
        return;
    }

    const allRecs = {};
    if (typeof window.getAttendanceForDate === 'function') {
        const results = await Promise.all(days.map(dt => window.getAttendanceForDate(dt).catch(() => ({}))));
        days.forEach((dt, i) => { allRecs[dt] = results[i] || {}; });
    }

    const monthLabel = new Date(year, month - 1, 1, 12).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const teamLabel = ahAttFilterTeam === 'ALL' ? 'All Teams' : ahAttFilterTeam === 'BB' ? 'Berbice' : ahAttFilterTeam === 'PR' ? 'Providence' : 'Remote (GTM)';

    let html = `<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
            <div class="text-[10px] font-black text-blue-400 uppercase tracking-[0.18em]">Monthly Attendance</div>
            <div class="text-sm font-black text-white mt-1">${ahAttEscape(monthLabel)} <span class="text-slate-500">• Monday–Friday</span></div>
        </div>
        <div class="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[9px] font-black text-slate-400 uppercase tracking-widest">${ahAttEscape(teamLabel)}</div>
    </div>`;

    html += `<div class="mb-2 flex items-center gap-2">
        <button type="button" onclick="ahScrollMonthly(-1)" class="w-9 h-9 shrink-0 rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 transition" title="Scroll left" aria-label="Scroll monthly attendance left"><i class="fas fa-chevron-left"></i></button>
        <div id="att-monthly-top-scroll" class="flex-1 overflow-x-scroll overflow-y-hidden" style="height:16px;scrollbar-gutter:stable;">
            <div id="att-monthly-top-spacer" style="height:1px;width:100%;"></div>
        </div>
        <button type="button" onclick="ahScrollMonthly(1)" class="w-9 h-9 shrink-0 rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:text-white hover:bg-white/10 transition" title="Scroll right" aria-label="Scroll monthly attendance right"><i class="fas fa-chevron-right"></i></button>
    </div>
    <div class="text-[8px] font-black text-slate-600 uppercase tracking-widest mb-2 text-center">Use the arrows or scrollbar to move across the month · Click an agent to view full attendance</div>
    <div id="att-monthly-scroll" class="overflow-x-auto pb-3" style="scrollbar-gutter:stable;"><table class="text-[9px] font-bold min-w-max w-full border-collapse">
        <thead><tr class="sticky top-0 bg-[#0f1420] z-10 border-b border-white/10">
            <th class="py-3 px-3 text-left text-slate-400 font-black uppercase whitespace-nowrap min-w-[170px] sticky left-0 bg-[#0f1420] z-20">Agent</th>`;

    days.forEach(dt => {
        const hp = ahAttHeaderParts(dt);
        html += `<th class="py-2 px-2 text-center min-w-[62px] whitespace-nowrap">
            <div class="text-[8px] font-black text-blue-400 tracking-wider">${hp.weekday}</div>
            <div class="text-[9px] font-black text-slate-300 mt-0.5">${hp.date}</div>
        </th>`;
    });
    html += `<th class="py-2 px-3 text-center text-slate-400 min-w-[62px]">ATT %</th></tr></thead><tbody>`;

    roster.forEach(p => {
        const agentId = String(p.userId || p.ytelId || '');
        let attendedCount = 0;
        let recordedCount = 0;
        const displayName = p.fullName || p.name || 'Unknown';
        const historyId = encodeURIComponent(agentId);
        const historyName = encodeURIComponent(displayName);
        html += `<tr class="border-b border-white/5 hover:bg-white/[0.03] transition">
            <td class="py-2.5 px-3 text-white font-black whitespace-nowrap uppercase text-[10px] sticky left-0 bg-[#111622] z-[5]">
                <button type="button" onclick="ahOpenAgentAttendanceHistory('${historyId}','${historyName}')" class="text-left group" title="View all attendance for ${ahAttEscape(displayName)}">
                    <span class="group-hover:text-cyan-300 transition">${ahAttEscape(displayName)}</span><br>
                    <span class="text-[8px] text-slate-600 group-hover:text-cyan-500 transition">${ahAttEscape(agentId)} · VIEW ALL</span>
                </button>
            </td>`;

        days.forEach(dt => {
            const rec = allRecs[dt] && allRecs[dt][agentId];
            const status = rec && rec.status ? rec.status : '';
            const meta = ahAttStatusMeta(status);
            if (status) {
                recordedCount++;
                if (status === 'Present' || status === 'Late' || status === 'Training') attendedCount++;
            }
            html += `<td class="py-2 px-1 text-center" title="${ahAttEscape(status || 'No attendance record')} • ${dt}">
                <span class="inline-flex min-w-[27px] justify-center px-1.5 py-1 rounded-lg border text-[8px] font-black ${meta.cls}">${meta.short}</span>
            </td>`;
        });

        const pct = recordedCount > 0 ? Math.round((attendedCount / recordedCount) * 100) : null;
        const pctClass = pct === null ? 'text-slate-600' : pct >= 90 ? 'text-green-400' : pct >= 70 ? 'text-yellow-400' : 'text-red-400';
        html += `<td class="py-2 px-3 text-center font-black ${pctClass}">${pct === null ? '—' : pct + '%'}</td></tr>`;
    });

    html += '</tbody></table></div>';
    html += `<div class="flex flex-wrap gap-x-4 gap-y-2 mt-4 text-[8px] font-black uppercase tracking-widest text-slate-500">
        <span class="text-green-400">P = Present</span>
        <span class="text-yellow-400">L = Late</span>
        <span class="text-indigo-400">T = Training</span>
        <span class="text-red-400">A = Absent</span>
        <span class="text-orange-400">PO = Personal Out</span>
        <span class="text-purple-400">V = Vacation</span>
        <span class="text-rose-400">S = Sick</span>
        <span>O = Off</span>
        <span class="text-cyan-400">H = Holiday</span>
        <span>— = No Record</span>
    </div>`;
    container.innerHTML = html;
    requestAnimationFrame(() => { if (typeof window.ahInitMonthlyScroll === 'function') window.ahInitMonthlyScroll(); });
};

async function ahLoadWeeklyMatrix(team) {
    const container = document.getElementById('att-weekly-matrix');
    if (!container) return;

    container.innerHTML = '<div class="py-10 text-blue-400 font-bold uppercase text-[10px] tracking-widest text-center"><i class="fas fa-spinner fa-spin mr-2"></i> Loading Monday–Friday attendance from Firebase...</div>';

    // A weekly report is always the calendar workweek containing the selected
    // attendance date: Monday, Tuesday, Wednesday, Thursday, Friday.
    const days = ahAttGetWorkWeek(ahAttSelectedDate);

    const allRecs = await Promise.all(days.map(dt =>
        typeof window.getAttendanceForDate === 'function'
            ? window.getAttendanceForDate(dt).catch(() => ({}))
            : Promise.resolve({})
    ));

    let roster = [];
    try {
        roster = await ahGetActiveRoster();
    } catch (e) {
        roster = (window.allAgentProfiles || []).slice();
    }

    roster = roster.filter(p => {
        const status = String(p.status || '').toLowerCase();
        if (['inactive','quit','fired','deleted','archived'].includes(status)) return false;
        if (team === 'ALL') return true;
        return normalizeTeam(p.team, p.fullName) === team;
    });

    if (roster.length === 0) {
        container.innerHTML = '<div class="py-10 text-slate-500 font-bold uppercase text-[10px] tracking-widest text-center">No agents found for this team filter.</div>';
        return;
    }

    const first = ahAttParseISODate(days[0]);
    const last = ahAttParseISODate(days[4]);
    const rangeLabel = first && last
        ? `${first.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${last.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
        : `${days[0]} – ${days[4]}`;
    const teamLabel = team === 'ALL' ? 'All Teams' : team === 'BB' ? 'Berbice' : team === 'PR' ? 'Providence' : 'Remote (GTM)';

    let html = `<div class="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
            <div class="text-[10px] font-black text-blue-400 uppercase tracking-[0.18em]">Work Week</div>
            <div class="text-sm font-black text-white mt-1">${ahAttEscape(rangeLabel)} <span class="text-slate-500">• Monday–Friday</span></div>
        </div>
        <div class="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[9px] font-black text-slate-400 uppercase tracking-widest">${ahAttEscape(teamLabel)}</div>
    </div>`;

    html += '<div class="overflow-x-auto"><table class="w-full min-w-[780px] text-left"><thead><tr class="text-[9px] font-black text-slate-500 border-b border-white/10"><th class="p-3 min-w-[190px]">Agent</th>';
    days.forEach(dt => {
        const hp = ahAttHeaderParts(dt);
        html += `<th class="p-2 text-center min-w-[112px]">
            <div class="text-[9px] font-black text-blue-400 tracking-[0.12em]">${hp.weekday}</div>
            <div class="text-[10px] font-black text-slate-300 mt-1">${hp.date}</div>
        </th>`;
    });
    html += '</tr></thead><tbody>';

    roster.forEach(p => {
        const agentId = String(p.userId || p.ytelId || '');
        const displayName = p.fullName || p.name || 'Unknown';
        html += `<tr class="hover:bg-white/[0.03] border-b border-white/5">
            <td class="py-3 px-3 text-[11px] font-black text-white uppercase">
                <button type="button" onclick="ahOpenAgentAttendanceHistory('${encodeURIComponent(agentId)}','${encodeURIComponent(displayName)}')" class="text-left group" title="View full attendance history">
                    <span class="group-hover:text-cyan-300 transition">${ahAttEscape(displayName)}</span><br><span class="text-[8px] text-slate-500 group-hover:text-cyan-500 transition">${ahAttEscape(agentId)} · VIEW ALL</span>
                </button>
            </td>`;

        allRecs.forEach((recs, idx) => {
            const rec = recs && recs[agentId];
            const status = rec && rec.status ? rec.status : '';
            const meta = ahAttStatusMeta(status);
            html += `<td class="py-3 px-1 text-center" title="${ahAttEscape(status || 'No attendance record')} • ${days[idx]}">
                <span class="inline-flex items-center justify-center px-2 py-1 rounded-lg border text-[8px] font-black whitespace-nowrap ${meta.cls}">${status ? meta.label : '—'}</span>
            </td>`;
        });
        html += '</tr>';
    });

    html += '</tbody></table></div>';
    container.innerHTML = html;
}

let ahLastUpdate = 0;
function handleLiveStateUpdate(state) {
    if (!state || !state.agents) return;
    window.agents = state.agents;
    
    const now = Date.now();
    if (now - ahLastUpdate < 1000) return; 
    ahLastUpdate = now;
    
    const coachList = document.getElementById('coach-rep-list');
    const monList = document.getElementById('mon-rep-list');
    if (coachList && monList) {
        const names = window.agents.map(a => a.name).sort();
        const opts = names.map(n => `<option value="${n}">`).join('');
        coachList.innerHTML = opts;
        monList.innerHTML = opts;
    }

    let totalXfers = 0;
    let bbXfers = 0;
    let prXfers = 0;
    let rmXfers = 0;
    let masters12 = 0;
    
    window.agents.forEach(a => {
        const x = Number(a.dailyLeads) || 0;
        totalXfers += x;
        const team = normalizeTeam(a.team, a.name);
        if (team === 'BB') bbXfers += x;
        else if (team === 'PR') prXfers += x;
        else if (team === 'RM') rmXfers += x;
        if (x >= 12) masters12++;
    });
    
    const totalEl = document.getElementById('ah-total-transfers');
    if (totalEl) {
        const goal = 300;
        totalEl.innerHTML = `${totalXfers} <span class="text-lg text-slate-600">/ ${goal}</span>`;
        const percent = Math.min(100, (totalXfers / goal) * 100);
        document.getElementById('ah-goal-progress').style.width = `${percent}%`;
    }
    
    // Update Today's Transfers
    const todayTransfersEl = document.getElementById('ah-total-transfers');
    if (todayTransfersEl) {
        console.log(`[Overview] Today's Transfers: ${totalXfers}`);
    }
    
    // Update 12+ Masters count
    const mastersEl = document.getElementById('ah-master-count');
    if (mastersEl) {
        mastersEl.textContent = masters12;
        console.log(`[Overview] 12+ Masters: ${masters12}`);
    }
    
    // Update Team counts
    const bbCountEl = document.getElementById('ah-bb-count');
    const prCountEl = document.getElementById('ah-pr-count');
    const rmCountEl = document.getElementById('ah-rm-count');
    
    if (bbCountEl) bbCountEl.innerHTML = `${bbXfers} <span class="text-xs text-slate-500">Transfers</span>`;
    if (prCountEl) prCountEl.innerHTML = `${prXfers} <span class="text-xs text-slate-500">Transfers</span>`;
    if (rmCountEl) rmCountEl.innerHTML = `${rmXfers} <span class="text-xs text-slate-500">Transfers</span>`;
    
    // Update Total Agents count from roster
    const roster = window.allAgentProfiles || [];
    const rosterTotalEl = document.getElementById('ah-roster-total');
    if (rosterTotalEl) rosterTotalEl.textContent = roster.length;
    
    // Update Goal display
    const goalCurrentEl = document.getElementById('ah-goal-current');
    if (goalCurrentEl) {
        goalCurrentEl.innerHTML = `${totalXfers} <span class="text-lg text-slate-600">/ 300</span>`;
    }
    
    console.log(`[Overview] Stats updated - Total: ${totalXfers}, BB: ${bbXfers}, PR: ${prXfers}, RM: ${rmXfers}, Masters: ${masters12}`);
    
    // Update Online/Offline grids
    const onlineGrid = document.getElementById('ah-online-grid');
    const offlineGrid = document.getElementById('ah-offline-grid');
    
    if (onlineGrid && offlineGrid) {
        const presence = window.ahOnlinePresences || {};
        const liveAgents = window.agents || [];
        
        const rosterIds = new Set();
        const fullAgentList = roster.map(p => {
            const pId = String(p.userId || '').trim();
            const pName = String(p.fullName || '').trim().toUpperCase();
            rosterIds.add(pId);

            const live = liveAgents.find(a => {
                const aId = String(a.ytelId || '').trim();
                const aName = String(a.name || '').trim().toUpperCase();
                return (aId === pId && aId !== '') || (aName === pName && aName !== '');
            });

            return {
                ...p,
                name: p.fullName,
                ytelId: p.userId,
                dailyLeads: live ? (live.dailyLeads || 0) : 0,
                isOnline: !!presence[pId],
                inRoster: true
            };
        });

        liveAgents.forEach(a => {
            const aId = String(a.ytelId || '').trim();
            if (!rosterIds.has(aId)) {
                fullAgentList.push({
                    name: a.name,
                    ytelId: aId,
                    team: '??',
                    dailyLeads: a.dailyLeads || 0,
                    isOnline: !!presence[aId],
                    inRoster: false
                });
            }
        });

        const onlineAgents = fullAgentList.filter(a => a.isOnline);
        const offlineAgents = fullAgentList.filter(a => !a.isOnline && a.inRoster);
        
        // Update online count
        const onlineCountEl = document.getElementById('ah-online-count');
        if (onlineCountEl) onlineCountEl.textContent = onlineAgents.length;

        onlineGrid.innerHTML = onlineAgents.map(a => {
            const team = normalizeTeam(a.team, a.name);
            const colorClass = ahTeamColors[team] || 'slate-500';
            const status = presence[a.ytelId]?.status || 'Online';
            return `
                <div class="bg-white/5 border border-white/10 rounded-xl p-2 flex items-center gap-2 hover:bg-white/10 transition group cursor-help" title="${status}">
                    <div class="w-1.5 h-1.5 bg-green-500 rounded-full shadow-[0_0_5px_rgba(34,197,94,0.5)]"></div>
                    <div class="flex-1 overflow-hidden">
                        <div class="text-[9px] font-black text-white truncate uppercase">${a.name}</div>
                        <div class="flex justify-between items-center mt-0.5">
                            <div class="text-[7px] font-bold text-${colorClass} uppercase tracking-tighter">${getTeamMeta(team).label}</div>
                            <div class="text-[7px] font-black text-cyan-400 italic">${a.dailyLeads}</div>
                        </div>
                    </div>
                </div>
            `;
        }).join('') || '<div class="col-span-3 py-6 text-center text-[8px] text-slate-600 font-bold uppercase tracking-widest">No agents online</div>';

        offlineGrid.innerHTML = offlineAgents.map(a => {
            const team = normalizeTeam(a.team, a.name);
            const colorClass = ahTeamColors[team] || 'slate-500';
            return `
                <div class="bg-white/5 border border-white/5 opacity-40 rounded-xl p-2 flex items-center gap-2 hover:opacity-100 transition grayscale hover:grayscale-0">
                    <div class="w-1.5 h-1.5 bg-slate-700 rounded-full"></div>
                    <div class="flex-1 overflow-hidden">
                        <div class="text-[9px] font-black text-slate-400 truncate uppercase">${a.name || 'Unknown Agent'}</div>
                        <div class="flex justify-between items-center mt-0.5">
                            <div class="text-[7px] font-bold text-slate-600 uppercase tracking-tighter">${getTeamMeta(team).label}</div>
                            <div class="text-[7px] font-black text-slate-800 uppercase tracking-widest">${a.dailyLeads}</div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    const audienceEl = document.getElementById('ah-broadcast-audience');
    if (audienceEl) {
        const onlineCount = window.agents.filter(a => (window.ahOnlinePresences || {})[a.ytelId]).length;
        audienceEl.innerText = onlineCount;
    }
    
    // Refresh target board if it's the active tab
    if (ahCurrentSubTab === 'targetboard') {
        loadTargetBoard();
    }
}

// Global hook for dashboard loading
document.addEventListener('DOMContentLoaded', () => {
    const userRole = sessionStorage.getItem('bizUserRole');
    const currentAdmin = JSON.parse(sessionStorage.getItem('currentAdmin') || '{}');
    const isAdmin = userRole === 'admin';
    
    if (isAdmin) {
        const adminTabVisible = document.getElementById('tab-adminpanel') && 
                                !document.getElementById('tab-adminpanel').classList.contains('hidden');
        
        if (adminTabVisible || currentTab === 'adminpanel') {
            setTimeout(() => {
                ahInitOverview();
            }, 100);
        }
    }
});

window.ahShowTeamBreakdown = function(team) {
    const detailSect = document.getElementById('ah-sect-team-detail');
    const title = document.getElementById('ah-team-modal-title');
    const icon = document.getElementById('ah-team-modal-icon');
    const list = document.getElementById('ah-team-modal-list');
    
    if (!detailSect || !window.agents) return;

    if (!detailSect.classList.contains('hidden') && detailSect.dataset.currentTeam === team) {
        detailSect.classList.add('hidden');
        return;
    }

    const teamNames = { BB: 'Berbice', PR: 'Providence', RM: 'Remote (GTM)' };
    const teamIcons = { BB: '🦁', PR: '🐆', RM: '🌐' };
    const colorClass = ahTeamColors[team] || 'slate-500';

    title.innerText = `${teamNames[team]} Team`;
    icon.innerText = teamIcons[team];
    icon.className = `w-16 h-16 rounded-[2rem] flex items-center justify-center text-3xl shadow-2xl bg-${colorClass}/20 text-${colorClass}`;
    
    const filtered = window.agents.filter(a => normalizeTeam(a.team, a.name) === team);
    const totalXfers = filtered.reduce((sum, a) => sum + (Number(a.dailyLeads) || 0), 0);
    
    const agentsCount = document.getElementById('ah-team-modal-agents');
    const xfersTotal = document.getElementById('ah-team-modal-xfers');
    const avgDisplay = document.getElementById('ah-team-modal-avg');
    
    if (agentsCount) agentsCount.innerText = filtered.length;
    if (xfersTotal) xfersTotal.innerText = totalXfers;
    if (avgDisplay) avgDisplay.innerText = filtered.length ? (totalXfers / filtered.length).toFixed(1) : '0.0';

    if (list) {
        list.innerHTML = filtered.sort((a,b) => (Number(b.dailyLeads)||0) - (Number(a.dailyLeads)||0)).map(a => `
            <tr class="hover:bg-white/5 transition border-b border-white/5 last:border-0 text-[11px]">
                <td class="py-3">
                    <div class="font-black text-white uppercase">${a.name}</div>
                 </td>
                <td class="py-3">
                    <span class="flex items-center gap-1.5 text-[9px] font-black uppercase text-green-400">
                        <span class="w-1 h-1 rounded-full bg-green-500"></span>
                        Online
                    </span>
                 </td>
                <td class="py-3 text-right">
                    <div class="font-black text-white italic">${a.dailyLeads || 0}</div>
                 </td>
              </tr>
        `).join('') || '<tr><td colspan="3" class="py-10 text-center text-slate-600 font-bold uppercase tracking-widest text-[9px]">No agents found</td></tr>';
    }

    detailSect.classList.remove('hidden');
    if (detailSect) detailSect.dataset.currentTeam = team;
    if (detailSect) detailSect.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.ahCloseTeamDetail = function() {
    const detailSect = document.getElementById('ah-sect-team-detail');
    if (detailSect) detailSect.classList.add('hidden');
};

window.ahEditGoal = function() {
    const newGoal = prompt("Enter new Daily Transfer Goal:", "300");
    if (newGoal) {
        alert("Goal updated locally to " + newGoal);
    }
};

// ==========================================================================
// COACHING NOTES
// ==========================================================================
let ahCoachingSessions = [];

function ahEscapeHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function ahLinesToHtml(text) {
    const safe = ahEscapeHtml(text || '').trim();
    if (!safe) return '<span class="text-slate-500 italic">—</span>';
    const lines = safe.split(/\r?\n/).map(l => l.replace(/^[•\-\*]\s*/, '').trim()).filter(Boolean);
    if (lines.length <= 1) return `<div class="text-[11px] text-slate-300 leading-relaxed">${safe.replace(/\n/g, '<br>')}</div>`;
    return '<ul class="text-[11px] text-slate-300 leading-relaxed list-disc list-inside space-y-1">' +
        lines.map(l => `<li>${l}</li>`).join('') + '</ul>';
}

function ahPopulateRepDatalist(listId) {
    const datalist = document.getElementById(listId);
    if (!datalist) return;
    const agents = (window.agents || window.allAgentProfiles || []).slice();
    const seen = new Set();
    datalist.innerHTML = agents
        .map(a => a.name || a.fullName || '')
        .filter(name => {
            if (!name) return false;
            const key = name.toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        })
        .sort()
        .map(name => `<option value="${ahEscapeHtml(name)}">`)
        .join('');
}

window.ahOpenCoachingInline = function() {
    const cAdmin = JSON.parse(sessionStorage.getItem('currentAdmin') || '{}');
    const form = document.querySelector('#ah-coaching-inline form');
    if (form) form.reset();
    const adminInput = document.getElementById('coach-admin-name');
    if (adminInput) adminInput.value = cAdmin.name || cAdmin.email || 'Admin';
    ahPopulateRepDatalist('coach-rep-list');
    const inline = document.getElementById('ah-coaching-inline');
    inline.classList.remove('hidden');
    inline.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.ahCloseCoachingInline = function() {
    document.getElementById('ah-coaching-inline').classList.add('hidden');
};

window.ahHandleCoachingSubmit = async function(e) {
    e.preventDefault();
    const saveBtn = document.getElementById('coach-save-btn');
    const status = document.getElementById('coach-submit-status');

    const repName = document.getElementById('coach-rep-name').value.trim();
    const adminName = document.getElementById('coach-admin-name').value.trim();
    const discussion = document.getElementById('coach-discussion').value.trim();
    const goal = document.getElementById('coach-goal').value.trim();
    const points = document.getElementById('coach-points').value.trim();
    const advice = document.getElementById('coach-advice').value.trim();
    const outcome = document.getElementById('coach-outcome').value.trim();

    if (!repName || !adminName) {
        status.innerHTML = '<span class="text-red-400">Rep name and admin name are required.</span>';
        return;
    }

    const agent = (window.agents || []).find(a => (a.name || '').toLowerCase() === repName.toLowerCase());
    const repTeam = agent ? normalizeTeam(agent.team, agent.name) : 'PR';

    const sessionData = {
        repName,
        repTeam,
        adminName,
        discussion,
        goal,
        points,
        advice,
        outcome,
        // Backwards-compatible alias used by older render code
        topic: discussion
    };

    saveBtn.disabled = true;
    status.innerHTML = '<span class="text-blue-400">Saving...</span>';

    if (typeof window.saveCoachingSession !== 'function') {
        status.innerHTML = '<span class="text-red-400">❌ Firebase not ready. Please refresh and try again.</span>';
        saveBtn.disabled = false;
        return;
    }

    const res = await window.saveCoachingSession(sessionData);
    if (res && res.success) {
        status.innerHTML = '<span class="text-green-400">✅ Saved to Firebase</span>';
        if (typeof window.writeAdminActivityLog === 'function') {
            window.writeAdminActivityLog('coaching', `Logged coaching note for ${repName}${discussion ? ` on "${discussion}"` : ''}`);
        }
        setTimeout(() => {
            ahCloseCoachingInline();
            saveBtn.disabled = false;
            status.innerHTML = '';
        }, 1200);
    } else {
        const msg = res && res.error ? (res.error.message || res.error) : 'Unknown error';
        status.innerHTML = `<span class="text-red-400">❌ Save failed: ${ahEscapeHtml(String(msg))}</span>`;
        saveBtn.disabled = false;
    }
};

window.coachingInit = function() {
    ahPopulateRepDatalist('coach-rep-list');
    if (window.ahCoachingSubscribed) {
        renderCoachingList(ahCoachingSessions);
        return;
    }
    if (typeof window.listenToCoaching === 'function') {
        window.listenToCoaching((sessions) => {
            ahCoachingSessions = sessions || [];
            renderCoachingList(ahCoachingSessions);
        });
        window.ahCoachingSubscribed = true;
    } else {
        renderCoachingList([]);
    }
};

window.ahFilterCoachingList = function() {
    renderCoachingList(ahCoachingSessions);
};

function renderCoachingList(sessions) {
    const list = document.getElementById('ah-coaching-list');
    if (!list) return;

    const searchEl = document.getElementById('coach-search');
    const teamEl = document.getElementById('coach-team-filter');
    const search = (searchEl ? searchEl.value : '').toLowerCase().trim();
    const team = teamEl ? teamEl.value : 'ALL';

    const filtered = (sessions || []).filter(s => {
        if (search && !(s.repName || '').toLowerCase().includes(search)) return false;
        if (team !== 'ALL' && (s.repTeam || '').toUpperCase() !== team) return false;
        return true;
    });

    if (filtered.length === 0) {
        list.innerHTML = '<div class="py-20 text-center text-slate-500 font-bold uppercase tracking-widest border border-dashed border-white/10 rounded-2xl">No Coaching Notes Recorded Yet</div>';
        return;
    }

    list.innerHTML = filtered.map(s => {
        const colorClass = ahTeamColors[s.repTeam] || 'slate-500';
        const dateStr = s.timestamp ? new Date(s.timestamp).toLocaleString() : '';
        const discussion = s.discussion || s.topic || '';
        return `
            <div class="glass p-6 rounded-2xl border border-white/5 hover:bg-white/5 transition group">
                <div class="flex justify-between items-start mb-4">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-2xl bg-cyan-500/10 flex items-center justify-center text-xl">📝</div>
                        <div>
                            <h4 class="text-sm font-black text-white uppercase tracking-tight">${ahEscapeHtml(s.repName || '')}</h4>
                            <div class="flex flex-wrap gap-2 mt-1 items-center">
                                <span class="px-2 py-0.5 rounded bg-${colorClass}/10 text-${colorClass} text-[8px] font-black uppercase tracking-widest">${ahEscapeHtml(s.repTeam || '')}</span>
                                <span class="text-[9px] text-slate-500 font-bold uppercase tracking-widest">${ahEscapeHtml(dateStr)}</span>
                            </div>
                        </div>
                    </div>
                    <button onclick="ahDeleteSession('coaching_sessions', '${s.id}')" class="text-red-500/30 hover:text-red-500 transition opacity-0 group-hover:opacity-100 p-2" title="Delete"><i class="fas fa-trash"></i></button>
                </div>

                ${discussion ? `<div class="mb-3"><div class="text-[9px] font-black text-cyan-400 uppercase tracking-widest mb-1">💬 Discussion</div><div class="text-[12px] text-white">${ahEscapeHtml(discussion)}</div></div>` : ''}
                ${s.goal ? `<div class="mb-3"><div class="text-[9px] font-black text-pink-400 uppercase tracking-widest mb-1">🌹 Goal</div><div class="text-[12px] text-white">${ahEscapeHtml(s.goal)}</div></div>` : ''}

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 pt-4 border-t border-white/5">
                    <div>
                        <div class="text-[9px] font-black text-yellow-400 uppercase tracking-widest mb-1">✏️ Key Discussion Points</div>
                        ${ahLinesToHtml(s.points)}
                    </div>
                    <div>
                        <div class="text-[9px] font-black text-yellow-400 uppercase tracking-widest mb-1">💡 My Advice</div>
                        ${ahLinesToHtml(s.advice)}
                    </div>
                </div>
                ${s.outcome ? `<div class="mt-4 pt-4 border-t border-white/5">
                    <div class="text-[9px] font-black text-green-400 uppercase tracking-widest mb-1">✅ Outcome</div>
                    ${ahLinesToHtml(s.outcome)}
                </div>` : ''}
                <div class="mt-4 text-[8px] text-slate-600 font-bold uppercase tracking-widest text-right">Coached by ${ahEscapeHtml(s.adminName || '')}</div>
            </div>
        `;
    }).join('');
}

// ==========================================================================
// LIVE MONITORING
// ==========================================================================
let ahMonitoringSessions = [];

window.ahOpenMonitoringInline = function() {
    const cAdmin = JSON.parse(sessionStorage.getItem('currentAdmin') || '{}');
    const form = document.querySelector('#ah-monitoring-inline form');
    if (form) form.reset();
    const adminInput = document.getElementById('mon-admin-name');
    if (adminInput) adminInput.value = cAdmin.name || cAdmin.email || 'Admin';
    ahPopulateRepDatalist('mon-rep-list');
    const inline = document.getElementById('ah-monitoring-inline');
    inline.classList.remove('hidden');
    inline.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

window.ahCloseMonitoringInline = function() {
    document.getElementById('ah-monitoring-inline').classList.add('hidden');
};

window.ahHandleMonitoringSubmit = async function(e) {
    e.preventDefault();
    const saveBtn = document.getElementById('mon-save-btn');
    const status = document.getElementById('mon-submit-status');

    const repName = document.getElementById('mon-rep-name').value.trim();
    const adminName = document.getElementById('mon-admin-name').value.trim();
    const dialBehavior = document.getElementById('mon-dial-behavior').value.trim();
    const voiceTone = document.getElementById('mon-voice-tone').value.trim();
    const scriptEngagement = document.getElementById('mon-script-engagement').value.trim();
    const objectionHandling = document.getElementById('mon-objection-handling').value.trim();
    const points = document.getElementById('mon-coaching-pts').value.trim();

    if (!repName || !adminName) {
        status.innerHTML = '<span class="text-red-400">Rep name and admin name are required.</span>';
        return;
    }

    const agent = (window.agents || []).find(a => (a.name || '').toLowerCase() === repName.toLowerCase());
    const repTeam = agent ? normalizeTeam(agent.team, agent.name) : 'PR';

    const sessionData = {
        repName,
        repTeam,
        adminName,
        dialBehavior,
        voiceTone,
        scriptEngagement,
        objectionHandling,
        points
    };

    saveBtn.disabled = true;
    status.innerHTML = '<span class="text-blue-400">Saving...</span>';

    if (typeof window.saveMonitoringSession !== 'function') {
        status.innerHTML = '<span class="text-red-400">❌ Firebase not ready. Please refresh and try again.</span>';
        saveBtn.disabled = false;
        return;
    }

    const res = await window.saveMonitoringSession(sessionData);
    if (res && res.success) {
        status.innerHTML = '<span class="text-green-400">✅ Saved to Firebase</span>';
        if (typeof window.writeAdminActivityLog === 'function') {
            window.writeAdminActivityLog('monitoring', `Logged monitoring session for ${repName}`);
        }
        setTimeout(() => {
            ahCloseMonitoringInline();
            saveBtn.disabled = false;
            status.innerHTML = '';
        }, 1200);
    } else {
        const msg = res && res.error ? (res.error.message || res.error) : 'Unknown error';
        status.innerHTML = `<span class="text-red-400">❌ Save failed: ${ahEscapeHtml(String(msg))}</span>`;
        saveBtn.disabled = false;
    }
};

window.monitoringInit = function() {
    ahPopulateRepDatalist('mon-rep-list');
    if (window.ahMonitoringSubscribed) {
        renderMonitoringList(ahMonitoringSessions);
        return;
    }
    if (typeof window.listenToMonitoring === 'function') {
        window.listenToMonitoring((sessions) => {
            ahMonitoringSessions = sessions || [];
            renderMonitoringList(ahMonitoringSessions);
        });
        window.ahMonitoringSubscribed = true;
    } else {
        renderMonitoringList([]);
    }
};

window.ahFilterMonitoringList = function() {
    renderMonitoringList(ahMonitoringSessions);
};

function renderMonitoringList(sessions) {
    const list = document.getElementById('ah-monitoring-list');
    if (!list) return;

    const searchEl = document.getElementById('mon-search');
    const teamEl = document.getElementById('mon-team-filter');
    const search = (searchEl ? searchEl.value : '').toLowerCase().trim();
    const team = teamEl ? teamEl.value : 'ALL';

    const filtered = (sessions || []).filter(s => {
        if (search && !(s.repName || '').toLowerCase().includes(search)) return false;
        if (team !== 'ALL' && (s.repTeam || '').toUpperCase() !== team) return false;
        return true;
    });

    if (filtered.length === 0) {
        list.innerHTML = '<div class="py-20 text-center text-slate-500 font-bold uppercase tracking-widest border border-dashed border-white/10 rounded-2xl">No Monitoring Sessions Recorded Yet</div>';
        return;
    }

    list.innerHTML = filtered.map(s => {
        const colorClass = ahTeamColors[s.repTeam] || 'slate-500';
        const dateStr = s.timestamp ? new Date(s.timestamp).toLocaleString() : '';
        return `
            <div class="glass p-6 rounded-2xl border border-white/5 hover:bg-white/5 transition group">
                <div class="flex justify-between items-start mb-4">
                    <div class="flex items-center gap-4">
                        <div class="w-12 h-12 rounded-2xl bg-purple-500/10 flex items-center justify-center text-xl">🎧</div>
                        <div>
                            <h4 class="text-sm font-black text-white uppercase tracking-tight">${ahEscapeHtml(s.repName || '')}</h4>
                            <div class="flex flex-wrap gap-2 mt-1 items-center">
                                <span class="px-2 py-0.5 rounded bg-${colorClass}/10 text-${colorClass} text-[8px] font-black uppercase tracking-widest">${ahEscapeHtml(s.repTeam || '')}</span>
                                <span class="text-[9px] text-slate-500 font-bold uppercase tracking-widest">${ahEscapeHtml(dateStr)}</span>
                            </div>
                        </div>
                    </div>
                    <button onclick="ahDeleteSession('monitoring_sessions', '${s.id}')" class="text-red-500/30 hover:text-red-500 transition opacity-0 group-hover:opacity-100 p-2" title="Delete"><i class="fas fa-trash"></i></button>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2 pt-4 border-t border-white/5">
                    <div>
                        <div class="text-[9px] font-black text-pink-400 uppercase tracking-widest mb-1">📞 Dial Behavior</div>
                        ${ahLinesToHtml(s.dialBehavior)}
                    </div>
                    <div>
                        <div class="text-[9px] font-black text-yellow-400 uppercase tracking-widest mb-1">🎙 Voice, Energy & Tone</div>
                        ${ahLinesToHtml(s.voiceTone)}
                    </div>
                    <div>
                        <div class="text-[9px] font-black text-cyan-400 uppercase tracking-widest mb-1">📜 Script & Engagement</div>
                        ${ahLinesToHtml(s.scriptEngagement)}
                    </div>
                    <div>
                        <div class="text-[9px] font-black text-purple-400 uppercase tracking-widest mb-1">💬 Objection / Rebuttal Handling</div>
                        ${ahLinesToHtml(s.objectionHandling)}
                    </div>
                </div>

                ${s.points ? `<div class="mt-4 pt-4 border-t border-white/5">
                    <div class="text-[9px] font-black text-yellow-400 uppercase tracking-widest mb-1">⭐ Coaching Points</div>
                    ${ahLinesToHtml(s.points)}
                </div>` : ''}

                <div class="mt-4 text-[8px] text-slate-600 font-bold uppercase tracking-widest text-right">Logged by ${ahEscapeHtml(s.adminName || '')}</div>
            </div>
        `;
    }).join('');
}

// ADMIN TOOLS LOGIC
let ahtCurrentSubTab = 'resources';

window.switchAhToolsSubTab = function(sub) {
    const subs = ['resources', 'logs', 'users', 'performance'];
    subs.forEach(s => {
        const sect = document.getElementById('aht-sect-' + s);
        const tab = document.getElementById('aht-tab-' + s);
        if (sect) sect.classList.add('hidden');
        if (tab) {
            tab.classList.remove('active', 'bg-cyan-500', 'text-white', 'shadow-lg', 'shadow-cyan-900/40');
            tab.classList.add('text-slate-400');
        }
    });

    const activeSect = document.getElementById('aht-sect-' + sub);
    const activeTab = document.getElementById('aht-tab-' + sub);

    const cAdmin = JSON.parse(sessionStorage.getItem('currentAdmin') || '{}');
    const permissions = getAdminPermissions(cAdmin.email);
    
    if (sub === 'users' && !permissions.canSeeSuper) {
        switchAhToolsSubTab('resources');
        return;
    }

    if (activeSect) activeSect.classList.remove('hidden');
    if (activeTab) {
        activeTab.classList.remove('text-slate-400');
        activeTab.classList.add('active');
    }

    if (sub === 'logs') {
        if (typeof window.listenToActivityLogs === 'function') {
            window.listenToActivityLogs(renderAhLogs);
        } else {
            const logs = JSON.parse(localStorage.getItem('biz_activity_logs_v1') || '[]');
            renderAhLogs(logs);
        }
    }
    if (sub === 'users') ahToolsLoadUsers();
    if (sub === 'performance') ahToolsLoadPerformance();
};

function ahAdminToolsInit() {
    const cAdmin = JSON.parse(sessionStorage.getItem('currentAdmin') || '{}');
    const permissions = getAdminPermissions(cAdmin.email);
    
    if (typeof window.ahPruneOldReports === 'function') {
        window.ahPruneOldReports();
    }

    const userTabBtn = document.getElementById('aht-tab-users');
    if (userTabBtn) {
        if (permissions.canSeeSuper) userTabBtn.classList.remove('hidden');
        else userTabBtn.classList.add('hidden');
    }
    
    switchAhToolsSubTab('resources');
}

function renderAhLogs(logs) {
    const container = document.getElementById('ah-activity-logs');
    if (!container) return;

    if (logs.length === 0) {
        container.innerHTML = '<div class="py-20 text-center text-slate-600 font-bold uppercase text-[10px] tracking-widest">Audit trail is currently empty</div>';
        return;
    }

    window.ahCurrentLogs = logs; 
    container.innerHTML = logs.slice(0, 100).map((log, idx) => {
        const date = new Date(log.timestamp);
        const timeStr = date.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' });
        const dateStr = date.toLocaleDateString('en-US', { month:'short', day:'numeric' });
        
        let actionClass = 'text-slate-400';
        if (log.action === 'login') actionClass = 'text-green-400';
        if (log.action === 'logout') actionClass = 'text-yellow-400';
        if (log.action === 'login_failed') actionClass = 'text-red-400';
        
        return `
            <div class="p-4 hover:bg-white/5 transition flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 last:border-0 group">
                <div class="flex items-center gap-4">
                    <div class="text-[9px] font-black text-slate-500 w-12 text-right flex-shrink-0">${timeStr}<br>${dateStr}</div>
                    <div>
                        <div class="text-[11px] font-black text-white uppercase group-hover:text-cyan-400 transition-colors">${log.name || log.email || 'Unknown'}</div>
                        <div class="text-[9px] ${actionClass} font-bold uppercase tracking-widest mt-0.5">${(log.action || '').replace(/_/g, ' ')}</div>
                    </div>
                </div>
                <div class="text-[10px] text-slate-300 bg-black/40 px-3 py-2 rounded-xl border border-white/5 max-w-md whitespace-normal leading-relaxed">${log.details || ''}</div>
            </div>
        `;
    }).join('');
}

window.ahShowLogDetail = function(id) {
    const modal = document.getElementById('ah-log-detail-modal');
    if (!modal || !window.ahCurrentLogs) return;

    const log = window.ahCurrentLogs.find(l => (l.id === id || window.ahCurrentLogs.indexOf(l) == id));
    if (!log) return;

    const date = new Date(log.timestamp);
    
    document.getElementById('ah-log-modal-id').textContent = `Log ID: ${id.length > 10 ? id.substring(0,8) + '...' : id}`;
    document.getElementById('ah-log-modal-name').textContent = log.name || log.email || 'Unknown';
    document.getElementById('ah-log-modal-role').textContent = log.role || 'Admin';
    document.getElementById('ah-log-modal-time').textContent = date.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit', second:'2-digit' });
    document.getElementById('ah-log-modal-date').textContent = date.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' });
    document.getElementById('ah-log-modal-action').textContent = (log.action || '').replace(/_/g, ' ');

    let detailsStr = log.details || 'No additional data';
    if (typeof log.details === 'object') {
        detailsStr = JSON.stringify(log.details, null, 2);
    }
    document.getElementById('ah-log-modal-details').textContent = detailsStr;

    modal.classList.remove('hidden');
};

window.ahCloseLogModal = function() {
    const modal = document.getElementById('ah-log-detail-modal');
    if (modal) modal.classList.add('hidden');
};

function ahToolsLoadUsers() {
    const list = document.getElementById('ah-admins-list');
    if (!list) return;

    const admins = JSON.parse(localStorage.getItem('biz_admins_list_v1') || '{}');
    const adminArray = Object.values(admins).filter(a => a && a.email);

    if (adminArray.length === 0) {
        list.innerHTML = '<div class="py-10 text-center text-slate-600 font-bold uppercase text-[9px] tracking-widest">No regular administrators found</div>';
        return;
    }

    list.innerHTML = adminArray.map(admin => `
        <div class="bg-white/5 border border-white/5 p-4 rounded-2xl flex justify-between items-center group">
            <div>
                <div class="text-[11px] font-black text-white uppercase">${admin.name}</div>
                <div class="text-[9px] text-slate-500 font-bold">${admin.email}</div>
                <div class="mt-2 text-[7px] font-black uppercase tracking-widest ${admin.role === 'super_admin' ? 'text-yellow-500' : 'text-cyan-400'}">${admin.role ? admin.role.replace('_', ' ') : 'admin'}</div>
            </div>
            <button onclick="ahRemoveAdmin('${admin.email}')" class="text-red-500/20 group-hover:text-red-500 transition p-2"><i class="fas fa-user-minus"></i></button>
        </div>
    `).join('');
}

window.ahAddNewAdmin = async function(e) {
    e.preventDefault();
    const name = document.getElementById('aht-new-name').value;
    const email = document.getElementById('aht-new-id').value;
    const pass = document.getElementById('aht-new-pass').value;
    const role = document.getElementById('aht-new-role').value;
    const status = document.getElementById('aht-add-status');

    if (typeof window.addNewAdmin === 'function') {
        const res = await window.addNewAdmin(email, pass, name, role);
        if (res.success) {
            status.innerHTML = '<span class="text-green-400">✅ Authorized successfully</span>';
            e.target.reset();
            ahToolsLoadUsers();
            setTimeout(() => status.innerHTML = '', 3000);
        } else {
            status.innerHTML = `<span class="text-red-400">❌ ${res.error}</span>`;
        }
    }
};

window.ahRemoveAdmin = async function(email) {
    if (!confirm(`Revoke all privileges for ${email}?`)) return;
    if (typeof window.removeAdmin === 'function') {
        const res = await window.removeAdmin(email);
        if (res.success) ahToolsLoadUsers();
        else alert(res.error);
    }
};

// ===== USER MANAGEMENT (sa-sect-usermgmt) =====

window.superLoadAdmins = function() {
    const container = document.getElementById('super-admins-list');
    if (!container) return;
    const allAdmins = Object.values(JSON.parse(localStorage.getItem('biz_admins_list_v1') || '{}'));
    if (allAdmins.length === 0) {
        container.innerHTML = '<div class="py-6 text-center text-slate-500 text-[10px] font-bold uppercase tracking-widest">No admins configured yet.</div>';
        return;
    }
    container.innerHTML = allAdmins.map(a => `
        <div class="flex items-center justify-between py-3 px-4 bg-white/5 rounded-xl border border-white/10">
            <div>
                <div class="text-white font-black text-[12px]">${a.name || a.email}</div>
                <div class="text-slate-500 text-[9px] font-bold uppercase tracking-widest">${a.email} · <span class="${a.role === 'super_admin' ? 'text-yellow-400' : 'text-cyan-400'}">${(a.role || 'admin').replace('_', ' ')}</span></div>
            </div>
            <button onclick="superRemoveAdminUser('${a.email}')" class="text-[9px] font-black text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 px-3 py-1.5 rounded-lg transition">Remove</button>
        </div>
    `).join('');
};

window.superAddNewAdmin = async function() {
    const email = (document.getElementById('super-new-admin-email').value || '').trim();
    const name = (document.getElementById('super-new-admin-name').value || '').trim();
    const password = (document.getElementById('super-new-admin-password').value || '').trim();
    if (!email || !name || !password) { alert('All fields are required.'); return; }
    if (typeof window.addNewAdmin === 'function') {
        const res = await window.addNewAdmin(email, password, name, 'admin');
        if (res.success) {
            document.getElementById('super-new-admin-email').value = '';
            document.getElementById('super-new-admin-name').value = '';
            document.getElementById('super-new-admin-password').value = '';
            superLoadAdmins();
        } else { alert('Error: ' + res.error); }
    }
};

window.superRemoveAdminUser = async function(email) {
    if (!confirm('Remove admin: ' + email + '?')) return;
    if (typeof window.removeAdmin === 'function') {
        const res = await window.removeAdmin(email);
        if (res.success) superLoadAdmins();
        else alert(res.error);
    }
};

window.ahDeleteSession = async function(coll, id) {
    if (!confirm("Are you sure you want to delete this record?")) return;
    await window.deleteSession(coll, id);
};

// Ensure init runs when tab switches
window.switchTab = (function(orig) {
    return function(tab) {
        if (tab === 'adminpanel') setTimeout(ahAdminToolsInit, 100);
        return orig.apply(this, arguments);
    };
})(window.switchTab || function(){});

window.ahToolsLoadPerformance = function() {
    const tbody = document.getElementById('ah-performance-table-body');
    const empty = document.getElementById('ah-perf-empty');
    if (!tbody) return;

    if (typeof window.listenForAgentReports === 'function') {
        window.listenForAgentReports(reports => {
            if (!reports || !reports.length) {
                if(empty) empty.classList.remove('hidden');
                tbody.innerHTML = '';
                return;
            }
            if(empty) empty.classList.add('hidden');

            const now = new Date();
            const day = now.getDay(); 
            const diff = now.getDate() - day + (day === 0 ? -6 : 1); 
            const monday = new Date(now.setDate(diff));
            monday.setHours(0,0,0,0);
            
            const sunday = new Date(monday);
            sunday.setDate(monday.getDate() + 6);
            sunday.setHours(23,59,59,999);

            const rangeEl = document.getElementById('ah-perf-range');
            if(rangeEl) rangeEl.textContent = `Tracking: ${monday.toLocaleDateString()} — ${sunday.toLocaleDateString()}`;

            const thisWeekReports = reports.filter(r => {
                const rd = getReportActualDate(r);
                return rd >= monday && rd <= sunday;
            });

            const matrix = {}; 
            const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

            thisWeekReports.forEach(r => {
                const reportDay = days[getReportActualDate(r).getDay()];
                (r.data || []).forEach(a => {
                    const name = a.agentName || a.name || a['Agent Name'];
                    if (!name) return;
                    const rawName = a.rawName || name;
                    // Skip PH training accounts
                    if (/^PH(?![A-Za-z])/i.test(rawName)) return;
                    const teamLabel = a.team === 'RM' ? 'GTM' : (a.team || '—');
                    if (!matrix[name]) {
                        matrix[name] = { team: teamLabel, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, total: 0 };
                    }
                    const statusVal = String(a.status || a.currentStatus || a['Current Status'] || a.currentstatus || '').toUpperCase().trim();
                    const xferCount = statusVal === 'XFER' ? 1 : (Number(a.dailyLeads) || 0);
                    matrix[name][reportDay] = (matrix[name][reportDay] || 0) + xferCount;
                    matrix[name].total += xferCount;
                });
            });

            const sorted = Object.keys(matrix).sort((a,b) => matrix[b].total - matrix[a].total);
            tbody.innerHTML = sorted.map(name => {
                const m = matrix[name];
                return `
                    <tr class="hover:bg-white/5 transition-colors group border-b border-white/5 last:border-0">
                        <td class="py-4 px-2">
                            <div class="text-[11px] font-black text-white uppercase group-hover:text-cyan-400 transition-colors">${name}</div>
                        </td>
                        <td class="py-4 px-2">
                            <span class="text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${m.team==='BB'?'bg-purple-500/10 text-purple-400 border border-purple-500/20':'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'}">${m.team}</span>
                        </td>
                        <td class="py-4 px-2 text-center text-[10px] font-bold ${m.Mon>0?'text-white':'text-slate-700'}">${m.Mon || '—'}</td>
                        <td class="py-4 px-2 text-center text-[10px] font-bold ${m.Tue>0?'text-white':'text-slate-700'}">${m.Tue || '—'}</td>
                        <td class="py-4 px-2 text-center text-[10px] font-bold ${m.Wed>0?'text-white':'text-slate-700'}">${m.Wed || '—'}</td>
                        <td class="py-4 px-2 text-center text-[10px] font-bold ${m.Thu>0?'text-white':'text-slate-700'}">${m.Thu || '—'}</td>
                        <td class="py-4 px-2 text-center text-[10px] font-bold ${m.Fri>0?'text-white':'text-slate-700'}">${m.Fri || '—'}</td>
                        <td class="py-4 px-2 text-center text-[10px] font-bold ${m.Sat>0?'text-white':'text-slate-700'}">${m.Sat || '—'}</td>
                        <td class="py-4 px-2 text-right">
                            <span class="text-sm font-black text-cyan-400 italic">${m.total}</span>
                         </td>
                      </tr>
                `;
            }).join('');
        });
    }
};

window.ahSyncRosterFromSheet = async function() {
    // Now reads from Firebase RTDB (no Google Sheets)
    if (!window.rtdbRef || !window.rtdbGet) {
        console.warn('[AdminHub] RTDB helpers not ready');
        return;
    }
    try {
        const snap = await window.rtdbGet(window.rtdbRef('biz_master_roster'));
        let roster = snap.val() || [];
        if (!Array.isArray(roster)) roster = Object.values(roster);
        roster = roster.filter(a => a && a.fullName && a.userId && a.status !== 'Inactive');

        if (roster.length > 0) {
            console.log('[AdminHub] Roster synced from RTDB:', roster.length, 'agents');
            window.allAgentProfiles = roster;
            localStorage.setItem('biz_master_roster', JSON.stringify(roster));

            if (window.ahCurrentSubTab === 'overview' || !window.ahCurrentSubTab) {
                handleLiveStateUpdate({ agents: window.agents || [] });
            }
            if (window.ahCurrentSubTab === 'attendance') renderDailyAttendance();
            if (window.ahCurrentSubTab === 'zero' && ahZeroPerfInitialized) ahInitZeroPerfLazy();
            if (window.ahCurrentSubTab === 'performance') {
                buildAvailableWeeks();
                populateWeekDropdown();
                loadWeeklyDataForWeek(ahSelectedWeek);
            }
            if (window.ahCurrentSubTab === 'targetboard') loadTargetBoard();
        }
    } catch (e) {
        console.error('[AdminHub] RTDB roster sync failed:', e);
    }
};

// ============================================================================
// 🔐 SECRET REBUTTAL INTEL — Admin 0000 Only (5-tap unlock on REBUTTALS button)
// ============================================================================
// Nothing above is changed. This block ONLY adds a tap-counter on the
// REBUTTALS nav button. When admin 0000 taps it 5× within 2 seconds, a
// read-only modal renders the same rebuttal usage data that full admins see.
// No other permissions are unlocked. RESTRICTED_ADMIN_IDS is untouched.
// ============================================================================

(function init0000RebuttalTap() {
    // Wait until the DOM is ready
    function attach() {
        const currentAdmin = JSON.parse(sessionStorage.getItem('currentAdmin') || '{}');
        const adminEmail = String(currentAdmin.email || '').toLowerCase();

        // Only wire up for 0000
        if (adminEmail !== '0000') return;

        // The REBUTTALS tab button — try common id patterns used in BIZ dashboards
        const btn = document.querySelector('[onclick*="rebuttals"], [data-tab="rebuttals"], #nav-rebuttals, .rebuttals-tab-btn')
                 || Array.from(document.querySelectorAll('button, a')).find(el =>
                        /rebuttal/i.test(el.textContent) && !el.id?.includes('ah-tab'));

        if (!btn) {
            // Retry once more after a short delay (tab may not be painted yet)
            setTimeout(attach, 1500);
            return;
        }

        if (btn._0000TapAttached) return; // idempotent
        btn._0000TapAttached = true;

        let tapCount = 0;
        let tapTimer = null;

        btn.addEventListener('click', function handleSecretTap(e) {
            tapCount++;

            if (tapTimer) clearTimeout(tapTimer);
            tapTimer = setTimeout(() => { tapCount = 0; }, 2000); // reset after 2 s

            if (tapCount >= 5) {
                tapCount = 0;
                clearTimeout(tapTimer);
                show0000RebuttalModal();
            }
        }, true); // capture phase so it fires even if propagation is stopped
    }

    // Attach right away if DOM ready, otherwise wait
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', attach);
    } else {
        attach();
    }

    // Also re-attach whenever the admin hub panel is shown (tab switches)
    const _origSwitchTab = window.switchTab;
    window.switchTab = function(tab) {
        const result = _origSwitchTab ? _origSwitchTab.apply(this, arguments) : undefined;
        if (tab === 'adminpanel' || tab === 'rebuttals') setTimeout(attach, 300);
        return result;
    };
})();

// ---------------------------------------------------------------------------
// Build & show the modal for admin 0000
// ---------------------------------------------------------------------------
function show0000RebuttalModal() {
    // Remove any stale instance
    const old = document.getElementById('_0000-rebuttal-modal');
    if (old) old.remove();

    const modal = document.createElement('div');
    modal.id = '_0000-rebuttal-modal';
    modal.style.cssText = [
        'position:fixed', 'inset:0', 'z-index:99999',
        'display:flex', 'align-items:center', 'justify-content:center',
        'background:rgba(0,0,0,0.85)', 'backdrop-filter:blur(6px)',
        'padding:16px'
    ].join(';');

    modal.innerHTML = `
        <div style="background:#0d1117;border:1px solid rgba(0,255,255,0.15);border-radius:18px;
                    width:100%;max-width:640px;max-height:90vh;overflow-y:auto;
                    box-shadow:0 0 40px rgba(0,255,255,0.08);font-family:'Poppins',sans-serif;">

            <!-- Header -->
            <div style="display:flex;align-items:center;justify-content:space-between;
                        padding:18px 20px 14px;border-bottom:1px solid rgba(255,255,255,0.06);">
                <div>
                    <div style="font-size:11px;font-weight:900;text-transform:uppercase;
                                letter-spacing:.2em;color:rgba(0,255,255,0.6);margin-bottom:3px;">
                        🔐 Rebuttal Usage — Read Only
                    </div>
                    <div style="font-size:9px;font-weight:700;text-transform:uppercase;
                                letter-spacing:.15em;color:#374151;">
                        Agent Activity · Views vs. Used on Call
                    </div>
                </div>
                <button onclick="document.getElementById('_0000-rebuttal-modal').remove()"
                        style="background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);
                               color:#9ca3af;border-radius:10px;padding:6px 12px;font-size:11px;
                               font-weight:900;cursor:pointer;letter-spacing:.05em;">✕ CLOSE</button>
            </div>

            <!-- Body -->
            <div id="_0000-modal-body" style="padding:20px;">
                <div style="text-align:center;color:#4b5563;font-size:10px;
                            font-weight:700;text-transform:uppercase;letter-spacing:.15em;padding:24px 0;">
                    <span style="display:inline-block;animation:spin 1s linear infinite;">⟳</span>&nbsp; Loading rebuttal data…
                </div>
            </div>
        </div>
        <style>
            @keyframes spin { to { transform: rotate(360deg); } }
        </style>
    `;

    document.body.appendChild(modal);

    // Close on backdrop click
    modal.addEventListener('click', function(e) {
        if (e.target === modal) modal.remove();
    });

    // Fetch and render data
    _0000RenderRebuttalData();
}

function _0000RenderRebuttalData() {
    const body = document.getElementById('_0000-modal-body');
    if (!body) return;

    // Subscribe to live data (same path full admins use)
    if (typeof window.listenToRebuttalUsage === 'function') {
        window.listenToRebuttalUsage(function(usage) {
            _0000DrawRebuttal(usage || []);
        });
    } else if (window._ahRebuttalUsage) {
        _0000DrawRebuttal(window._ahRebuttalUsage);
    } else {
        body.innerHTML = `
            <div style="text-align:center;color:#ef4444;font-size:10px;font-weight:700;
                        text-transform:uppercase;letter-spacing:.15em;padding:24px 0;">
                Rebuttal usage data not available yet.<br>
                <span style="color:#4b5563;">Data loads once agents start using rebuttals.</span>
            </div>`;
    }
}

function _0000DrawRebuttal(usage) {
    const body = document.getElementById('_0000-modal-body');
    if (!body) return;

    // ── 1. Per-rebuttal summary ──────────────────────────────────────────
    const perRebuttal = {};
    usage.forEach(u => {
        const t = u.rebuttalTitle || 'Untitled';
        if (!perRebuttal[t]) perRebuttal[t] = { views: 0, uses: 0 };
        if (u.eventType === 'use') perRebuttal[t].uses++;
        else perRebuttal[t].views++;
    });
    const sortedR = Object.entries(perRebuttal)
        .sort((a, b) => (b[1].uses - a[1].uses) || (b[1].views - a[1].views));

    // ── 2. Per-agent summary ─────────────────────────────────────────────
    const agentMap = new Map();
    function agentKey(u) {
        const id = String(u.agentId || '').trim();
        return id ? 'id:' + id : 'name:' + String(u.agentName || 'Unknown').trim().toUpperCase();
    }
    usage.forEach(u => {
        const key = agentKey(u);
        if (!agentMap.has(key)) {
            agentMap.set(key, {
                name: u.agentName || 'Unknown',
                team: u.team || '',
                views: 0, uses: 0,
                perRebuttal: {},
                lastAt: 0
            });
        }
        const a = agentMap.get(key);
        if (u.timestamp > a.lastAt) {
            a.lastAt = u.timestamp;
            if (u.agentName) a.name = u.agentName;
            if (u.team) a.team = u.team;
        }
        const t = u.rebuttalTitle || 'Untitled';
        if (!a.perRebuttal[t]) a.perRebuttal[t] = { views: 0, uses: 0 };
        if (u.eventType === 'use') { a.uses++; a.perRebuttal[t].uses++; }
        else { a.views++; a.perRebuttal[t].views++; }
    });

    const agents = Array.from(agentMap.values())
        .sort((a, b) => (b.uses + b.views) - (a.uses + a.views) || a.name.localeCompare(b.name));

    // ── Helper: css-safe escaping ────────────────────────────────────────
    function esc(s) {
        return String(s || '').replace(/[&<>]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[m]||m));
    }
    function rateColor(rate, total) {
        if (total === 0) return '#6b7280';
        if (rate >= 50) return '#34d399';
        if (rate >= 20) return '#fbbf24';
        return '#f87171';
    }

    // ── Build HTML ───────────────────────────────────────────────────────
    let html = '';

    // Section A: Rebuttal table
    html += `
        <div style="margin-bottom:24px;">
            <div style="font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:.2em;
                        color:rgba(0,255,255,0.5);margin-bottom:12px;">📊 Rebuttal Activity</div>`;

    if (sortedR.length === 0) {
        html += `<div style="text-align:center;color:#4b5563;font-size:10px;font-weight:700;
                             text-transform:uppercase;letter-spacing:.12em;padding:20px 0;">
                    No rebuttal events recorded yet</div>`;
    } else {
        html += `<table style="width:100%;border-collapse:collapse;font-size:11px;">
            <thead><tr style="font-size:8px;font-weight:900;text-transform:uppercase;
                              letter-spacing:.15em;color:#4b5563;border-bottom:1px solid rgba(255,255,255,0.06);">
                <th style="padding:8px 6px;text-align:left;">Rebuttal</th>
                <th style="padding:8px 6px;text-align:center;">Views</th>
                <th style="padding:8px 6px;text-align:center;">Used</th>
                <th style="padding:8px 6px;text-align:center;">Use Rate</th>
            <tr></thead>
            <tbody>`;
        sortedR.forEach(([title, c]) => {
            const total = c.views + c.uses;
            const rate = total > 0 ? Math.round((c.uses / total) * 100) : 0;
            const col = rateColor(rate, total);
            html += `<tr style="border-bottom:1px solid rgba(255,255,255,0.04);">
                <td style="padding:8px 6px;font-weight:700;color:#f9fafb;">${esc(title)}</td>
                <td style="padding:8px 6px;text-align:center;color:#9ca3af;font-weight:700;">${c.views}</td>
                <td style="padding:8px 6px;text-align:center;color:#34d399;font-weight:900;">${c.uses}</td>
                <td style="padding:8px 6px;text-align:center;font-weight:900;color:${col};">${total > 0 ? rate + '%' : '—'}</td>
            </tr>`;
        });
        html += `</tbody></table>`;
    }
    html += `</div>`;

    // Section B: Agent breakdown
    html += `
        <div style="border-top:1px solid rgba(255,255,255,0.06);padding-top:20px;margin-top:4px;">
            <div style="font-size:9px;font-weight:900;text-transform:uppercase;letter-spacing:.2em;
                        color:rgba(0,255,255,0.5);margin-bottom:12px;">👥 Agent Breakdown</div>`;

    if (agents.length === 0) {
        html += `<div style="text-align:center;color:#4b5563;font-size:10px;font-weight:700;
                             text-transform:uppercase;letter-spacing:.12em;padding:20px 0;">
                    No agent activity yet</div>`;
    } else {
        // Unique id prefix for toggle targets in this render
        const _modalRId = '_0000ra_' + Date.now();
        agents.forEach((a, idx) => {
            const total = a.views + a.uses;
            const rate = total > 0 ? Math.round((a.uses / total) * 100) : 0;
            const col = rateColor(rate, total);
            const lastSeen = a.lastAt
                ? new Date(a.lastAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                : '—';

            // Per-rebuttal rows for this agent
            const rRows = Object.entries(a.perRebuttal)
                .sort((x, y) => (y[1].uses + y[1].views) - (x[1].uses + x[1].views));

            const detailId = `${_modalRId}_${idx}`;
            const hasDetail = rRows.length > 0;

            // Clickable header row (cursor:pointer only when there is detail to show)
            html += `
            <div style="background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);
                        border-radius:12px;margin-bottom:10px;overflow:hidden;">
                <!-- Agent summary row — click to toggle detail -->
                <div onclick="${hasDetail ? `(function(){var d=document.getElementById('${detailId}');var a=document.getElementById('${detailId}_arrow');if(d.style.display==='none'){d.style.display='block';a.textContent='▾';}else{d.style.display='none';a.textContent='▸';}})()` : ''}"
                     style="display:flex;align-items:center;gap:12px;padding:12px 14px;
                            ${hasDetail ? 'cursor:pointer;' : ''}">
                    <div style="flex:1;min-width:0;">
                        <div style="font-size:12px;font-weight:900;color:#f9fafb;
                                    text-transform:uppercase;letter-spacing:.04em;">${esc(a.name)}</div>
                        <div style="font-size:8px;font-weight:700;text-transform:uppercase;
                                    letter-spacing:.12em;color:#4b5563;margin-top:2px;">
                            ${esc(a.team || '—')} · Last ${esc(lastSeen)}
                        </div>
                    </div>
                    <div style="text-align:right;min-width:56px;">
                        <div style="font-size:10px;font-weight:700;color:#9ca3af;">${a.views} <span style="color:#4b5563;font-size:8px;">views</span></div>
                        <div style="font-size:10px;font-weight:900;color:#34d399;">${a.uses} <span style="color:#4b5563;font-size:8px;">used</span></div>
                    </div>
                    <div style="min-width:44px;text-align:right;">
                        <div style="font-size:18px;font-weight:900;color:${col};">${total > 0 ? rate + '%' : '—'}</div>
                        <div style="font-size:7px;font-weight:700;text-transform:uppercase;
                                    letter-spacing:.12em;color:#374151;">use rate</div>
                    </div>
                    ${hasDetail ? `<div id="${detailId}_arrow" style="font-size:12px;color:#4b5563;min-width:12px;">▸</div>` : ''}
                </div>`;

            // Per-rebuttal detail — hidden by default, toggled on click
            if (hasDetail) {
                html += `
                <div id="${detailId}" style="display:none;border-top:1px solid rgba(255,255,255,0.04);background:rgba(0,0,0,0.25);padding:10px 14px;">
                    <table style="width:100%;border-collapse:collapse;font-size:10px;">
                        <thead><tr style="font-size:7px;font-weight:900;text-transform:uppercase;
                                         letter-spacing:.15em;color:#374151;">
                            <th style="padding:4px 4px 6px;text-align:left;">Rebuttal</th>
                            <th style="padding:4px 4px 6px;text-align:center;">Views</th>
                            <th style="padding:4px 4px 6px;text-align:center;">Used</th>
                            <th style="padding:4px 4px 6px;text-align:center;">Rate</th>
                        </table></thead>
                        <tbody>`;
                rRows.forEach(([title, c]) => {
                    const t2 = c.views + c.uses;
                    const r2 = t2 > 0 ? Math.round((c.uses / t2) * 100) : 0;
                    const c2 = rateColor(r2, t2);
                    html += `<tr style="border-top:1px solid rgba(255,255,255,0.03);">
                        <td style="padding:5px 4px;color:#d1d5db;font-weight:600;">${esc(title)}</td>
                        <td style="padding:5px 4px;text-align:center;color:#9ca3af;">${c.views}</td>
                        <td style="padding:5px 4px;text-align:center;color:#34d399;font-weight:900;">${c.uses}</td>
                        <td style="padding:5px 4px;text-align:center;font-weight:900;color:${c2};">${t2 > 0 ? r2 + '%' : '—'}</td>
                    </table>`;
                });
                html += `</tbody></table></div>`;
            }

            html += `</div>`; // end agent card
        });
    }

    html += `</div>`; // end section B

    // Footer note
    html += `
        <div style="margin-top:18px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.05);
                    text-align:center;font-size:8px;font-weight:700;text-transform:uppercase;
                    letter-spacing:.15em;color:#1f2937;">
            Read-only view · No changes made to any system data
        </div>`;

    body.innerHTML = html;
}
