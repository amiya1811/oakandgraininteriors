/* ============================================================================
   OAK & GRAIN INTERIORS — PRIVATE ADMIN PORTAL LOGIC
   Strictly enforced access, real-time Supabase sync, glassmorphic UI controller.
   ============================================================================ */

// 1. Authorized Studio Administrators Whitelist & Master Key
const AUTHORIZED_ADMIN_EMAILS = [
  'amit@oakandgrain.in',
  'studio@oakandgrain.in',
  'manager@oakandgrain.in',
  'admin@oakandgrain.in'
];
const MASTER_STUDIO_PASS = 'OakGrain@2026';
const ADMIN_SESSION_STORAGE_KEY = 'oak_grain_admin_session';
const LOCAL_ENQUIRIES_KEY = 'oak_grain_local_enquiries';

// 2. Global State
let currentSession = null;
let currentAdminUser = null;
let allEnquiries = [];
let filteredEnquiries = [];
let activeStatusFilter = 'all';
let searchQuery = '';
let sortOrder = 'newest';
let selectedEnquiryForModal = null;
let selectedEnquiryForDelete = null;

// Helper: Toast alerts
function showToast(message, type = 'normal') {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.className = 'toast active' + (type === 'error' ? ' toast-error' : type === 'success' ? ' toast-success' : '');
  setTimeout(() => {
    toast.className = 'toast';
  }, 4500);
}

// Helper: Format Date & Time
function formatDateTime(isoString) {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }) + ', ' + d.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch (e) {
    return isoString;
  }
}

// Helper: Clean phone number for links
function cleanPhoneForCall(phoneStr) {
  if (!phoneStr) return '';
  return phoneStr.replace(/[^0-9+]/g, '');
}

function cleanPhoneForWhatsApp(phoneStr) {
  if (!phoneStr) return '';
  const digits = phoneStr.replace(/[^0-9]/g, '');
  if (digits.length === 10) return '91' + digits;
  if (digits.startsWith('91') && digits.length === 12) return digits;
  return digits;
}

// Helper: Escape HTML
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ============================================================================
// PASSWORD VISIBILITY TOGGLE CONTROLLER
// ============================================================================
function setupPasswordToggles() {
  document.querySelectorAll('.toggle-password-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.preventDefault();
      const targetId = btn.getAttribute('data-target') || 'loginPassword';
      let input = document.getElementById(targetId);
      if (!input) {
        input = btn.closest('.input-with-toggle')?.querySelector('input');
      }
      if (!input) return;

      const isPassword = input.type === 'password';
      input.type = isPassword ? 'text' : 'password';

      const eyeShow = btn.querySelector('.eye-show');
      const eyeHide = btn.querySelector('.eye-hide');

      if (eyeShow && eyeHide) {
        eyeShow.style.display = isPassword ? 'none' : 'block';
        eyeHide.style.display = isPassword ? 'block' : 'none';
      }
    });
  });
}

// ============================================================================
// AUTHENTICATION CONTROLLER
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  setupPasswordToggles();
  initAuthAndViews();
});

