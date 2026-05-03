// DOM manipulation and event binding

import { autoPopulateSalary, computeNewRegimeTax, computeOldRegimeTax, compareSalary, TAX_CONSTANTS } from './tax-engine.js';
import { formatINR, formatIndianNumber } from './formatter.js';
import { validateInputs } from './validator.js';

/** Debounce timer handle */
let debounceTimer = null;

/** Tracks which fields the user has manually edited */
const userModifiedFields = new Set();

/**
 * Reads a numeric value from an input element. Returns 0 for empty/invalid.
 * @param {string} id - Element ID
 * @returns {number}
 */
function readNumericInput(id) {
  const el = document.getElementById(id);
  if (!el || el.value.trim() === '') return 0;
  const val = Number(el.value);
  return Number.isFinite(val) ? val : NaN;
}

/**
 * Sets the value of an input element without triggering the change listener.
 * @param {string} id - Element ID
 * @param {number} value
 */
function setInputValue(id, value) {
  const el = document.getElementById(id);
  if (el) el.value = Math.round(value);
}

/**
 * Reads the currently selected tax regime.
 * @returns {'new'|'old'}
 */
function getSelectedRegime() {
  const checked = document.querySelector('input[name="regime"]:checked');
  return checked ? checked.value : 'new';
}

/**
 * Builds a SalaryInput object from the form.
 * @returns {import('./tax-engine.js').SalaryInput}
 */
function readSalaryInput() {
  return {
    ctc: readNumericInput('ctc'),
    basicSalary: readNumericInput('basicSalary'),
    hra: readNumericInput('hra'),
    specialAllowance: readNumericInput('specialAllowance'),
    employeePf: readNumericInput('employeePf'),
    professionalTax: readNumericInput('professionalTax'),
  };
}

/**
 * Builds an OldRegimeDeductions object from the form.
 * @returns {import('./tax-engine.js').OldRegimeDeductions}
 */
function readOldRegimeDeductions() {
  return {
    section80C: readNumericInput('section80C'),
    section80D: readNumericInput('section80D'),
    rentPaid: readNumericInput('rentPaid'),
    isMetroCity: document.getElementById('cityType')?.value === 'metro',
  };
}

// ---------------------------------------------------------------------------
// Auto-populate salary fields when CTC changes
// ---------------------------------------------------------------------------

/**
 * Auto-populates salary fields from CTC, preserving any user-modified fields.
 */
function handleCTCChange() {
  const ctc = readNumericInput('ctc');
  if (ctc <= 0 || !Number.isFinite(ctc)) return;

  const populated = autoPopulateSalary(ctc);

  // Basic and HRA are readonly — always update them from auto-populate
  setInputValue('basicSalary', populated.basicSalary);
  setInputValue('hra', populated.hra);
  if (!userModifiedFields.has('specialAllowance')) setInputValue('specialAllowance', populated.specialAllowance);

  // Update PF fields only if user hasn't manually changed them
  const epf = Math.round(populated.basicSalary * 0.12);
  if (!userModifiedFields.has('employeePf')) {
    setInputValue('employeePf', epf);
  }
}

// ---------------------------------------------------------------------------
// Validation display
// ---------------------------------------------------------------------------

/**
 * Displays inline validation errors and a summary.
 * @param {import('./validator.js').ValidationError[]} errors
 */
export function showValidationErrors(errors) {
  // Clear all previous inline errors
  document.querySelectorAll('.error-message').forEach(el => { el.textContent = ''; });
  document.querySelectorAll('.form-group input, .form-group select').forEach(el => {
    el.classList.remove('input-error');
  });

  const summary = document.getElementById('validation-summary');
  const list = document.getElementById('validation-errors');
  if (!summary || !list) return;

  if (errors.length === 0) {
    summary.hidden = true;
    list.innerHTML = '';
    return;
  }

  // Show inline errors
  for (const err of errors) {
    const inlineEl = document.getElementById(`${err.field}-error`);
    if (inlineEl) inlineEl.textContent = err.message;

    const inputEl = document.getElementById(err.field);
    if (inputEl) inputEl.classList.add('input-error');
  }

  // Show summary
  list.innerHTML = errors.map(e => `<li>${e.message}</li>`).join('');
  summary.hidden = false;
}

// ---------------------------------------------------------------------------
// Render results
// ---------------------------------------------------------------------------

/**
 * Sets text content of an element by ID.
 * @param {string} id
 * @param {string} text
 */
function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

/**
 * Renders the breakdown table for a single regime.
 * @param {'new'|'old'} regime
 * @param {import('./tax-engine.js').TaxResult} result
 * @param {import('./tax-engine.js').OldRegimeDeductions} [deductions]
 */
