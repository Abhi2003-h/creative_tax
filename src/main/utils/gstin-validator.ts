/**
 * GSTIN Format: 2-digit state code + 10-digit PAN + 1 entity code + 1 Z + 1 checksum
 * Example: 27AAPFU0939F1ZV
 */

const VALID_STATE_CODES: Record<string, string> = {
  '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab',
  '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana',
  '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh',
  '10': 'Bihar', '11': 'Sikkim', '12': 'Arunachal Pradesh',
  '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram',
  '16': 'Tripura', '17': 'Meghalaya', '18': 'Assam',
  '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha',
  '22': 'Chhattisgarh', '23': 'Madhya Pradesh', '24': 'Gujarat',
  '25': 'Daman & Diu', '26': 'Dadra & Nagar Haveli', '27': 'Maharashtra',
  '28': 'Andhra Pradesh', '29': 'Karnataka', '30': 'Goa',
  '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu',
  '34': 'Puducherry', '35': 'Andaman & Nicobar', '36': 'Telangana',
  '37': 'Andhra Pradesh (New)', '38': 'Ladakh',
  '96': 'Other Countries', '97': 'Other Territory',
};

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const CHECKSUM_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface GSTINValidation {
  isValid: boolean;
  stateCode: string;
  stateName: string;
  pan: string;
  errors: string[];
}

export function validateGSTIN(gstin: string): GSTINValidation {
  const errors: string[] = [];
  const trimmed = (gstin || '').trim().toUpperCase();

  if (!trimmed) {
    return { isValid: false, stateCode: '', stateName: '', pan: '', errors: ['GSTIN is required'] };
  }

  if (trimmed.length !== 15) {
    errors.push('GSTIN must be exactly 15 characters');
  }

  if (!GSTIN_REGEX.test(trimmed)) {
    errors.push('GSTIN format is invalid');
  }

  const stateCode = trimmed.substring(0, 2);
  const stateName = VALID_STATE_CODES[stateCode] || '';
  if (!stateName) {
    errors.push(`Invalid state code: ${stateCode}`);
  }

  const pan = trimmed.substring(2, 12);

  // Checksum verification
  if (trimmed.length === 15) {
    const expectedChecksum = calculateGSTINChecksum(trimmed.substring(0, 14));
    if (expectedChecksum !== trimmed[14]) {
      errors.push('Checksum digit is invalid');
    }
  }

  return {
    isValid: errors.length === 0,
    stateCode,
    stateName,
    pan,
    errors,
  };
}

function calculateGSTINChecksum(gstinWithoutChecksum: string): string {
  let total = 0;
  for (let i = 0; i < 14; i++) {
    const charIndex = CHECKSUM_CHARS.indexOf(gstinWithoutChecksum[i]);
    const factor = (i % 2 === 0) ? 1 : 2;
    const product = charIndex * factor;
    total += Math.floor(product / 36) + (product % 36);
  }
  const remainder = total % 36;
  const checksumIndex = (36 - remainder) % 36;
  return CHECKSUM_CHARS[checksumIndex];
}

export function getStateFromGSTIN(gstin: string): { code: string; name: string } {
  const code = gstin.substring(0, 2);
  return { code, name: VALID_STATE_CODES[code] || 'Unknown' };
}

export function getStates(): Array<{ code: string; name: string }> {
  return Object.entries(VALID_STATE_CODES).map(([code, name]) => ({ code, name }));
}
