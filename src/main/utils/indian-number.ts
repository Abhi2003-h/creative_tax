/**
 * Format number in Indian numbering system (lakhs/crores)
 * e.g., 1234567.89 → "12,34,567.89"
 */
export function formatIndianNumber(num: number, decimalPlaces: number = 2): string {
  if (num === 0) return '0.00';

  const isNegative = num < 0;
  const absNum = Math.abs(num);
  const parts = absNum.toFixed(decimalPlaces).split('.');
  const intPart = parts[0];
  const decPart = parts[1];

  let formatted = '';
  const len = intPart.length;

  if (len <= 3) {
    formatted = intPart;
  } else {
    // Last 3 digits
    formatted = intPart.substring(len - 3);
    let remaining = intPart.substring(0, len - 3);

    // Group remaining digits in pairs
    while (remaining.length > 2) {
      formatted = remaining.substring(remaining.length - 2) + ',' + formatted;
      remaining = remaining.substring(0, remaining.length - 2);
    }
    if (remaining.length > 0) {
      formatted = remaining + ',' + formatted;
    }
  }

  const result = decPart ? `${formatted}.${decPart}` : formatted;
  return isNegative ? `-${result}` : result;
}

/**
 * Parse Indian formatted number back to number
 * e.g., "12,34,567.89" → 1234567.89
 */
export function parseIndianNumber(str: string): number {
  if (!str) return 0;
  const cleaned = str.replace(/,/g, '').trim();
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

/**
 * Convert number to words (Indian English)
 * Used for invoice amounts in words
 */
export function numberToWords(num: number): string {
  if (num === 0) return 'Zero';

  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const isNegative = num < 0;
  num = Math.abs(num);

  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);

  function convertChunk(n: number): string {
    if (n === 0) return '';
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
    return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' and ' + convertChunk(n % 100) : '');
  }

  let result = '';
  if (rupees >= 10000000) {
    result += convertChunk(Math.floor(rupees / 10000000)) + ' Crore ';
    num = rupees % 10000000;
  } else {
    num = rupees;
  }
  if (num >= 100000) {
    result += convertChunk(Math.floor(num / 100000)) + ' Lakh ';
    num = num % 100000;
  }
  if (num >= 1000) {
    result += convertChunk(Math.floor(num / 1000)) + ' Thousand ';
    num = num % 1000;
  }
  if (num > 0) {
    result += convertChunk(num);
  }

  result = result.trim();
  if (!result) result = 'Zero';

  let words = (isNegative ? 'Minus ' : '') + 'Rupees ' + result;
  if (paise > 0) {
    words += ' and ' + convertChunk(paise) + ' Paise';
  }
  words += ' Only';

  return words;
}