function renderBreakdown(regime, result, deductions) {
  const prefix = regime === 'new' ? 'new' : 'old';

  const rows = [
    ['gross', result.grossSalary],
    ['std-deduction', result.standardDeduction],
    ['taxable', result.taxableIncome],
    ['income-tax', result.incomeTax],
    ['surcharge', result.surcharge],
    ['cess', result.cess],
    ['total-tax', result.totalTax],
    ['epf', result.epfDeduction],
    ['pt', result.professionalTax],
    ['in-hand', result.annualInHand],
  ];

  for (const [key, annual] of rows) {
    setText(`${prefix}-${key}-annual`, formatIndianNumber(Math.round(annual)));
    setText(`${prefix}-${key}-monthly`, formatIndianNumber(Math.round(annual / 12)));
  }

  // Employer PF row
  setText(`${prefix}-employer-pf-annual`, formatIndianNumber(Math.round(result.employerEpf ?? 0)));
  setText(`${prefix}-employer-pf-monthly`, formatIndianNumber(Math.round((result.employerEpf ?? 0) / 12)));

  // Old regime extra rows
  if (regime === 'old' && deductions) {
    const section80C = Math.min(deductions.section80C, TAX_CONSTANTS.SECTION_80C_MAX);
    setText('old-80c-annual', formatIndianNumber(Math.round(section80C)));
    setText('old-80c-monthly', formatIndianNumber(Math.round(section80C / 12)));

    setText('old-80d-annual', formatIndianNumber(Math.round(deductions.section80D)));
    setText('old-80d-monthly', formatIndianNumber(Math.round(deductions.section80D / 12)));

    const hraExemption = result.totalDeductions - result.standardDeduction - section80C - deductions.section80D;
    setText('old-hra-exemption-annual', formatIndianNumber(Math.round(Math.max(hraExemption, 0))));
    setText('old-hra-exemption-monthly', formatIndianNumber(Math.round(Math.max(hraExemption, 0) / 12)));

    setText('old-total-deductions-annual', formatIndianNumber(Math.round(result.totalDeductions)));
    setText('old-total-deductions-monthly', formatIndianNumber(Math.round(result.totalDeductions / 12)));
  }
}

/**
 * Renders both regime results into the breakdown tables.
 * @param {import('./tax-engine.js').TaxResult} newResult
 * @param {import('./tax-engine.js').TaxResult} oldResult
 * @param {import('./tax-engine.js').OldRegimeDeductions} deductions
 */
export function renderResults(newResult, oldResult, deductions) {
  renderBreakdown('new', newResult);
  renderBreakdown('old', oldResult, deductions);
}

/**
 * Renders the comparison panel — highlights recommended regime and shows savings.
 * @param {import('./tax-engine.js').TaxResult} newResult
 * @param {import('./tax-engine.js').TaxResult} oldResult
 */
export function renderComparison(newResult, oldResult) {
  setText('new-regime-total-tax', formatINR(newResult.totalTax));
  setText('new-regime-monthly', formatINR(Math.round(newResult.monthlyInHand)));
  setText('old-regime-total-tax', formatINR(oldResult.totalTax));
  setText('old-regime-monthly', formatINR(Math.round(oldResult.monthlyInHand)));

  const newCard = document.getElementById('new-regime-summary');
  const oldCard = document.getElementById('old-regime-summary');
  newCard?.classList.remove('recommended');
  oldCard?.classList.remove('recommended');

  const savings = Math.abs(newResult.totalTax - oldResult.totalTax);
  const recommended = newResult.totalTax <= oldResult.totalTax ? 'new' : 'old';

  if (recommended === 'new') {
    newCard?.classList.add('recommended');
  } else {
    oldCard?.classList.add('recommended');
  }

  const recText = document.getElementById('recommendation-text');
  const savingsText = document.getElementById('savings-text');
  const savingsAmount = document.getElementById('savings-amount');
  const recRegime = document.getElementById('recommended-regime');

  if (savings === 0) {
    if (recText) recText.textContent = 'Both regimes result in the same tax liability.';
    if (savingsText) savingsText.hidden = true;
  } else {
    if (recText) recText.textContent = `The ${recommended === 'new' ? 'New' : 'Old'} Regime is recommended for you.`;
    if (savingsAmount) savingsAmount.textContent = formatINR(savings);
    if (recRegime) recRegime.textContent = `${recommended === 'new' ? 'New' : 'Old'} Regime`;
    if (savingsText) savingsText.hidden = false;
  }
}

/**
 * Resets all displayed results to zero.
 */
