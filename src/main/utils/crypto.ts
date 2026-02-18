import CryptoJS from 'crypto-js';

const SECRET_SALT = process.env.SECRET_SALT || 'creativetax-license-salt-change-me';

export function hashPassword(password: string): string {
  return CryptoJS.SHA256(password + SECRET_SALT).toString();
}

export function verifyPassword(password: string, hash: string): boolean {
  return hashPassword(password) === hash;
}

export function generateLicenseSignature(licenseKey: string, expiryDate: string, status: string): string {
  return CryptoJS.SHA256(licenseKey + expiryDate + status + SECRET_SALT).toString();
}

export function verifyLicenseSignature(
  licenseKey: string,
  expiryDate: string,
  status: string,
  signature: string
): boolean {
  return generateLicenseSignature(licenseKey, expiryDate, status) === signature;
}
