// Indian number formatting (lakhs/crores)

/**
 * Formats a number in Indian numbering system without currency symbol.
 * Last group has 3 digits, subsequent groups have 2 digits.
 * e.g., 1234567 → "12,34,567"
 *
 * @param {number} value - The numeric value to format
 * @returns {string} Formatted string
 */
export function formatIndianNumber(value) {
  const num = Math.round(value);
  if (num < 0) return '-' + formatIndianNumber(-num);

  const str = String(num);
  if (str.length <= 3) return str;

  const lastThree = str.slice(-3);
  const remaining = str.slice(0, -3);
  const formatted = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',');

  return formatted + ',' + lastThree;
}

/**
 * Formats a number in Indian numbering system with INR symbol.
 * e.g., 1234567 → "₹12,34,567"
 *
 * @param {number} value - The numeric value to format
 * @returns {string} Formatted string with ₹ prefix
 */
export function formatINR(value) {
  return '₹' + formatIndianNumber(value);
}
