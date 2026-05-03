// Tax computation engine - pure functions

export const TAX_CONSTANTS = {
  NEW_REGIME_STANDARD_DEDUCTION: 75000,
  OLD_REGIME_STANDARD_DEDUCTION: 50000,
  SECTION_80C_MAX: 150000,
  EPF_RATE: 0.12,
  PROFESSIONAL_TAX_DEFAULT: 2400,
  CESS_RATE: 0.04,
  NEW_REGIME_87A_LIMIT: 1200000,
  NEW_REGIME_87A_REBATE: 60000,
  OLD_REGIME_87A_LIMIT: 500000,
  OLD_REGIME_87A_REBATE: 12500,
  METRO_HRA_PERCENT: 0.50,
  NON_METRO_HRA_PERCENT: 0.40,
  DEFAULT_BASIC_PERCENT: 0.40,
  DEFAULT_HRA_PERCENT: 0.50,
};

export const NEW_REGIME_SLABS = [
  { min: 0,        max: 400000,   rate: 0    },
  { min: 400001,   max: 800000,   rate: 0.05 },
  { min: 800001,   max: 1200000,  rate: 0.10 },
  { min: 1200001,  max: 1600000,  rate: 0.15 },
  { min: 1600001,  max: 2000000,  rate: 0.20 },
  { min: 2000001,  max: 2400000,  rate: 0.25 },
  { min: 2400001,  max: Infinity, rate: 0.30 },
];

export const OLD_REGIME_SLABS = [
  { min: 0,        max: 250000,   rate: 0    },
  { min: 250001,   max: 500000,   rate: 0.05 },
  { min: 500001,   max: 1000000,  rate: 0.20 },
  { min: 1000001,  max: Infinity, rate: 0.30 },
];

export const SURCHARGE_SLABS = [
  { min: 0,        max: 5000000,   rate: 0    },
  { min: 5000001,  max: 10000000,  rate: 0.10 },
  { min: 10000001, max: 20000000,  rate: 0.15 },
  { min: 20000001, max: Infinity,  rate: 0.25 },
];

export function autoPopulateSalary(ctc) {
  const basicSalary = ctc * TAX_CONSTANTS.DEFAULT_BASIC_PERCENT;
  const hra = basicSalary * TAX_CONSTANTS.DEFAULT_HRA_PERCENT;
  const specialAllowance = ctc - basicSalary - hra;
  return { ctc, basicSalary, hra, specialAllowance };
}

export function computeEPF(basicSalary) {
  return Math.round(basicSalary * TAX_CONSTANTS.EPF_RATE);
}

function computeSlabTax(taxableIncome, slabs) {
  let tax = 0;
  for (const slab of slabs) {
    if (taxableIncome < slab.min) break;
    const lowerBound = slab.min > 0 ? slab.min - 1 : 0;
    const incomeInSlab = Math.min(taxableIncome, slab.max) - lowerBound;
    tax += incomeInSlab * slab.rate;
  }
  return Math.round(tax);
}

export function computeSurcharge(taxableIncome, incomeTax) {
  for (const slab of SURCHARGE_SLABS) {
    if (taxableIncome >= slab.min && taxableIncome <= slab.max) {
      return Math.round(incomeTax * slab.rate);
    }
  }
  return 0;
}

export function computeCess(incomeTax, surcharge) {
  return Math.round((incomeTax + surcharge) * TAX_CONSTANTS.CESS_RATE);
}

export function computeHRAExemption(basicSalary, hra, rentPaid, isMetroCity) {
  const rentMinusBasic = rentPaid - 0.10 * basicSalary;
  const hraPercent = isMetroCity ? TAX_CONSTANTS.METRO_HRA_PERCENT : TAX_CONSTANTS.NON_METRO_HRA_PERCENT;
  const percentOfBasic = basicSalary * hraPercent;
  return Math.max(Math.min(hra, rentMinusBasic, percentOfBasic), 0);
}

export function computeInHandSalary(grossSalary, totalTax, employeeEpf, professionalTax) {
  const annual = grossSalary - totalTax - employeeEpf - professionalTax;
  return { annual, monthly: annual / 12 };
}