export function clearResults() {
  // Reset comparison panel
  setText('new-regime-total-tax', '₹0');
  setText('new-regime-monthly', '₹0');
  setText('old-regime-total-tax', '₹0');
  setText('old-regime-monthly', '₹0');

  const recText = document.getElementById('recommendation-text');
  if (recText) recText.textContent = 'Enter your salary details to see which regime saves you more.';
  const savingsText = document.getElementById('savings-text');
  if (savingsText) savingsText.hidden = true;

  document.getElementById('new-regime-summary')?.classList.remove('recommended');
  document.getElementById('old-regime-summary')?.classList.remove('recommended');

  // Reset all breakdown cells
  const prefixes = ['new', 'old'];
  const keys = [
    'gross', 'std-deduction', 'taxable', 'income-tax', 'surcharge',
    'cess', 'total-tax', 'epf', 'pt', 'in-hand',
  ];
  for (const p of prefixes) {
    for (const k of keys) {
      setText(`${p}-${k}-annual`, '0');
      setText(`${p}-${k}-monthly`, '0');
    }
  }
  // Old regime extra rows
  for (const k of ['80c', '80d', 'hra-exemption', 'total-deductions']) {
    setText(`old-${k}-annual`, '0');
    setText(`old-${k}-monthly`, '0');
  }
}

// ---------------------------------------------------------------------------
// Regime toggle
// ---------------------------------------------------------------------------

/**
 * Shows/hides old regime deduction fields based on selected regime.
 */
function toggleDeductionFields() {
  const deductionsSection = document.getElementById('old-regime-deductions');
  if (!deductionsSection) return;
  deductionsSection.hidden = getSelectedRegime() !== 'old';
}

// ---------------------------------------------------------------------------
// Core input change handler
// ---------------------------------------------------------------------------

/**
 * Main handler: reads form, validates, computes, renders.
 */
export function onInputChange() {
  const salaryInput = readSalaryInput();
  const deductions = readOldRegimeDeductions();

  // Check if all salary fields are zero/empty — treat as cleared
  const allZero = salaryInput.ctc === 0 && salaryInput.basicSalary === 0 &&
    salaryInput.hra === 0 && salaryInput.specialAllowance === 0;

  if (allZero) {
    showValidationErrors([]);
    clearResults();
    return;
  }

  // Validate
  const errors = validateInputs(salaryInput, deductions);
  const blockingErrors = errors.filter(e =>
    e.message !== 'Section 80C deduction capped at ₹1,50,000'
  );

  showValidationErrors(errors);

  if (blockingErrors.length > 0) {
    clearResults();
    return;
  }

  // Compute both regimes
  const newResult = computeNewRegimeTax(salaryInput);
  const oldResult = computeOldRegimeTax(salaryInput, deductions);
  renderResults(newResult, oldResult, deductions);
  renderComparison(newResult, oldResult);
}

// ---------------------------------------------------------------------------
// Debounced input handler
// ---------------------------------------------------------------------------

/**
 * Wraps onInputChange with a 300ms debounce.
 */
function debouncedInputChange() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(onInputChange, 300);
}

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------

/**
 * Initializes the UI: binds event listeners, sets up regime toggle.
 */
export function init() {
  const form = document.getElementById('tax-form');
  if (!form) return;

  // Track user-modified fields (only specialAllowance is user-editable now)
  const autoPopulatedFields = ['specialAllowance'];
  for (const fieldId of autoPopulatedFields) {
    const el = document.getElementById(fieldId);
    if (el) {
      el.addEventListener('input', () => {
        userModifiedFields.add(fieldId);
      });
    }
  }

  // Employee PF: mark as user-modified when changed
  const employeePfInput = document.getElementById('employeePf');
  if (employeePfInput) {
    employeePfInput.addEventListener('input', () => {
      userModifiedFields.add('employeePf');
      debouncedInputChange();
    });
  }

  // CTC input: auto-populate then recalculate
  const ctcInput = document.getElementById('ctc');
  if (ctcInput) {
    ctcInput.addEventListener('input', () => {
      handleCTCChange();
      debouncedInputChange();
    });
  }

  // All other numeric inputs: debounced recalculate
  const inputIds = [
    'specialAllowance',
    'professionalTax', 'section80C', 'section80D', 'rentPaid',
  ];
  for (const id of inputIds) {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', debouncedInputChange);
  }

  // City type select
  const cityType = document.getElementById('cityType');
  if (cityType) cityType.addEventListener('change', debouncedInputChange);

  // Regime toggle
  const regimeRadios = document.querySelectorAll('input[name="regime"]');
  for (const radio of regimeRadios) {
    radio.addEventListener('change', () => {
      toggleDeductionFields();
      onInputChange(); // immediate, no debounce for regime switch
    });
  }

  // Initial state
  toggleDeductionFields();
}
