// Input validation logic

import { TAX_CONSTANTS } from './tax-engine.js';

/**
 * @typedef {Object} ValidationError
 * @property {string} field - The field name that has the error
 * @property {string} message - Human-readable error message
 */

/**
 * Checks whether a value is a finite number (not NaN, not Infinity, not a non-number type).
 * @param {*} value
 * @returns {boolean}
 */
function isValidNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Validates all salary inputs and deductions.
 * Returns an array of ValidationError objects (empty if everything is valid).
 *
 * NOTE: If section80C exceeds the statutory cap, this function mutates
 * deductions.section80C to the cap and returns an info-level message.
 *
 * @param {import('./tax-engine.js').SalaryInput} salaryInput
 * @param {import('./tax-engine.js').OldRegimeDeductions} deductions
 * @returns {ValidationError[]}
 */
export function validateInputs(salaryInput, deductions) {
  const errors = [];

  // --- Salary field validations ---

  const salaryFields = [
    { key: 'ctc', label: 'Gross Salary / CTC' },
    { key: 'specialAllowance', label: 'Special Allowance' },
  ];

  for (const { key, label } of salaryFields) {
    const value = salaryInput[key];

    if (!isValidNumber(value)) {
      errors.push({ field: key, message: `${label}: Please enter a valid number` });
      continue;
    }

    if (value < 0) {
      if (key === 'ctc') {
        errors.push({ field: 'ctc', message: 'CTC must be a positive number' });
      } else {
        errors.push({ field: key, message: `${label} must be a positive number` });
      }
    }
  }

  // --- Deduction field validations ---

  const deductionFields = [
    { key: 'section80C', label: 'Section 80C' },
    { key: 'section80D', label: 'Section 80D' },
    { key: 'rentPaid', label: 'Rent Paid' },
  ];

  for (const { key, label } of deductionFields) {
    const value = deductions[key];

    if (!isValidNumber(value)) {
      errors.push({ field: key, message: `${label}: Please enter a valid number` });
      continue;
    }

    if (value < 0) {
      errors.push({ field: key, message: `${label} must be a positive number` });
    }
  }

  // Auto-cap Section 80C at 1,50,000 with info message
  if (
    isValidNumber(deductions.section80C) &&
    deductions.section80C > TAX_CONSTANTS.SECTION_80C_MAX
  ) {
    deductions.section80C = TAX_CONSTANTS.SECTION_80C_MAX;
    errors.push({
      field: 'section80C',
      message: 'Section 80C deduction capped at ₹1,50,000',
    });
  }

  return errors;
}