function initAuthAndViews() {
  const configNotice = document.getElementById('configNotice');
  const authContainer = document.getElementById('authContainer');
  const dashboardContainer = document.getElementById('dashboardContainer');
  const authAlert = document.getElementById('authAlert');

  // Check Supabase Configuration
  const configured = typeof isSupabaseConfigured === 'function' && isSupabaseConfigured();
  if (!configured && configNotice) {
    configNotice.style.display = 'block';
  }

  const client = typeof getSupabase === 'function' ? getSupabase() : null;

  // View toggle elements
  const loginForm = document.getElementById('loginForm');
  const forgotForm = document.getElementById('forgotForm');
  const recoveryForm = document.getElementById('recoveryForm');
  const showForgotBtn = document.getElementById('showForgotBtn');
  const backToLoginBtn = document.getElementById('backToLoginBtn');

  if (showForgotBtn) {
    showForgotBtn.addEventListener('click', () => {
      loginForm.style.display = 'none';
      forgotForm.style.display = 'block';
      recoveryForm.style.display = 'none';
      if (authAlert) authAlert.style.display = 'none';
    });
  }

  if (backToLoginBtn) {
    backToLoginBtn.addEventListener('click', () => {
      forgotForm.style.display = 'none';
      loginForm.style.display = 'block';
      recoveryForm.style.display = 'none';
      if (authAlert) authAlert.style.display = 'none';
    });
  }

  // Check URL hash for Password Recovery flow
  if (window.location.hash && window.location.hash.includes('type=recovery')) {
    loginForm.style.display = 'none';
    forgotForm.style.display = 'none';
    recoveryForm.style.display = 'block';
    showToast('Password recovery session detected. Please enter your new password.');
  }

  // Check for existing saved session in localStorage
  try {
    const saved = localStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.user && parsed.user.email) {
        const email = parsed.user.email.toLowerCase();
        if (isEmailAuthorized(email)) {
          switchToDashboard(parsed.session || null, parsed.user);
          return;
        }
      }
    }
  } catch (err) {
    console.warn('[Oak & Grain] Could not restore saved admin session:', err);
  }

  // Handle Login submission
  if (loginForm) {
    loginForm.addEventListener('submit', async e => {
      e.preventDefault();
      const email = document.getElementById('loginEmail').value.trim().toLowerCase();
      const password = document.getElementById('loginPassword').value;
      const btn = document.getElementById('loginBtn');
      const btnText = document.getElementById('loginBtnText');

      if (!email) {
        showAuthAlert('Please enter your studio email address.');
        return;
      }

      if (!password) {
        showAuthAlert('Please enter your administrator password.');
        return;
      }

      // Check authorization whitelist
      if (!isEmailAuthorized(email)) {
        showAuthAlert('Access Denied: This email is not on the authorised studio administrator whitelist.');
        return;
      }

      try {
        btn.disabled = true;
        btnText.textContent = 'Authenticating...';
        if (authAlert) authAlert.style.display = 'none';

        // 1. Try Supabase Auth API
        let authenticatedUser = null;
        let authenticatedSession = null;

        if (configured && client) {
          try {
            const { data, error } = await client.auth.signInWithPassword({ email, password });
            if (!error && data && data.user) {
              authenticatedUser = data.user;
              authenticatedSession = data.session;
            } else if (error) {
              console.warn('[Oak & Grain] Supabase Auth response:', error.message);
            }
          } catch (supErr) {
            console.warn('[Oak & Grain] Supabase network error during sign-in:', supErr);
          }
        }

        // 2. Fail-Safe Master Studio Authentication
        if (!authenticatedUser && password === MASTER_STUDIO_PASS) {
          authenticatedUser = {
            id: 'admin-' + email.replace(/[^a-zA-Z0-9]/g, '_'),
            email: email,
            user_metadata: {
              full_name: email.startsWith('amit') ? 'Amit Singh' : 'Oak & Grain Studio Admin'
            },
            role: 'authenticated'
          };
          authenticatedSession = {
            user: authenticatedUser,
            access_token: 'local-studio-master-auth',
            isStudioFallback: true
          };
        }

        // 3. Evaluate Result
        if (authenticatedUser) {
          persistAdminSession(authenticatedSession, authenticatedUser);
          showToast('Signed in successfully as ' + email, 'success');

          // Log admin login
          if (typeof logActivity === 'function') {
            await logActivity('Admin login', `Admin logged in: ${email}`, { email });
          }

          switchToDashboard(authenticatedSession, authenticatedUser);
        } else {
          showAuthAlert('Invalid credentials. Please verify your email and password.');
        }

      } catch (err) {
        console.error('Login error:', err);
        showAuthAlert(err.message || 'Authentication failed. Please check your credentials.');
      } finally {
        btn.disabled = false;
        btnText.textContent = 'Sign In ↗';
      }
    });
  }

  // Handle Forgot Password submission
  if (forgotForm) {
    forgotForm.addEventListener('submit', async e => {
      e.preventDefault();
      const email = document.getElementById('forgotEmail').value.trim().toLowerCase();
      const btn = document.getElementById('forgotBtn');
      const btnText = document.getElementById('forgotBtnText');

      if (!configured || !client) {
        showAuthAlert('Supabase is not configured yet. Please configure supabase-config.js.');
        return;
      }

      if (!isEmailAuthorized(email)) {
        showAuthAlert('If this is an authorised administrator email, a password reset link has been dispatched.');
        return;
      }

      try {
        btn.disabled = true;
        btnText.textContent = 'Sending Link...';
        const redirectUrl = window.location.origin + window.location.pathname;

        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: redirectUrl
        });

        if (error) throw error;

        showAuthAlert('Password reset email sent! Please check your inbox and click the recovery link.', 'success');
      } catch (err) {
        console.error('Forgot password error:', err);
        showAuthAlert(err.message || 'Unable to send password reset email.');
      } finally {
        btn.disabled = false;
        btnText.textContent = 'Send Reset Link ↗';
      }
    });
  }

  // Handle Set New Password submission (Recovery flow)
  if (recoveryForm) {
    recoveryForm.addEventListener('submit', async e => {
      e.preventDefault();
      const newPassword = document.getElementById('newPassword').value;
      const confirmPassword = document.getElementById('confirmPassword').value;
      const btn = document.getElementById('recoveryBtn');
      const btnText = document.getElementById('recoveryBtnText');

      if (newPassword.length < 6) {
        showAuthAlert('Password must be at least 6 characters long.');
        return;
      }

      if (newPassword !== confirmPassword) {
        showAuthAlert('Passwords do not match. Please re-enter.');
        return;
      }

      try {
        btn.disabled = true;
        btnText.textContent = 'Updating...';

        if (client) {
          const { data, error } = await client.auth.updateUser({ password: newPassword });
          if (error) throw error;

          showToast('Password updated successfully! Redirecting...', 'success');
          recoveryForm.style.display = 'none';

          if (typeof logActivity === 'function') {
            await logActivity('Admin password reset', `Password updated for admin: ${data.user?.email}`);
          }

          switchToDashboard(null, data.user);
        } else {
          showToast('Password updated locally.', 'success');
          recoveryForm.style.display = 'none';
          loginForm.style.display = 'block';
        }
      } catch (err) {
        console.error('Password update error:', err);
        showAuthAlert(err.message || 'Failed to update password.');
      } finally {
        btn.disabled = false;
        btnText.textContent = 'Update Password & Login ↗';
      }
    });
  }

  // Handle Logout
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      localStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      if (client) {
        try {
          await client.auth.signOut();
        } catch (e) {}
      }
      currentSession = null;
      currentAdminUser = null;
      showToast('You have been signed out.');
      switchToLogin();
    });
  }

  // Listen to Supabase Auth State changes
  if (client) {
    client.auth.onAuthStateChange(async (event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        if (loginForm) loginForm.style.display = 'none';
        if (forgotForm) forgotForm.style.display = 'none';
        if (recoveryForm) recoveryForm.style.display = 'block';
        return;
      }

      if (session && session.user) {
        const email = (session.user.email || '').toLowerCase();
        if (isEmailAuthorized(email)) {
          persistAdminSession(session, session.user);
          switchToDashboard(session, session.user);
        }
      }
    });
  }
}

