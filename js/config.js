const API_URL = 'https://script.google.com/macros/s/AKfycbyRxs3TigaCWv8_HAv43kzQOBlk-xRk02kGM3iJrsBIXCU-7E2UuXUkbTwTVeHY5Ucigw/exec';
const LOOKUP_API_URL = 'https://script.google.com/macros/s/AKfycbyRxs3TigaCWv8_HAv43kzQOBlk-xRk02kGM3iJrsBIXCU-7E2UuXUkbTwTVeHY5Ucigw/exec';
const WEEKLY_PASSWORD = 'bizlevelup2025';
const DAY_SHORT = ['Mon','Tue','Wed','Thu','Fri','Sat'];
const DAY_FULL  = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const TEAM_CONFIG = {
  PR: { label: 'PROV', short: 'Prov', color: '#a78bfa', rgb: '167,139,250' },
  BB: { label: 'BERB', short: 'Berb', color: '#c084fc', rgb: '192,132,252' },
  RM: { label: 'GTM', short: 'Remote', color: '#38bdf8', rgb: '56,189,248' }
};
const REMOTE_AGENT_NAMES = new Set();
const REMOTE_AGENT_CLEAN_NAMES = new Set();
let agents = [], dayHistory = [];
let currentTab = 'daily', currentDayView = 'today', weeklyUnlocked = false;
window.currentTab = currentTab;

function getGuyanaToday() {
  const dayName = new Date().toLocaleDateString('en-US', { timeZone: 'America/Guyana', weekday: 'long' });
  const valid = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  return valid.includes(dayName) ? dayName : 'Monday';
}
const PRANK_API_URL = 'https://script.google.com/macros/s/AKfycbxWKiLsRSpxOkes8wgArJ0fa6Ww4hA6EYqgik_lithTNeVrG9Qec3tOHeLRgecfcH6SVA/exec';
function normalizeTeam(team, name) {
  const rawTeam = String(team || '').trim().toUpperCase();
  const rawName = String(name || '').trim().toUpperCase();
  if (REMOTE_AGENT_NAMES.has(rawName)) return 'RM';
  if (REMOTE_AGENT_CLEAN_NAMES.has(rawName)) return 'RM';
  if (rawName.startsWith('RM ') || rawName.startsWith('REMOTE ') || rawName.startsWith('GTR') || rawName.startsWith('GTM')) return 'RM';
  if (rawName.startsWith('GYB')) return 'BB';
  if (['RM', 'GTM', 'REMOTE'].includes(rawTeam)) return 'RM';
  if (['BB', 'BERB', 'BERBICE'].includes(rawTeam)) return 'BB';
  if (['PR', 'PROV', 'PROVIDENCE'].includes(rawTeam)) return 'PR';
  return 'PR';
}

function getTeam(name, team) {
  return normalizeTeam(team, name);
}

function getTeamMeta(team) {
  return TEAM_CONFIG[normalizeTeam(team)] || TEAM_CONFIG.PR;
}

(function loadSuperadminAgentInsights() {
  if (document.querySelector('script[data-superadmin-agent-insights]')) return;
  const script = document.createElement('script');
  script.src = 'js/superadmin-agent-insights.js?v=1';
  script.dataset.superadminAgentInsights = 'true';
  script.defer = true;
  document.head.appendChild(script);
})();

(function loadSimulatorTxtOnly() {
  if (document.querySelector('script[data-simulator-txt-only]')) return;
  const script = document.createElement('script');
  script.src = 'js/simulator-txt-only.js?v=6';
  script.dataset.simulatorTxtOnly = 'true';
  script.defer = true;
  document.head.appendChild(script);
})();

window.rebuildRemoteAgentsFromRoster = function(profiles) {
  REMOTE_AGENT_NAMES.clear();
  REMOTE_AGENT_CLEAN_NAMES.clear();
  (profiles || []).forEach(function(p) {
    const team = String(p.team || '').trim().toUpperCase();
    if (team === 'RM' || team === 'GTM' || team === 'REMOTE') {
      const fullName = String(p.fullName || p.name || '').trim().toUpperCase();
      if (fullName) {
        REMOTE_AGENT_NAMES.add(fullName);
        REMOTE_AGENT_CLEAN_NAMES.add(fullName.replace(/^(GTM|GYP|GTR|RM)\s+/i, '').trim());
      }
    }
  });
  console.log('[Config] Remote agents from roster:', [...REMOTE_AGENT_NAMES]);
};

(function waitForRosterForRemoteAgents() {
  if (typeof window.listenForMasterRoster === 'function') {
    window.listenForMasterRoster(function(rosterData) {
      if (!rosterData) return;
      const arr = Array.isArray(rosterData) ? rosterData : Object.values(rosterData);
      window.rebuildRemoteAgentsFromRoster(arr);
    });
  } else {
    setTimeout(waitForRosterForRemoteAgents, 500);
  }
})();
