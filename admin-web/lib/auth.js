/**
 * Email and password-based authentication
 * In production, replace with proper auth (Discord OAuth, Supabase Auth, etc.)
 */

export function checkAdminCredentials(email, password) {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  
  if (!adminEmail || !adminPassword) {
    console.warn('⚠️  ADMIN_EMAIL or ADMIN_PASSWORD not set - allowing all access');
    return true; // Allow access if credentials not set (development mode)
  }
  
  // Case-insensitive email comparison
  const emailMatch = email && adminEmail && email.toLowerCase().trim() === adminEmail.toLowerCase().trim();
  const passwordMatch = password === adminPassword;
  
  return emailMatch && passwordMatch;
}

export function checkAdminPassword(password) {
  // Legacy support - check password only
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword) {
    return true;
  }
  return password === adminPassword;
}

export function requireAuth(req) {
  const password = req.headers.get('x-admin-password') || req.cookies?.admin_password;
  if (!checkAdminPassword(password)) {
    throw new Error('Unauthorized');
  }
}