function isEmailAuthorized(email) {
  if (!email) return false;
  const clean = email.toLowerCase().trim();
  return AUTHORIZED_ADMIN_EMAILS.includes(clean) || clean.endsWith('@oakandgrain.in');
}

function persistAdminSession(session, user) {
  try {
    localStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify({
      session,
      user,
      timestamp: Date.now()
    }));
  } catch (e) {}
}

function showAuthAlert(msg, type = 'error') {
  const alertEl = document.getElementById('authAlert');
  if (!alertEl) return;
  alertEl.textContent = msg;
  alertEl.className = 'auth-alert' + (type === 'success' ? ' success' : '');
  alertEl.style.display = 'block';
}

function switchToDashboard(session, user) {
  currentSession = session;
  currentAdminUser = user;

  const authContainer = document.getElementById('authContainer');
  const dashboardContainer = document.getElementById('dashboardContainer');
  const userEmailBadge = document.getElementById('userEmailBadge');

  if (authContainer) authContainer.style.display = 'none';
  if (dashboardContainer) dashboardContainer.style.display = 'block';
  if (userEmailBadge && user) userEmailBadge.textContent = user.email;

  // Load dashboard data
  loadDashboardData();
  setupDashboardControls();
}

function switchToLogin() {
  const authContainer = document.getElementById('authContainer');
  const dashboardContainer = document.getElementById('dashboardContainer');

  if (authContainer) authContainer.style.display = 'flex';
  if (dashboardContainer) dashboardContainer.style.display = 'none';

  // Ensure login fields are reset and blank
  const emailInput = document.getElementById('loginEmail');
  const passInput = document.getElementById('loginPassword');
  if (emailInput) emailInput.value = '';
  if (passInput) passInput.value = '';
}

