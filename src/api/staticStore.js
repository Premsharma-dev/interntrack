import {
  APPLICATION_SOURCES,
  APPLICATION_STATUSES,
  EMPLOYMENT_TYPES,
  INTERNSHIP_TYPES,
  INTERVIEW_MODES,
  INTERVIEW_STATUSES,
} from '../constants';

const STORAGE_KEYS = {
  users: 'interntrack_users_v1',
  internships: 'interntrack_internships_v1',
  interviews: 'interntrack_interviews_v1',
  history: 'interntrack_history_v1',
  session: 'interntrack_session_v1',
};

export class StaticApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'StaticApiError';
    this.isAxiosError = true;
    this.response = {
      status,
      data: { error: message },
    };
  }
}

function readList(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeList(key, items) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch (err) {
    if (err && err.name === 'QuotaExceededError') {
      throw new StaticApiError(400, 'Browser storage limit reached. Try removing large uploaded files.');
    }
    throw new StaticApiError(500, 'Unable to save data to browser storage.');
  }
}

function readSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.userId === 'number' ? parsed : null;
  } catch {
    return null;
  }
}

function writeSession(userId) {
  try {
    if (userId === null) {
      localStorage.removeItem(STORAGE_KEYS.session);
    } else {
      localStorage.setItem(STORAGE_KEYS.session, JSON.stringify({ userId }));
    }
  } catch {
    throw new StaticApiError(500, 'Unable to save session.');
  }
}

function nextId(items) {
  let max = 0;
  for (const item of items) {
    if (typeof item.id === 'number' && item.id > max) {
      max = item.id;
    }
  }
  return max + 1;
}

function cleanString(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must not exceed 128 characters.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include uppercase, lowercase, and numeric characters.';
  }
  return null;
}

function isValidDateString(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}

function isValidOptionalDate(value) {
  if (!value) return true;
  return isValidDateString(value);
}

function isValidTimeString(value) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
}

function validateSafeHttpUrl(raw, label) {
  const cleaned = cleanString(raw, 500);
  if (!cleaned) return { valid: true, normalized: '' };
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, error: `${label} must start with http:// or https://` };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, error: `${label} must be a valid URL.` };
  }
}