export function computeNewRegimeTax(salaryInput) {
  const { basicSalary, hra, specialAllowance, employeePf } = salaryInput;
  const grossSalary = basicSalary + hra + specialAllowance;
  const standardDeduction = TAX_CONSTANTS.NEW_REGIME_STANDARD_DEDUCTION;
  const taxableIncome = Math.max(grossSalary - standardDeduction, 0);
  let incomeTax = computeSlabTax(taxableIncome, NEW_REGIME_SLABS);
  if (taxableIncome <= TAX_CONSTANTS.NEW_REGIME_87A_LIMIT) {
    incomeTax = Math.max(incomeTax - TAX_CONSTANTS.NEW_REGIME_87A_REBATE, 0);
  }
  const surcharge = computeSurcharge(taxableIncome, incomeTax);
  const cess = computeCess(incomeTax, surcharge);
  const totalTax = incomeTax + surcharge + cess;
  const epfDeduction = (employeePf !== undefined && employeePf !== null && employeePf !== '') ? Number(employeePf) : computeEPF(basicSalary);
  const professionalTax = TAX_CONSTANTS.PROFESSIONAL_TAX_DEFAULT;
  const { annual: annualInHand, monthly: monthlyInHand } = computeInHandSalary(grossSalary, totalTax, epfDeduction, professionalTax);
  return { grossSalary, standardDeduction, totalDeductions: standardDeduction, taxableIncome, incomeTax, surcharge, cess, totalTax, epfDeduction, professionalTax, annualInHand, monthlyInHand };
}

export function computeOldRegimeTax(salaryInput, oldRegimeDeductions) {
  const { basicSalary, hra, specialAllowance, employeePf } = salaryInput;
  const grossSalary = basicSalary + hra + specialAllowance;
  const standardDeduction = TAX_CONSTANTS.OLD_REGIME_STANDARD_DEDUCTION;
  const section80C = Math.min(oldRegimeDeductions.section80C, TAX_CONSTANTS.SECTION_80C_MAX);
  const section80D = oldRegimeDeductions.section80D;
  const hraExemption = computeHRAExemption(basicSalary, hra, oldRegimeDeductions.rentPaid, oldRegimeDeductions.isMetroCity);
  const totalDeductions = standardDeduction + section80C + section80D + hraExemption;
  const taxableIncome = Math.max(grossSalary - totalDeductions, 0);
  let incomeTax = computeSlabTax(taxableIncome, OLD_REGIME_SLABS);
  if (taxableIncome <= TAX_CONSTANTS.OLD_REGIME_87A_LIMIT) {
    incomeTax = Math.max(incomeTax - TAX_CONSTANTS.OLD_REGIME_87A_REBATE, 0);
  }
  const surcharge = computeSurcharge(taxableIncome, incomeTax);
  const cess = computeCess(incomeTax, surcharge);
  const totalTax = incomeTax + surcharge + cess;
  const epfDeduction = (employeePf !== undefined && employeePf !== null && employeePf !== '') ? Number(employeePf) : computeEPF(basicSalary);
  const professionalTax = TAX_CONSTANTS.PROFESSIONAL_TAX_DEFAULT;
  const { annual: annualInHand, monthly: monthlyInHand } = computeInHandSalary(grossSalary, totalTax, epfDeduction, professionalTax);
  return { grossSalary, standardDeduction, totalDeductions, taxableIncome, incomeTax, surcharge, cess, totalTax, epfDeduction, professionalTax, annualInHand, monthlyInHand };
}

export function compareSalary(salaryInput, oldRegimeDeductions) {
  const newRegime = computeNewRegimeTax(salaryInput);
  const oldRegime = computeOldRegimeTax(salaryInput, oldRegimeDeductions);
  const recommendedRegime = newRegime.totalTax <= oldRegime.totalTax ? 'new' : 'old';
  const savings = Math.abs(newRegime.totalTax - oldRegime.totalTax);
  return { input: salaryInput, newRegime, oldRegime, recommendedRegime, savings };
}