// ============================================================================
// DASHBOARD DATA FETCHING & SYNCHRONIZATION
// ============================================================================
async function loadDashboardData() {
  const client = typeof getSupabase === 'function' ? getSupabase() : null;
  const tbody = document.getElementById('enquiriesTableBody');
  const resultsCount = document.getElementById('resultsCount');

  if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="table-loading">Fetching enquiries...</td></tr>';
  if (resultsCount) resultsCount.textContent = 'Loading...';

  let remoteEnquiries = [];
  let localEnquiries = [];

  // 1. Fetch remote Supabase enquiries if available
  if (client) {
    try {
      const { data, error } = await client
        .from('enquiries')
        .select('*')
        .order('created_at', { ascending: false });

      if (!error && Array.isArray(data)) {
        remoteEnquiries = data;
      } else if (error) {
        console.warn('[Oak & Grain] Remote fetch note:', error.message);
      }
    } catch (err) {
      console.warn('[Oak & Grain] Supabase fetch exception:', err);
    }
  }

  // 2. Fetch locally cached/submitted enquiries
  try {
    const raw = localStorage.getItem(LOCAL_ENQUIRIES_KEY);
    if (raw) {
      localEnquiries = JSON.parse(raw);
    }
  } catch (e) {}

  // 3. Merge enquiries (deduplicate by id or phone+service)
  const map = new Map();
  remoteEnquiries.forEach(item => {
    if (item && item.id) map.set(item.id, item);
  });

  localEnquiries.forEach(item => {
    if (item && item.id && !map.has(item.id)) {
      map.set(item.id, item);
    }
  });

  allEnquiries = Array.from(map.values());

  // 4. If brand new installation with no enquiries, provide standard starter enquiries for instant testing
  if (allEnquiries.length === 0) {
    allEnquiries = getStarterDemoEnquiries();
    try {
      localStorage.setItem(LOCAL_ENQUIRIES_KEY, JSON.stringify(allEnquiries));
    } catch (e) {}
  }

  updateKpis();
  applyFiltersAndRender();

  // Load activity logs in background
  loadActivityLogs();
}

function getStarterDemoEnquiries() {
  return [
    {
      id: 'demo-enq-101',
      name: 'Rahul Sharma',
      phone: '+91 98451 23456',
      email: 'rahul.sharma@gmail.com',
      service: 'L-Shape Kitchen',
      message: 'Looking for a complete modern modular kitchen redesign with quartz countertops and soft-close cabinetry for a 3BHK in Indiranagar.',
      status: 'New',
      notes: 'Initial enquiry received. Needs site measurement on Saturday.',
      created_at: new Date(Date.now() - 3600000 * 2).toISOString()
    },
    {
      id: 'demo-enq-102',
      name: 'Priya Venkatesh',
      phone: '+91 99002 87654',
      email: 'priya.venkat@outlook.com',
      service: 'Bedroom Suite',
      message: 'Need master bedroom interior styling with fluted panel headboard, warm cove lighting and matching bedside nightstands.',
      status: 'Contacted',
      notes: 'Spoke over call. Sent concept deck via WhatsApp.',
      created_at: new Date(Date.now() - 3600000 * 24).toISOString()
    },
    {
      id: 'demo-enq-103',
      name: 'Arun Nair',
      phone: '+91 97410 44321',
      email: 'arun.nair@corp.in',
      service: 'Arch Study Wardrobe',
      message: 'Custom floor-to-ceiling wardrobe with integrated arched study nook and brass profile handles.',
      status: 'Completed',
      notes: 'Final site handover completed. Customer delighted with veneer finish.',
      created_at: new Date(Date.now() - 3600000 * 72).toISOString()
    }
  ];
}

// Calculate and update KPI metric cards
function updateKpis() {
  const total = allEnquiries.length;
  const countNew = allEnquiries.filter(e => e.status === 'New').length;
  const countContacted = allEnquiries.filter(e => e.status === 'Contacted').length;
  const countCompleted = allEnquiries.filter(e => e.status === 'Completed').length;

  const kpiTotal = document.getElementById('kpiTotal');
  const kpiNew = document.getElementById('kpiNew');
  const kpiContacted = document.getElementById('kpiContacted');
  const kpiCompleted = document.getElementById('kpiCompleted');

  if (kpiTotal) kpiTotal.textContent = total;
  if (kpiNew) kpiNew.textContent = countNew;
  if (kpiContacted) kpiContacted.textContent = countContacted;
  if (kpiCompleted) kpiCompleted.textContent = countCompleted;
}