function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDaysIsoDate(days) {
  const now = new Date();
  now.setDate(now.getDate() + days);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function randomHex(byteCount = 16) {
  if (globalThis.crypto?.getRandomValues) {
    const bytes = new Uint8Array(byteCount);
    globalThis.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let out = '';
  for (let i = 0; i < byteCount * 2; i += 1) {
    out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
}

// Compact pure-JS SHA-256 fallback for environments without crypto.subtle
function sha256Fallback(message) {
  const utf8 = unescape(encodeURIComponent(message));
  const words = [];
  for (let i = 0; i < utf8.length; i += 1) {
    words[i >> 2] |= (utf8.charCodeAt(i) & 0xff) << (24 - (i % 4) * 8);
  }
  const bitLen = utf8.length * 8;
  words[bitLen >> 5] |= 0x80 << (24 - (bitLen % 32));
  words[(((bitLen + 64) >> 9) << 4) + 15] = bitLen;

  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];
  const rotr = (n, x) => (x >>> n) | (x << (32 - n));
  const w = new Array(64);

  for (let i = 0; i < words.length; i += 16) {
    let [a, b, c, d, e, f, g, h] = H;
    for (let j = 0; j < 64; j += 1) {
      if (j < 16) {
        w[j] = words[i + j] | 0;
      } else {
        const s0 = rotr(7, w[j - 15]) ^ rotr(18, w[j - 15]) ^ (w[j - 15] >>> 3);
        const s1 = rotr(17, w[j - 2]) ^ rotr(19, w[j - 2]) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
      }
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[j] + w[j]) | 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + temp1) | 0;
      d = c; c = b; b = a; a = (temp1 + temp2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0;
    H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0;
    H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

async function sha256Hex(text) {
  if (globalThis.crypto?.subtle && globalThis.TextEncoder) {
    const data = new TextEncoder().encode(text);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256Fallback(text);
}

async function hashPassword(password) {
  const salt = randomHex(16);
  const digest = await sha256Hex(`${salt}:${password}`);
  return `${salt}:${digest}`;
}

async function verifyPassword(password, storedHash) {
  if (typeof storedHash !== 'string' || !storedHash.includes(':')) return false;
  const [salt, expected] = storedHash.split(':');
  if (!salt || !expected) return false;
  const actual = await sha256Hex(`${salt}:${password}`);
  return actual === expected;
}

function calculateProfileCompletion(user) {
  const checks = [
    Boolean((user.fullName || '').trim()),
    Boolean((user.email || '').trim()),
    Boolean((user.phone || '').trim()),
    Boolean((user.address || '').trim()),
    Boolean((user.college || '').trim()),
    Boolean((user.degree || '').trim()),
    Boolean((user.department || '').trim()),
    Boolean((user.rollNumber || '').trim()),
    Boolean((user.currentSemester || '').trim()),
    Boolean(user.graduationYear),
    Boolean((user.cgpa || '').trim()),
    Boolean((user.skills || '').trim()),
    Boolean((user.programmingLanguages || '').trim()),
    Boolean((user.projects || '').trim()),
    Boolean((user.linkedinUrl || '').trim() || (user.githubUrl || '').trim() || (user.portfolioUrl || '').trim()),
    Boolean((user.resumeStoredName || '').trim()),
  ];
  const completed = checks.filter(Boolean).length;
  return Math.round((completed / checks.length) * 100);
}

function sanitizeUser(user) {
  const { passwordHash: _pw, resumeDataUrl: _resumeData, ...safe } = user;
  return {
    ...safe,
    profileCompletion: calculateProfileCompletion(user),
  };
}

function requireCurrentUser() {
  const session = readSession();
  if (!session) {
    throw new StaticApiError(401, 'Authentication required. Please log in.');
  }
  const users = readList(STORAGE_KEYS.users);
  const user = users.find((u) => u.id === session.userId);
  if (!user) {
    writeSession(null);
    throw new StaticApiError(401, 'Session is no longer valid. Please log in again.');
  }
  return user;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new StaticApiError(400, 'Unable to read selected file.'));
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl, fallbackMime = 'application/pdf') {
  const [header, base64] = String(dataUrl || '').split(',');
  const mimeMatch = header?.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function validateInternshipInput(body) {
  const companyName = cleanString(body.companyName, 160);
  const companyLocation = cleanString(body.companyLocation, 160);
  const industry = cleanString(body.industry, 120);
  const position = cleanString(body.position, 160);
  const internshipType = cleanString(body.internshipType, 40);
  const employmentType = cleanString(body.employmentType || 'Full-time', 40);
  const duration = cleanString(body.duration, 80);
  const stipendRaw =
    body.stipend === '' || body.stipend === undefined || body.stipend === null ? 0 : Number(body.stipend);
  const requiredSkills = cleanString(body.requiredSkills, 800);
  const applicationDate = cleanString(body.applicationDate, 20);
  const deadline = cleanString(body.deadline, 20);
  const applicationSource = cleanString(body.applicationSource || 'LinkedIn', 80);
  const status = cleanString(body.status || 'Applied', 40);
  const jobDescription = cleanString(body.jobDescription, 5000);
  const notes = cleanString(body.notes, 3000);
  const statusNotes = cleanString(body.statusNotes, 500);

  if (!companyName) throw new StaticApiError(400, 'Company name is required.');
  if (!companyLocation) throw new StaticApiError(400, 'Company location is required.');
  if (!position) throw new StaticApiError(400, 'Internship role / position is required.');
  if (!INTERNSHIP_TYPES.includes(internshipType)) {
    throw new StaticApiError(400, 'Internship type must be Remote, On-site, or Hybrid.');
  }
  if (!EMPLOYMENT_TYPES.includes(employmentType)) {
    throw new StaticApiError(400, 'Employment type must be Full-time or Part-time.');
  }
  if (!Number.isFinite(stipendRaw) || stipendRaw < 0) {
    throw new StaticApiError(400, 'Monthly stipend cannot be negative.');
  }
  if (!isValidDateString(applicationDate)) {
    throw new StaticApiError(400, 'Please provide a valid application date (YYYY-MM-DD).');
  }
  if (!isValidOptionalDate(deadline)) {
    throw new StaticApiError(400, 'Application deadline must be a valid date (YYYY-MM-DD).');
  }
  if (!APPLICATION_SOURCES.includes(applicationSource)) {
    throw new StaticApiError(400, 'Invalid application source.');
  }
  if (!APPLICATION_STATUSES.includes(status)) {
    throw new StaticApiError(400, 'Invalid application status.');
  }

  const websiteCheck = validateSafeHttpUrl(body.companyWebsite, 'Company website');
  if (!websiteCheck.valid) {
    throw new StaticApiError(400, websiteCheck.error);
  }

  return {
    companyName,
    companyWebsite: websiteCheck.normalized,
    companyLocation,
    industry,
    position,
    internshipType,
    employmentType,
    duration,
    stipend: Math.round(stipendRaw * 100) / 100,
    requiredSkills,
    applicationDate,
    deadline,
    applicationSource,
    status,
    jobDescription,
    notes,
    statusNotes,
  };
}

function parseUrlAndParams(rawUrl, configParams) {
  const cleanUrl = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  const [pathname, queryStr] = cleanUrl.split('?');
  const params = {};
  if (queryStr) {
    const sp = new URLSearchParams(queryStr);
    for (const [k, v] of sp.entries()) {
      params[k] = v;
    }
  }
  if (configParams && typeof configParams === 'object') {
    for (const [k, v] of Object.entries(configParams)) {
      if (v !== undefined && v !== null && v !== '') {
        params[k] = v;
      }
    }
  }
  return { pathname, params };
}

export async function dispatchStaticRequest(method, rawUrl, body = undefined, config = {}) {
  const upperMethod = method.toUpperCase();
  const { pathname, params } = parseUrlAndParams(rawUrl, config?.params);

  // ---------------- AUTH ----------------
  if (upperMethod === 'POST' && pathname === '/auth/register') {
    const {
      fullName,
      email,
      password,
      confirmPassword,
      role,
      college,
      degree,
      department,
      rollNumber,
      graduationYear,
    } = body ?? {};

    const cleanRole =
      role === undefined || role === null || role === ''
        ? 'student'
        : String(role).trim().toLowerCase();
    if (cleanRole !== 'student' && cleanRole !== 'admin') {
      throw new StaticApiError(400, 'Role must be either student or admin.');
    }

    const cleanName = cleanString(fullName, 120);
    const cleanEmail = cleanString(email, 254).toLowerCase();
    const cleanCollege = cleanString(college, 180);
    const cleanDegree = cleanString(degree, 120) || (cleanRole === 'admin' ? 'Administration' : '');
    const cleanDepartment = cleanString(department, 120) || (cleanRole === 'admin' ? 'Administration' : '');
    const cleanRoll = cleanString(rollNumber, 60) || (cleanRole === 'admin' ? 'ADMIN' : '');
    const parsedGradYear = Number(graduationYear);
    const gradYearNum =
      cleanRole === 'admin' && (!graduationYear || Number.isNaN(parsedGradYear))
        ? new Date().getFullYear()
        : parsedGradYear;

    if (!cleanName || cleanName.length < 2) {
      throw new StaticApiError(400, 'Full name is required (minimum 2 characters).');
    }
    if (!isValidEmail(cleanEmail)) {
      throw new StaticApiError(400, 'Please provide a valid email address.');
    }
    const passwordErr = validatePasswordStrength(password);
    if (passwordErr) {
      throw new StaticApiError(400, passwordErr);
    }
    if (password !== confirmPassword) {
      throw new StaticApiError(400, 'Password and confirm password do not match.');
    }
    if (!cleanCollege) {
      throw new StaticApiError(400, 'College name is required.');
    }
    if (cleanRole === 'student') {
      if (!cleanDegree) throw new StaticApiError(400, 'Course / Degree is required.');
      if (!cleanDepartment) throw new StaticApiError(400, 'Branch / Department is required.');
      if (!cleanRoll) throw new StaticApiError(400, 'Roll number is required.');
    }
    if (!Number.isInteger(gradYearNum) || gradYearNum < 2000 || gradYearNum > 2040) {
      throw new StaticApiError(400, 'Please enter a valid graduation year (2000–2040).');
    }

    const users = readList(STORAGE_KEYS.users);
    if (users.some((u) => String(u.email).toLowerCase() === cleanEmail)) {
      throw new StaticApiError(409, 'An account with this email address already exists.');
    }

    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();
    const newUser = {
      id: nextId(users),
      fullName: cleanName,
      email: cleanEmail,
      passwordHash,
      role: cleanRole,
      phone: '',
      dob: '',
      address: '',
      profilePhoto: '',
      college: cleanCollege,
      degree: cleanDegree,
      department: cleanDepartment,
      rollNumber: cleanRoll,
      currentSemester: '',
      graduationYear: gradYearNum,
      cgpa: '',
      skills: '',
      programmingLanguages: '',
      projects: '',
      certifications: '',
      linkedinUrl: '',
      githubUrl: '',
      portfolioUrl: '',
      resumeFileName: '',
      resumeStoredName: '',
      resumeDataUrl: '',
      resumeSize: 0,
      resumeUploadedAt: '',
      deadlineAlertDays: 3,
      createdAt: now,
      updatedAt: now,
    };

    users.push(newUser);
    writeList(STORAGE_KEYS.users, users);

    return {
      data: {
        message: 'Registration successful. You can now log in.',
        student: sanitizeUser(newUser),
      },
    };
  }

  if (upperMethod === 'POST' && pathname === '/auth/login') {
    const { email, password } = body ?? {};
    const cleanEmail = cleanString(email, 254).toLowerCase();
    if (!isValidEmail(cleanEmail) || typeof password !== 'string' || password.length === 0) {
      throw new StaticApiError(400, 'Please enter both a valid email address and your password.');
    }

    const users = readList(STORAGE_KEYS.users);
    if (users.length === 0) {
      throw new StaticApiError(401, 'No accounts registered on this browser yet. Please create an account first.');
    }

    const user = users.find((u) => String(u.email).toLowerCase() === cleanEmail);
    if (!user) {
      throw new StaticApiError(401, 'Invalid email or password.');
    }

    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) {
      throw new StaticApiError(401, 'Invalid email or password.');
    }

    writeSession(user.id);
    return {
      data: {
        message: 'Login successful.',
        token: `static-${user.id}`,
        student: sanitizeUser(user),
      },
    };
  }

  if (upperMethod === 'POST' && pathname === '/auth/logout') {
    writeSession(null);
    return { data: { message: 'Logged out successfully.' } };
  }

  if (upperMethod === 'GET' && pathname === '/auth/me') {
    const user = requireCurrentUser();
    return {
      data: {
        token: `static-${user.id}`,
        student: sanitizeUser(user),
      },
    };
  }

  if (upperMethod === 'PUT' && pathname === '/auth/password') {
    const user = requireCurrentUser();
    const { currentPassword, newPassword, confirmNewPassword } = body ?? {};
    if (typeof currentPassword !== 'string' || !currentPassword) {
      throw new StaticApiError(400, 'Current password is required.');
    }
    const matches = await verifyPassword(currentPassword, user.passwordHash);
    if (!matches) {
      throw new StaticApiError(400, 'Current password is incorrect.');
    }
    const passwordErr = validatePasswordStrength(newPassword);
    if (passwordErr) {
      throw new StaticApiError(400, passwordErr);
    }
    if (newPassword !== confirmNewPassword) {
      throw new StaticApiError(400, 'New password and confirmation do not match.');
    }

    const users = readList(STORAGE_KEYS.users);
    const idx = users.findIndex((u) => u.id === user.id);
    users[idx].passwordHash = await hashPassword(newPassword);
    users[idx].updatedAt = new Date().toISOString();
    writeList(STORAGE_KEYS.users, users);
    return { data: { message: 'Password updated successfully.' } };
  }

  // ---------------- STUDENTS ----------------
  if (upperMethod === 'GET' && pathname === '/students/profile') {
    const user = requireCurrentUser();
    return { data: { student: sanitizeUser(user) } };
  }

  if (upperMethod === 'PUT' && pathname === '/students/profile') {
    const user = requireCurrentUser();
    const payload = body ?? {};
    const fullName = cleanString(payload.fullName ?? user.fullName, 120);
    const phone = cleanString(payload.phone ?? user.phone, 30);
    const dob = cleanString(payload.dob ?? user.dob, 20);
    const address = cleanString(payload.address ?? user.address, 300);
    const college = cleanString(payload.college ?? user.college, 180);
    const degree = cleanString(payload.degree ?? user.degree, 120);
    const department = cleanString(payload.department ?? user.department, 120);
    const rollNumber = cleanString(payload.rollNumber ?? user.rollNumber, 60);
    const currentSemester = cleanString(payload.currentSemester ?? user.currentSemester, 40);
    const graduationYear = Number(payload.graduationYear ?? user.graduationYear);
    const cgpa = cleanString(payload.cgpa ?? user.cgpa, 20);
    const skills = cleanString(payload.skills ?? user.skills, 1000);
    const programmingLanguages = cleanString(payload.programmingLanguages ?? user.programmingLanguages, 500);
    const projects = cleanString(payload.projects ?? user.projects, 3000);
    const certifications = cleanString(payload.certifications ?? user.certifications, 2000);
    const deadlineAlertDays = Number(payload.deadlineAlertDays ?? user.deadlineAlertDays ?? 3);

    if (!fullName || fullName.length < 2) {
      throw new StaticApiError(400, 'Full name is required.');
    }
    if (!college || !degree || !department || !rollNumber) {
      throw new StaticApiError(400, 'College, degree, department, and roll number are required.');
    }
    if (!Number.isInteger(graduationYear) || graduationYear < 2000 || graduationYear > 2040) {
      throw new StaticApiError(400, 'Please enter a valid graduation year.');
    }
    if (!isValidOptionalDate(dob)) {
      throw new StaticApiError(400, 'Date of birth must be a valid date (YYYY-MM-DD).');
    }
    if (phone && !/^[+\d\s()-]{6,25}$/.test(phone)) {
      throw new StaticApiError(400, 'Please enter a valid phone number.');
    }
    if (!Number.isInteger(deadlineAlertDays) || deadlineAlertDays < 1 || deadlineAlertDays > 30) {
      throw new StaticApiError(400, 'Deadline reminder window must be between 1 and 30 days.');
    }

    const linkedinCheck = validateSafeHttpUrl(payload.linkedinUrl ?? user.linkedinUrl, 'LinkedIn profile');
    if (!linkedinCheck.valid) throw new StaticApiError(400, linkedinCheck.error);
    const githubCheck = validateSafeHttpUrl(payload.githubUrl ?? user.githubUrl, 'GitHub profile');
    if (!githubCheck.valid) throw new StaticApiError(400, githubCheck.error);
    const portfolioCheck = validateSafeHttpUrl(payload.portfolioUrl ?? user.portfolioUrl, 'Portfolio website');
    if (!portfolioCheck.valid) throw new StaticApiError(400, portfolioCheck.error);

    const users = readList(STORAGE_KEYS.users);
    const idx = users.findIndex((u) => u.id === user.id);
    users[idx] = {
      ...users[idx],
      fullName,
      phone,
      dob,
      address,
      college,
      degree,
      department,
      rollNumber,
      currentSemester,
      graduationYear,
      cgpa,
      skills,
      programmingLanguages,
      projects,
      certifications,
      linkedinUrl: linkedinCheck.normalized,
      githubUrl: githubCheck.normalized,
      portfolioUrl: portfolioCheck.normalized,
      deadlineAlertDays,
      updatedAt: new Date().toISOString(),
    };
    writeList(STORAGE_KEYS.users, users);

    return {
      data: {
        message: 'Profile updated successfully.',
        student: sanitizeUser(users[idx]),
      },
    };
  }

  if (upperMethod === 'POST' && pathname === '/students/photo') {
    const user = requireCurrentUser();
    const file = body instanceof FormData ? body.get('photo') : null;
    if (!file) throw new StaticApiError(400, 'Please select an image file.');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new StaticApiError(400, 'Profile photo must be a JPG, PNG, or WebP image.');
    }
    if (file.size > 2 * 1024 * 1024) {
      throw new StaticApiError(400, 'Profile photo must be smaller than 2 MB.');
    }

    const dataUrl = await readFileAsDataUrl(file);
    const users = readList(STORAGE_KEYS.users);
    const idx = users.findIndex((u) => u.id === user.id);
    users[idx].profilePhoto = dataUrl;
    users[idx].updatedAt = new Date().toISOString();
    writeList(STORAGE_KEYS.users, users);

    return {
      data: {
        message: 'Profile photo updated.',
        student: sanitizeUser(users[idx]),
      },
    };
  }

  if (upperMethod === 'POST' && pathname === '/students/resume') {
    const user = requireCurrentUser();
    const file = body instanceof FormData ? body.get('resume') : null;
    if (!file) throw new StaticApiError(400, 'Please select a PDF resume file to upload.');
    if (file.type !== 'application/pdf' || !file.name.toLowerCase().endsWith('.pdf')) {
      throw new StaticApiError(400, 'Only PDF files (.pdf) are allowed for resume upload.');
    }
    if (file.size > 3 * 1024 * 1024) {
      throw new StaticApiError(400, 'Resume file size must not exceed 3 MB in static mode.');
    }

    const dataUrl = await readFileAsDataUrl(file);
    const now = new Date().toISOString();
    const users = readList(STORAGE_KEYS.users);
    const idx = users.findIndex((u) => u.id === user.id);
    users[idx] = {
      ...users[idx],
      resumeFileName: file.name.slice(0, 160) || 'resume.pdf',
      resumeStoredName: 'local-resume.pdf',
      resumeDataUrl: dataUrl,
      resumeSize: file.size,
      resumeUploadedAt: now,
      updatedAt: now,
    };
    writeList(STORAGE_KEYS.users, users);

    return {
      data: {
        message: 'Resume uploaded successfully.',
        student: sanitizeUser(users[idx]),
      },
    };
  }

  if (upperMethod === 'GET' && pathname === '/students/resume/download') {
    const user = requireCurrentUser();
    if (!user.resumeDataUrl) {
      throw new StaticApiError(404, 'No resume has been uploaded yet.');
    }
    const blob = dataUrlToBlob(user.resumeDataUrl, 'application/pdf');
    return { data: blob };
  }

  if (upperMethod === 'DELETE' && pathname === '/students/resume') {
    const user = requireCurrentUser();
    const users = readList(STORAGE_KEYS.users);
    const idx = users.findIndex((u) => u.id === user.id);
    users[idx] = {
      ...users[idx],
      resumeFileName: '',
      resumeStoredName: '',
      resumeDataUrl: '',
      resumeSize: 0,
      resumeUploadedAt: '',
      updatedAt: new Date().toISOString(),
    };
    writeList(STORAGE_KEYS.users, users);
    return {
      data: {
        message: 'Resume removed.',
        student: sanitizeUser(users[idx]),
      },
    };
  }

  // ---------------- INTERNSHIPS ----------------
  if (upperMethod === 'POST' && pathname === '/internships') {
    const user = requireCurrentUser();
    const d = validateInternshipInput(body ?? {});
    const internships = readList(STORAGE_KEYS.internships);
    const history = readList(STORAGE_KEYS.history);
    const now = new Date().toISOString();

    const internshipId = nextId(internships);
    const created = {
      id: internshipId,
      studentId: user.id,
      companyName: d.companyName,
      companyWebsite: d.companyWebsite,
      companyLocation: d.companyLocation,
      industry: d.industry,
      position: d.position,
      internshipType: d.internshipType,
      employmentType: d.employmentType,
      duration: d.duration,
      stipend: d.stipend,
      requiredSkills: d.requiredSkills,
      applicationDate: d.applicationDate,
      deadline: d.deadline,
      applicationSource: d.applicationSource,
      status: d.status,
      jobDescription: d.jobDescription,
      notes: d.notes,
      createdAt: now,
      updatedAt: now,
    };

    internships.push(created);
    history.push({
      id: nextId(history),
      internshipId,
      studentId: user.id,
      previousStatus: null,
      newStatus: d.status,
      changedAt: now,
      notes: d.statusNotes || `Application recorded with status "${d.status}"`,
    });

    writeList(STORAGE_KEYS.internships, internships);
    writeList(STORAGE_KEYS.history, history);

    return {
      data: {
        message: 'Internship application added successfully.',
        internship: created,
      },
    };
  }

  if (upperMethod === 'GET' && pathname === '/internships') {
    const user = requireCurrentUser();
    const search = cleanString(params.search, 160).toLowerCase();
    const status = cleanString(params.status, 40);
    const internshipType = cleanString(params.internshipType, 40);
    const location = cleanString(params.location, 120).toLowerCase();
    const dateFrom = cleanString(params.dateFrom, 20);
    const dateTo = cleanString(params.dateTo, 20);
    const sortBy = cleanString(params.sortBy || 'newest', 30);
    const page = Math.max(1, Number.parseInt(String(params.page || '1'), 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(String(params.limit || '10'), 10) || 10));

    const mine = readList(STORAGE_KEYS.internships).filter((item) => item.studentId === user.id);
    const locations = Array.from(new Set(mine.map((item) => item.companyLocation).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b)
    );

    const filtered = mine.filter((item) => {
      if (search) {
        const hay = `${item.companyName} ${item.position} ${item.requiredSkills}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      if (status && status !== 'All' && item.status !== status) return false;
      if (internshipType && internshipType !== 'All' && item.internshipType !== internshipType) return false;
      if (location && !String(item.companyLocation || '').toLowerCase().includes(location)) return false;
      if (dateFrom && isValidDateString(dateFrom) && item.applicationDate < dateFrom) return false;
      if (dateTo && isValidDateString(dateTo) && item.applicationDate > dateTo) return false;
      return true;
    });

    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return a.applicationDate.localeCompare(b.applicationDate) || a.id - b.id;
        case 'company_asc':
          return a.companyName.toLowerCase().localeCompare(b.companyName.toLowerCase()) || b.id - a.id;
        case 'company_desc':
          return b.companyName.toLowerCase().localeCompare(a.companyName.toLowerCase()) || b.id - a.id;
        case 'deadline_asc': {
          const aEmpty = !a.deadline;
          const bEmpty = !b.deadline;
          if (aEmpty !== bEmpty) return aEmpty ? 1 : -1;
          return (a.deadline || '').localeCompare(b.deadline || '') || b.id - a.id;
        }
        case 'newest':
        default:
          return b.applicationDate.localeCompare(a.applicationDate) || b.id - a.id;
      }
    });

    const total = filtered.length;
    const offset = (page - 1) * limit;
    const paged = filtered.slice(offset, offset + limit);

    return {
      data: {
        internships: paged,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        locations,
      },
    };
  }

  const internshipHistoryMatch = pathname.match(/^\/internships\/(\d+)\/history$/);
  if (upperMethod === 'GET' && internshipHistoryMatch) {
    const user = requireCurrentUser();
    const id = Number(internshipHistoryMatch[1]);
    const internships = readList(STORAGE_KEYS.internships);
    const internship = internships.find((item) => item.id === id && item.studentId === user.id);
    if (!internship) throw new StaticApiError(404, 'Internship application not found.');

    const history = readList(STORAGE_KEYS.history)
      .filter((h) => h.internshipId === id && h.studentId === user.id)
      .sort((a, b) => b.changedAt.localeCompare(a.changedAt) || b.id - a.id);

    return { data: { history } };
  }

  const internshipStatusMatch = pathname.match(/^\/internships\/(\d+)\/status$/);
  if (upperMethod === 'PATCH' && internshipStatusMatch) {
    const user = requireCurrentUser();
    const id = Number(internshipStatusMatch[1]);
    const internships = readList(STORAGE_KEYS.internships);
    const idx = internships.findIndex((item) => item.id === id && item.studentId === user.id);
    if (idx === -1) throw new StaticApiError(404, 'Internship application not found.');

    const status = cleanString(body?.status, 40);
    const notes = cleanString(body?.notes, 500);
    const changedAtRaw = cleanString(body?.changedAt, 30);

    if (!APPLICATION_STATUSES.includes(status)) {
      throw new StaticApiError(400, 'Invalid application status.');
    }

    let changedAt = new Date().toISOString();
    if (changedAtRaw && isValidDateString(changedAtRaw)) {
      changedAt = `${changedAtRaw}T12:00:00.000Z`;
    }

    const previousStatus = internships[idx].status;
    internships[idx] = {
      ...internships[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    writeList(STORAGE_KEYS.internships, internships);

    const history = readList(STORAGE_KEYS.history);
    if (previousStatus !== status || notes) {
      history.push({
        id: nextId(history),
        internshipId: id,
        studentId: user.id,
        previousStatus,
        newStatus: status,
        changedAt,
        notes: notes || `Status updated from "${previousStatus}" to "${status}"`,
      });
      writeList(STORAGE_KEYS.history, history);
    }

    const itemHistory = history
      .filter((h) => h.internshipId === id && h.studentId === user.id)
      .sort((a, b) => b.changedAt.localeCompare(a.changedAt) || b.id - a.id);

    return {
      data: {
        message: 'Application status updated.',
        internship: internships[idx],
        history: itemHistory,
      },
    };
  }

  const internshipIdMatch = pathname.match(/^\/internships\/(\d+)$/);
  if (internshipIdMatch) {
    const user = requireCurrentUser();
    const id = Number(internshipIdMatch[1]);
    const internships = readList(STORAGE_KEYS.internships);
    const idx = internships.findIndex((item) => item.id === id && item.studentId === user.id);
    if (idx === -1) throw new StaticApiError(404, 'Internship application not found.');

    if (upperMethod === 'GET') {
      const history = readList(STORAGE_KEYS.history)
        .filter((h) => h.internshipId === id && h.studentId === user.id)
        .sort((a, b) => b.changedAt.localeCompare(a.changedAt) || b.id - a.id);

      const interviews = readList(STORAGE_KEYS.interviews)
        .filter((iv) => iv.internshipId === id && iv.studentId === user.id)
        .sort(
          (a, b) =>
            a.interviewDate.localeCompare(b.interviewDate) || a.interviewTime.localeCompare(b.interviewTime)
        );

      return { data: { internship: internships[idx], history, interviews } };
    }

    if (upperMethod === 'PUT') {
      const d = validateInternshipInput(body ?? {});
      const now = new Date().toISOString();
      const existing = internships[idx];

      internships[idx] = {
        ...existing,
        companyName: d.companyName,
        companyWebsite: d.companyWebsite,
        companyLocation: d.companyLocation,
        industry: d.industry,
        position: d.position,
        internshipType: d.internshipType,
        employmentType: d.employmentType,
        duration: d.duration,
        stipend: d.stipend,
        requiredSkills: d.requiredSkills,
        applicationDate: d.applicationDate,
        deadline: d.deadline,
        applicationSource: d.applicationSource,
        status: d.status,
        jobDescription: d.jobDescription,
        notes: d.notes,
        updatedAt: now,
      };
      writeList(STORAGE_KEYS.internships, internships);

      if (existing.status !== d.status) {
        const history = readList(STORAGE_KEYS.history);
        history.push({
          id: nextId(history),
          internshipId: id,
          studentId: user.id,
          previousStatus: existing.status,
          newStatus: d.status,
          changedAt: now,
          notes: d.statusNotes || `Status updated from "${existing.status}" to "${d.status}"`,
        });
        writeList(STORAGE_KEYS.history, history);
      }

      return {
        data: {
          message: 'Internship application updated.',
          internship: internships[idx],
        },
      };
    }

    if (upperMethod === 'DELETE') {
      const remainingInternships = internships.filter((item) => !(item.id === id && item.studentId === user.id));
      const remainingInterviews = readList(STORAGE_KEYS.interviews).filter(
        (iv) => !(iv.internshipId === id && iv.studentId === user.id)
      );
      const remainingHistory = readList(STORAGE_KEYS.history).filter(
        (h) => !(h.internshipId === id && h.studentId === user.id)
      );
      writeList(STORAGE_KEYS.internships, remainingInternships);
      writeList(STORAGE_KEYS.interviews, remainingInterviews);
      writeList(STORAGE_KEYS.history, remainingHistory);
      return { data: { message: 'Internship application deleted.' } };
    }
  }

  // ---------------- INTERVIEWS ----------------
  if (upperMethod === 'GET' && pathname === '/interviews') {
    const user = requireCurrentUser();
    const internships = readList(STORAGE_KEYS.internships);
    const rows = readList(STORAGE_KEYS.interviews)
      .filter((iv) => iv.studentId === user.id)
      .map((iv) => {
        const app = internships.find((a) => a.id === iv.internshipId && a.studentId === user.id);
        return app
          ? {
              ...iv,
              companyName: app.companyName,
              position: app.position,
              companyLocation: app.companyLocation,
              applicationStatus: app.status,
            }
          : null;
      })
      .filter(Boolean)
      .sort(
        (a, b) => a.interviewDate.localeCompare(b.interviewDate) || a.interviewTime.localeCompare(b.interviewTime)
      );

    return { data: { interviews: rows } };
  }

  if (upperMethod === 'POST' && pathname === '/interviews') {
    const user = requireCurrentUser();
    const payload = body ?? {};
    const internshipId = Number(payload.internshipId);
    const interviewDate = cleanString(payload.interviewDate, 20);
    const interviewTime = cleanString(payload.interviewTime, 10);
    const interviewMode = cleanString(payload.interviewMode, 20);
    const location = cleanString(payload.location, 200);
    const interviewRound = cleanString(payload.interviewRound, 100);
    const status = cleanString(payload.status || 'Scheduled', 20);
    const notes = cleanString(payload.notes, 2000);

    if (!Number.isInteger(internshipId) || internshipId <= 0) {
      throw new StaticApiError(400, 'Please select an internship application.');
    }

    const app = readList(STORAGE_KEYS.internships).find((a) => a.id === internshipId && a.studentId === user.id);
    if (!app) throw new StaticApiError(404, 'Selected internship application was not found.');

    if (!isValidDateString(interviewDate)) {
      throw new StaticApiError(400, 'Please provide a valid interview date (YYYY-MM-DD).');
    }
    if (!isValidTimeString(interviewTime)) {
      throw new StaticApiError(400, 'Please provide a valid interview time (HH:MM).');
    }
    if (!INTERVIEW_MODES.includes(interviewMode)) {
      throw new StaticApiError(400, 'Interview mode must be Online or Offline.');
    }
    if (!interviewRound) {
      throw new StaticApiError(400, 'Interview round is required (e.g., Technical Round 1).');
    }
    if (!INTERVIEW_STATUSES.includes(status)) {
      throw new StaticApiError(400, 'Invalid interview status.');
    }

    const linkCheck = validateSafeHttpUrl(payload.meetingLink, 'Meeting link');
    if (!linkCheck.valid) throw new StaticApiError(400, linkCheck.error);
    if (interviewMode === 'Online' && !linkCheck.normalized) {
      throw new StaticApiError(400, 'Please provide a meeting link for an online interview.');
    }
    if (interviewMode === 'Offline' && !location) {
      throw new StaticApiError(400, 'Please provide an interview location for an offline interview.');
    }

    const now = new Date().toISOString();
    const interviews = readList(STORAGE_KEYS.interviews);
    const created = {
      id: nextId(interviews),
      studentId: user.id,
      internshipId,
      interviewDate,
      interviewTime,
      interviewMode,
      meetingLink: linkCheck.normalized,
      location,
      interviewRound,
      status,
      notes,
      createdAt: now,
      updatedAt: now,
    };
    interviews.push(created);
    writeList(STORAGE_KEYS.interviews, interviews);

    return {
      data: {
        message: 'Interview scheduled successfully.',
        interview: {
          ...created,
          companyName: app.companyName,
          position: app.position,
          companyLocation: app.companyLocation,
        },
      },
    };
  }

  const interviewIdMatch = pathname.match(/^\/interviews\/(\d+)$/);
  if (interviewIdMatch) {
    const user = requireCurrentUser();
    const id = Number(interviewIdMatch[1]);
    const interviews = readList(STORAGE_KEYS.interviews);
    const idx = interviews.findIndex((iv) => iv.id === id && iv.studentId === user.id);
    if (idx === -1) throw new StaticApiError(404, 'Interview schedule not found.');

    if (upperMethod === 'PUT') {
      const payload = body ?? {};
      const existing = interviews[idx];
      const internshipId = Number(payload.internshipId ?? existing.internshipId);
      const interviewDate = cleanString(payload.interviewDate, 20);
      const interviewTime = cleanString(payload.interviewTime, 10);
      const interviewMode = cleanString(payload.interviewMode, 20);
      const location = cleanString(payload.location, 200);
      const interviewRound = cleanString(payload.interviewRound, 100);
      const status = cleanString(payload.status || 'Scheduled', 20);
      const notes = cleanString(payload.notes, 2000);

      const app = readList(STORAGE_KEYS.internships).find((a) => a.id === internshipId && a.studentId === user.id);
      if (!app) throw new StaticApiError(404, 'Selected internship application was not found.');

      if (!isValidDateString(interviewDate)) {
        throw new StaticApiError(400, 'Please provide a valid interview date (YYYY-MM-DD).');
      }
      if (!isValidTimeString(interviewTime)) {
        throw new StaticApiError(400, 'Please provide a valid interview time (HH:MM).');
      }
      if (!INTERVIEW_MODES.includes(interviewMode)) {
        throw new StaticApiError(400, 'Interview mode must be Online or Offline.');
      }
      if (!interviewRound) {
        throw new StaticApiError(400, 'Interview round is required.');
      }
      if (!INTERVIEW_STATUSES.includes(status)) {
        throw new StaticApiError(400, 'Invalid interview status.');
      }

      const linkCheck = validateSafeHttpUrl(payload.meetingLink, 'Meeting link');
      if (!linkCheck.valid) throw new StaticApiError(400, linkCheck.error);
      if (interviewMode === 'Online' && !linkCheck.normalized) {
        throw new StaticApiError(400, 'Please provide a meeting link for an online interview.');
      }
      if (interviewMode === 'Offline' && !location) {
        throw new StaticApiError(400, 'Please provide an interview location for an offline interview.');
      }

      interviews[idx] = {
        ...existing,
        internshipId,
        interviewDate,
        interviewTime,
        interviewMode,
        meetingLink: linkCheck.normalized,
        location,
        interviewRound,
        status,
        notes,
        updatedAt: new Date().toISOString(),
      };
      writeList(STORAGE_KEYS.interviews, interviews);

      return {
        data: {
          message: 'Interview schedule updated.',
          interview: {
            ...interviews[idx],
            companyName: app.companyName,
            position: app.position,
            companyLocation: app.companyLocation,
            applicationStatus: app.status,
          },
        },
      };
    }

    if (upperMethod === 'DELETE') {
      writeList(
        STORAGE_KEYS.interviews,
        interviews.filter((iv) => !(iv.id === id && iv.studentId === user.id))
      );
      return { data: { message: 'Interview deleted.' } };
    }
  }

  // ---------------- DASHBOARD ----------------
  if (upperMethod === 'GET' && pathname === '/dashboard/stats') {
    const user = requireCurrentUser();
    const alertDays = user.deadlineAlertDays || 3;
    const today = todayIsoDate();
    const soonDate = addDaysIsoDate(alertDays);

    const mine = readList(STORAGE_KEYS.internships).filter((item) => item.studentId === user.id);
    const counts = {};
    for (const s of APPLICATION_STATUSES) counts[s] = 0;
    for (const item of mine) {
      counts[item.status] = (counts[item.status] || 0) + 1;
    }

    const statusBreakdown = APPLICATION_STATUSES.map((status) => ({
      status,
      count: counts[status] ?? 0,
    }));

    const monthMap = new Map();
    for (const item of mine) {
      const m = String(item.applicationDate || '').slice(0, 7);
      if (m) monthMap.set(m, (monthMap.get(m) || 0) + 1);
    }
    const monthlyTrend = Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(0, 12)
      .map(([month, count]) => ({ month, count }));

    const upcomingInterviews = readList(STORAGE_KEYS.interviews)
      .filter((iv) => iv.studentId === user.id && iv.status === 'Scheduled' && iv.interviewDate >= today)
      .map((iv) => {
        const app = mine.find((a) => a.id === iv.internshipId);
        return app ? { ...iv, companyName: app.companyName, position: app.position } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.interviewDate.localeCompare(b.interviewDate) || a.interviewTime.localeCompare(b.interviewTime))
      .slice(0, 5);

    const closed = new Set(['Selected', 'Rejected', 'Withdrawn']);
    const approachingDeadlines = mine
      .filter((app) => app.deadline && app.deadline >= today && app.deadline <= soonDate && !closed.has(app.status))
      .sort((a, b) => a.deadline.localeCompare(b.deadline))
      .slice(0, 5)
      .map(({ id, companyName, position, deadline, status }) => ({ id, companyName, position, deadline, status }));

    const expiredDeadlines = mine
      .filter((app) => app.deadline && app.deadline < today && !closed.has(app.status))
      .sort((a, b) => b.deadline.localeCompare(a.deadline))
      .slice(0, 5)
      .map(({ id, companyName, position, deadline, status }) => ({ id, companyName, position, deadline, status }));

    const recentActivities = readList(STORAGE_KEYS.history)
      .filter((h) => h.studentId === user.id)
      .map((h) => {
        const app = mine.find((a) => a.id === h.internshipId);
        return app
          ? {
              id: h.id,
              internshipId: h.internshipId,
              previousStatus: h.previousStatus,
              newStatus: h.newStatus,
              changedAt: h.changedAt,
              notes: h.notes,
              companyName: app.companyName,
              position: app.position,
            }
          : null;
      })
      .filter(Boolean)
      .sort((a, b) => b.changedAt.localeCompare(a.changedAt) || b.id - a.id)
      .slice(0, 8);

    return {
      data: {
        stats: {
          total: mine.length,
          applied: counts['Applied'],
          underReview: counts['Under Review'],
          shortlisted: counts['Shortlisted'],
          interviewScheduled: counts['Interview Scheduled'],
          selected: counts['Selected'],
          rejected: counts['Rejected'],
          withdrawn: counts['Withdrawn'],
        },
        statusBreakdown,
        monthlyTrend,
        upcomingInterviews,
        approachingDeadlines,
        expiredDeadlines,
        recentActivities,
      },
    };
  }

  if (upperMethod === 'GET' && pathname === '/dashboard/recent-applications') {
    const user = requireCurrentUser();
    const applications = readList(STORAGE_KEYS.internships)
      .filter((item) => item.studentId === user.id)
      .sort((a, b) => b.applicationDate.localeCompare(a.applicationDate) || b.id - a.id)
      .slice(0, 6);
    return { data: { applications } };
  }

  if (upperMethod === 'GET' && pathname === '/dashboard/notifications') {
    const user = requireCurrentUser();
    const alertDays = user.deadlineAlertDays || 3;
    const today = todayIsoDate();
    const soonDate = addDaysIsoDate(alertDays);
    const interviewWindow = addDaysIsoDate(7);

    const mine = readList(STORAGE_KEYS.internships).filter((item) => item.studentId === user.id);
    const interviews = readList(STORAGE_KEYS.interviews)
      .filter(
        (iv) =>
          iv.studentId === user.id &&
          iv.status === 'Scheduled' &&
          iv.interviewDate >= today &&
          iv.interviewDate <= interviewWindow
      )
      .map((iv) => {
        const app = mine.find((a) => a.id === iv.internshipId);
        return app ? { ...iv, companyName: app.companyName, position: app.position } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.interviewDate.localeCompare(b.interviewDate) || a.interviewTime.localeCompare(b.interviewTime));

    const closed = new Set(['Selected', 'Rejected', 'Withdrawn']);
    const approaching = mine
      .filter((app) => app.deadline && app.deadline >= today && app.deadline <= soonDate && !closed.has(app.status))
      .sort((a, b) => a.deadline.localeCompare(b.deadline));

    const expired = mine
      .filter((app) => app.deadline && app.deadline < today && !closed.has(app.status))
      .sort((a, b) => b.deadline.localeCompare(a.deadline));

    const items = [
      ...interviews.map((iv) => ({
        id: `interview-${iv.id}`,
        type: 'interview',
        title: `${iv.companyName} — ${iv.interviewRound}`,
        subtitle: `${iv.position} · ${iv.interviewDate} at ${iv.interviewTime} (${iv.interviewMode})`,
        date: iv.interviewDate,
        link: '/interviews',
      })),
      ...approaching.map((app) => ({
        id: `deadline-${app.id}`,
        type: 'deadline',
        title: `Deadline approaching: ${app.companyName}`,
        subtitle: `${app.position} · Due ${app.deadline}`,
        date: app.deadline,
        link: `/applications/${app.id}`,
      })),
      ...expired.map((app) => ({
        id: `expired-${app.id}`,
        type: 'expired',
        title: `Deadline passed: ${app.companyName}`,
        subtitle: `${app.position} · Expired ${app.deadline}`,
        date: app.deadline,
        link: `/applications/${app.id}`,
      })),
    ];

    return { data: { notifications: items } };
  }

  // ---------------- ADMIN ----------------
  if (upperMethod === 'GET' && pathname === '/admin/applications') {
    const user = requireCurrentUser();
    if (user.role !== 'admin') {
      throw new StaticApiError(403, 'You do not have permission to perform this action.');
    }

    const status = cleanString(params.status, 40);
    const search = cleanString(params.search, 160).toLowerCase();

    if (status && status !== 'All' && !APPLICATION_STATUSES.includes(status)) {
      throw new StaticApiError(400, 'Invalid status filter.');
    }

    const users = readList(STORAGE_KEYS.users);
    const userMap = new Map(users.map((u) => [u.id, u]));

    const applications = readList(STORAGE_KEYS.internships)
      .map((app) => {
        const student = userMap.get(app.studentId);
        if (!student) return null;
        return {
          id: app.id,
          studentId: app.studentId,
          studentName: student.fullName,
          studentEmail: student.email,
          rollNumber: student.rollNumber,
          department: student.department,
          degree: student.degree,
          college: student.college,
          companyName: app.companyName,
          companyLocation: app.companyLocation,
          position: app.position,
          internshipType: app.internshipType,
          stipend: app.stipend,
          applicationDate: app.applicationDate,
          deadline: app.deadline,
          applicationSource: app.applicationSource,
          status: app.status,
        };
      })
      .filter(Boolean)
      .filter((row) => {
        if (status && status !== 'All' && row.status !== status) return false;
        if (search) {
          const hay = `${row.studentName} ${row.rollNumber} ${row.companyName} ${row.position}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .sort((a, b) => b.applicationDate.localeCompare(a.applicationDate) || b.id - a.id);

    return {
      data: {
        applications,
        total: applications.length,
      },
    };
  }

  throw new StaticApiError(404, 'API endpoint not found.');
}