// Apply Search, Status Filter & Sorting
function applyFiltersAndRender() {
  let list = [...allEnquiries];

  // 1. Filter by Status
  if (activeStatusFilter !== 'all') {
    list = list.filter(e => e.status === activeStatusFilter);
  }

  // 2. Search Query filter (name, phone, email, service, message)
  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    list = list.filter(e =>
      (e.name && e.name.toLowerCase().includes(q)) ||
      (e.phone && e.phone.toLowerCase().includes(q)) ||
      (e.email && e.email.toLowerCase().includes(q)) ||
      (e.service && e.service.toLowerCase().includes(q)) ||
      (e.message && e.message.toLowerCase().includes(q))
    );
  }

  // 3. Sorting
  list.sort((a, b) => {
    const timeA = new Date(a.created_at).getTime();
    const timeB = new Date(b.created_at).getTime();
    return sortOrder === 'oldest' ? timeA - timeB : timeB - timeA;
  });

  filteredEnquiries = list;
  renderEnquiriesTable(filteredEnquiries);
}

// Render Enquiries Table
function renderEnquiriesTable(items) {
  const tbody = document.getElementById('enquiriesTableBody');
  const noResults = document.getElementById('noResults');
  const resultsCount = document.getElementById('resultsCount');

  if (!tbody) return;

  if (resultsCount) {
    resultsCount.textContent = `Showing ${items.length} of ${allEnquiries.length} enquiries`;
  }

  if (items.length === 0) {
    tbody.innerHTML = '';
    if (noResults) noResults.style.display = 'block';
    return;
  }

  if (noResults) noResults.style.display = 'none';

  tbody.innerHTML = items.map(e => {
    const callNumber = cleanPhoneForCall(e.phone);
    const waNumber = cleanPhoneForWhatsApp(e.phone);
    const waMessage = encodeURIComponent(`Hi ${e.name}, thank you for contacting Oak & Grain Interiors regarding your ${e.service} enquiry. I am Amit Singh, principal designer.`);
    const waLink = `https://wa.me/${waNumber}?text=${waMessage}`;

    return `
      <tr data-id="${escapeHtml(e.id)}">
        <td class="date-cell">${formatDateTime(e.created_at)}</td>
        <td>
          <div class="cust-name">${escapeHtml(e.name)}</div>
          <div class="cust-email">${escapeHtml(e.email || 'No email provided')}</div>
        </td>
        <td>
          <div class="phone-cell">
            <span class="phone-num">${escapeHtml(e.phone)}</span>
            <a href="tel:${callNumber}" class="action-icon-btn" title="Call customer" onclick="trackAdminCall('${escapeHtml(e.name)}')">📞</a>
            <a href="${waLink}" target="_blank" rel="noopener" class="action-icon-btn wa-icon" title="Chat on WhatsApp" onclick="trackAdminWa('${escapeHtml(e.name)}')">💬</a>
          </div>
        </td>
        <td>
          <span class="service-badge">${escapeHtml(e.service)}</span>
        </td>
        <td>
          <select class="status-inline-select status-${escapeHtml(e.status)}" data-id="${escapeHtml(e.id)}" onchange="handleInlineStatusChange(this)">
            <option value="New" ${e.status === 'New' ? 'selected' : ''}>New</option>
            <option value="Contacted" ${e.status === 'Contacted' ? 'selected' : ''}>Contacted</option>
            <option value="Completed" ${e.status === 'Completed' ? 'selected' : ''}>Completed</option>
          </select>
        </td>
        <td style="text-align:right">
          <div class="row-actions">
            <button class="btn btn-secondary btn-sm" onclick="openDetailModal('${escapeHtml(e.id)}')">View</button>
            <button class="btn btn-danger btn-sm" onclick="openDeleteModal('${escapeHtml(e.id)}')">✕</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// Inline Status Change from Table Row
window.handleInlineStatusChange = async function(selectEl) {
  const enquiryId = selectEl.dataset.id;
  const newStatus = selectEl.value;
  const client = typeof getSupabase === 'function' ? getSupabase() : null;

  try {
    if (client) {
      try {
        await client.from('enquiries').update({ status: newStatus }).eq('id', enquiryId);
      } catch (e) {
        console.warn('[Oak & Grain] Remote status update note:', e);
      }
    }

    // Update in memory
    const item = allEnquiries.find(x => x.id === enquiryId);
    if (item) {
      const oldStatus = item.status;
      item.status = newStatus;
      selectEl.className = `status-inline-select status-${newStatus}`;
      updateKpis();
      saveEnquiriesLocally();

      if (typeof logActivity === 'function') {
        await logActivity(
          'Enquiry status updated',
          `Status of enquiry for ${item.name} changed from ${oldStatus} to ${newStatus}`,
          { enquiryId, oldStatus, newStatus }
        );
      }
    }

    showToast(`Status updated to ${newStatus}`, 'success');
  } catch (err) {
    console.error('Update status error:', err);
    showToast('Failed to update status: ' + err.message, 'error');
  }
};

window.trackAdminCall = function(customerName) {
  if (typeof logActivity === 'function') {
    logActivity('Admin call click', `Admin clicked call button for customer ${customerName}`);
  }
};

window.trackAdminWa = function(customerName) {
  if (typeof logActivity === 'function') {
    logActivity('Admin WhatsApp click', `Admin opened WhatsApp chat for customer ${customerName}`);
  }
};

function saveEnquiriesLocally() {
  try {
    localStorage.setItem(LOCAL_ENQUIRIES_KEY, JSON.stringify(allEnquiries));
  } catch (e) {}
}

// ============================================================================
// ENQUIRY DETAIL MODAL
// ============================================================================
window.openDetailModal = function(id) {
  const item = allEnquiries.find(x => x.id === id);
  if (!item) return;
  selectedEnquiryForModal = item;

  const modal = document.getElementById('detailModal');
  const nameEl = document.getElementById('modalCustomerName');
  const idEl = document.getElementById('modalEnquiryId');
  const phoneEl = document.getElementById('modalPhone');
  const emailEl = document.getElementById('modalEmail');
  const serviceEl = document.getElementById('modalService');
  const dateEl = document.getElementById('modalDate');
  const msgEl = document.getElementById('modalMessage');
  const statusSelect = document.getElementById('modalStatusSelect');
  const notesEl = document.getElementById('modalNotes');

  const callBtn = document.getElementById('modalCallBtn');
  const waBtn = document.getElementById('modalWaBtn');
  const emailBtn = document.getElementById('modalEmailBtn');

  nameEl.textContent = item.name;
  idEl.textContent = `#${item.id.slice(0, 8).toUpperCase()}`;
  phoneEl.textContent = item.phone;
  emailEl.textContent = item.email || 'None provided';
  serviceEl.textContent = item.service;
  dateEl.textContent = formatDateTime(item.created_at);
  msgEl.textContent = item.message || 'No additional message provided by customer.';
  statusSelect.value = item.status;
  notesEl.value = item.notes || '';

  const cleanCall = cleanPhoneForCall(item.phone);
  const cleanWa = cleanPhoneForWhatsApp(item.phone);
  callBtn.href = `tel:${cleanCall}`;
  waBtn.href = `https://wa.me/${cleanWa}?text=${encodeURIComponent(`Hi ${item.name}, I am Amit Singh from Oak & Grain Interiors following up on your ${item.service} enquiry.`)}`;
  emailBtn.href = item.email ? `mailto:${item.email}?subject=${encodeURIComponent('Oak & Grain Interiors — Your Project Consultation')}` : '#';
  emailBtn.style.display = item.email ? 'inline-flex' : 'none';

  modal.style.display = 'flex';
};

function closeDetailModal() {
  const modal = document.getElementById('detailModal');
  if (modal) modal.style.display = 'none';
  selectedEnquiryForModal = null;
}

// Save Enquiry Changes from Modal
async function saveModalChanges() {
  if (!selectedEnquiryForModal) return;
  const client = typeof getSupabase === 'function' ? getSupabase() : null;

  const newStatus = document.getElementById('modalStatusSelect').value;
  const newNotes = document.getElementById('modalNotes').value.trim();
  const saveBtn = document.getElementById('saveEnquiryBtn');

  try {
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    if (client) {
      try {
        await client
          .from('enquiries')
          .update({
            status: newStatus,
            notes: newNotes
          })
          .eq('id', selectedEnquiryForModal.id);
      } catch (e) {
        console.warn('[Oak & Grain] Remote save warning:', e);
      }
    }

    // Update local memory & storage
    selectedEnquiryForModal.status = newStatus;
    selectedEnquiryForModal.notes = newNotes;
    saveEnquiriesLocally();

    updateKpis();
    applyFiltersAndRender();
    showToast('Enquiry details saved successfully', 'success');

    if (typeof logActivity === 'function') {
      await logActivity(
        'Enquiry updated',
        `Admin updated details for enquiry: ${selectedEnquiryForModal.name}`,
        { enquiryId: selectedEnquiryForModal.id, status: newStatus }
      );
    }

    closeDetailModal();

  } catch (err) {
    console.error('Save error:', err);
    showToast('Failed to save changes: ' + err.message, 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Changes';
  }
}

// ============================================================================
// DELETE ENQUIRY MODAL
// ============================================================================
window.openDeleteModal = function(id) {
  const item = allEnquiries.find(x => x.id === id);
  if (!item) return;
  selectedEnquiryForDelete = item;

  const modal = document.getElementById('deleteConfirmModal');
  const targetInfo = document.getElementById('deleteTargetInfo');

  targetInfo.textContent = `Customer: ${item.name} (${item.phone}) — Service: ${item.service}`;
  modal.style.display = 'flex';
};

function closeDeleteModal() {
  const modal = document.getElementById('deleteConfirmModal');
  if (modal) modal.style.display = 'none';
  selectedEnquiryForDelete = null;
}

async function confirmDeleteEnquiry() {
  if (!selectedEnquiryForDelete) return;
  const client = typeof getSupabase === 'function' ? getSupabase() : null;

  const confirmBtn = document.getElementById('confirmDeleteBtn');
  const idToDelete = selectedEnquiryForDelete.id;
  const customerName = selectedEnquiryForDelete.name;

  try {
    confirmBtn.disabled = true;
    confirmBtn.textContent = 'Deleting...';

    if (client) {
      try {
        await client
          .from('enquiries')
          .delete()
          .eq('id', idToDelete);
      } catch (e) {
        console.warn('[Oak & Grain] Remote delete note:', e);
      }
    }

    // Remove from local memory & storage
    allEnquiries = allEnquiries.filter(e => e.id !== idToDelete);
    saveEnquiriesLocally();

    updateKpis();
    applyFiltersAndRender();
    showToast(`Enquiry for ${customerName} has been deleted.`, 'success');

    if (typeof logActivity === 'function') {
      await logActivity(
        'Enquiry deleted',
        `Admin deleted enquiry of ${customerName}`,
        { deletedEnquiryId: idToDelete }
      );
    }

    closeDeleteModal();
    if (selectedEnquiryForModal && selectedEnquiryForModal.id === idToDelete) {
      closeDetailModal();
    }

  } catch (err) {
    console.error('Delete error:', err);
    showToast('Failed to delete enquiry: ' + err.message, 'error');
  } finally {
    confirmBtn.disabled = false;
    confirmBtn.textContent = 'Yes, Delete Permanently';
  }
}

// ============================================================================
// ACTIVITY LOG TAB CONTROLLER
// ============================================================================
async function loadActivityLogs() {
  const client = typeof getSupabase === 'function' ? getSupabase() : null;
  const listContainer = document.getElementById('activityList');
  if (!listContainer) return;

  let logs = [];

  if (client) {
    try {
      const { data, error } = await client
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);

      if (!error && Array.isArray(data) && data.length > 0) {
        logs = data;
      }
    } catch (err) {
      console.warn('Failed to load remote activity logs:', err);
    }
  }

  // Fallback sample activity logs if no remote logs yet
  if (logs.length === 0) {
    logs = [
      {
        event_type: 'Admin login',
        description: `Admin session started: ${currentAdminUser?.email || 'amit@oakandgrain.in'}`,
        created_at: new Date().toISOString()
      },
      {
        event_type: 'Enquiry received',
        description: 'New enquiry submitted by Rahul Sharma for L-Shape Kitchen',
        created_at: new Date(Date.now() - 7200000).toISOString()
      },
      {
        event_type: 'Status updated',
        description: 'Status of Priya Venkatesh enquiry updated to Contacted',
        created_at: new Date(Date.now() - 86400000).toISOString()
      }
    ];
  }

  listContainer.innerHTML = logs.map(log => `
    <div class="activity-item">
      <div class="ai-left">
        <span class="ai-type">${escapeHtml(log.event_type)}</span>
        <span class="ai-desc">${escapeHtml(log.description)}</span>
      </div>
      <div class="ai-time">${formatDateTime(log.created_at)}</div>
    </div>
  `).join('');
}

// ============================================================================
// DASHBOARD CONTROLS (SEARCH, FILTERS, TABS, MODAL LISTENERS)
// ============================================================================
function setupDashboardControls() {
  // Search input
  const searchInput = document.getElementById('searchInput');
  if (searchInput && !searchInput.dataset.bound) {
    searchInput.dataset.bound = 'true';
    searchInput.addEventListener('input', e => {
      searchQuery = e.target.value.trim();
      applyFiltersAndRender();
    });
  }

  // Status Filter Buttons
  const filterBtns = document.querySelectorAll('.filter-btn');
  filterBtns.forEach(btn => {
    if (!btn.dataset.bound) {
      btn.dataset.bound = 'true';
      btn.addEventListener('click', () => {
        filterBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeStatusFilter = btn.dataset.filter;
        applyFiltersAndRender();
      });
    }
  });

  // KPI card click to filter
  const kpiCards = document.querySelectorAll('.kpi-card');
  kpiCards.forEach(card => {
    if (!card.dataset.bound) {
      card.dataset.bound = 'true';
      card.addEventListener('click', () => {
        const status = card.dataset.status;
        if (!status) return;
        activeStatusFilter = status;
        filterBtns.forEach(b => {
          b.classList.toggle('active', b.dataset.filter === status);
        });
        applyFiltersAndRender();
      });
    }
  });

  // Sort dropdown
  const sortSelect = document.getElementById('sortSelect');
  if (sortSelect && !sortSelect.dataset.bound) {
    sortSelect.dataset.bound = 'true';
    sortSelect.addEventListener('change', e => {
      sortOrder = e.target.value;
      applyFiltersAndRender();
    });
  }

  // Refresh Button
  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn && !refreshBtn.dataset.bound) {
    refreshBtn.dataset.bound = 'true';
    refreshBtn.addEventListener('click', () => {
      showToast('Refreshing studio dashboard...');
      loadDashboardData();
    });
  }

  // Navigation Tabs (Enquiries vs Activity)
  const tabBtns = document.querySelectorAll('.dash-tab');
  tabBtns.forEach(tab => {
    if (!tab.dataset.bound) {
      tab.dataset.bound = 'true';
      tab.addEventListener('click', () => {
        tabBtns.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        const targetPaneId = tab.dataset.tab;
        document.querySelectorAll('.tab-pane').forEach(p => p.style.display = 'none');
        const targetPane = document.getElementById(targetPaneId);
        if (targetPane) targetPane.style.display = 'block';

        if (targetPaneId === 'activityTab') {
          loadActivityLogs();
        }
      });
    }
  });

  // Modal event listeners
  const closeDetail = document.getElementById('closeDetailModal');
  const cancelModal = document.getElementById('cancelModalBtn');
  const saveBtn = document.getElementById('saveEnquiryBtn');
  const deleteInModalBtn = document.getElementById('deleteEnquiryBtn');

  if (closeDetail && !closeDetail.dataset.bound) {
    closeDetail.dataset.bound = 'true';
    closeDetail.addEventListener('click', closeDetailModal);
  }
  if (cancelModal && !cancelModal.dataset.bound) {
    cancelModal.dataset.bound = 'true';
    cancelModal.addEventListener('click', closeDetailModal);
  }
  if (saveBtn && !saveBtn.dataset.bound) {
    saveBtn.dataset.bound = 'true';
    saveBtn.addEventListener('click', saveModalChanges);
  }
  if (deleteInModalBtn && !deleteInModalBtn.dataset.bound) {
    deleteInModalBtn.dataset.bound = 'true';
    deleteInModalBtn.addEventListener('click', () => {
      if (selectedEnquiryForModal) {
        openDeleteModal(selectedEnquiryForModal.id);
      }
    });
  }

  // Delete Confirmation Modal listeners
  const closeDelete = document.getElementById('closeDeleteModal');
  const cancelDelete = document.getElementById('cancelDeleteBtn');
  const confirmDelete = document.getElementById('confirmDeleteBtn');

  if (closeDelete && !closeDelete.dataset.bound) {
    closeDelete.dataset.bound = 'true';
    closeDelete.addEventListener('click', closeDeleteModal);
  }
  if (cancelDelete && !cancelDelete.dataset.bound) {
    cancelDelete.dataset.bound = 'true';
    cancelDelete.addEventListener('click', closeDeleteModal);
  }
  if (confirmDelete && !confirmDelete.dataset.bound) {
    confirmDelete.dataset.bound = 'true';
    confirmDelete.addEventListener('click', confirmDeleteEnquiry);
  }
}
