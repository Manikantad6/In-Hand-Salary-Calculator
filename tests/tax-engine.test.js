import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  TAX_CONSTANTS,
  NEW_REGIME_SLABS,
  OLD_REGIME_SLABS,
  SURCHARGE_SLABS,
  autoPopulateSalary,
  computeSurcharge,
  computeCess,
  computeHRAExemption,
  computeEPF,
  computeInHandSalary,
  computeNewRegimeTax,
  computeOldRegimeTax,
  compareSalary,
} from '../js/tax-engine.js';

describe('TAX_CONSTANTS', () => {
  it('should have correct new regime standard deduction', () => {
    expect(TAX_CONSTANTS.NEW_REGIME_STANDARD_DEDUCTION).toBe(75000);
  });

  it('should have correct old regime standard deduction', () => {
    expect(TAX_CONSTANTS.OLD_REGIME_STANDARD_DEDUCTION).toBe(50000);
  });

  it('should have correct EPF rate', () => {
    expect(TAX_CONSTANTS.EPF_RATE).toBe(0.12);
  });

  it('should have correct cess rate', () => {
    expect(TAX_CONSTANTS.CESS_RATE).toBe(0.04);
  });

  it('should have FY 2025-26 new regime 87A limit of 12L', () => {
    expect(TAX_CONSTANTS.NEW_REGIME_87A_LIMIT).toBe(1200000);
  });
});

describe('Slab configurations', () => {
  it('NEW_REGIME_SLABS should have 7 slabs (FY 2025-26)', () => {
    expect(NEW_REGIME_SLABS).toHaveLength(7);
    expect(NEW_REGIME_SLABS[0].rate).toBe(0);
    expect(NEW_REGIME_SLABS[6].rate).toBe(0.30);
  });

  it('OLD_REGIME_SLABS should have 4 slabs', () => {
    expect(OLD_REGIME_SLABS).toHaveLength(4);
    expect(OLD_REGIME_SLABS[0].rate).toBe(0);
    expect(OLD_REGIME_SLABS[3].rate).toBe(0.30);
  });

  it('SURCHARGE_SLABS should have 4 slabs', () => {
    expect(SURCHARGE_SLABS).toHaveLength(4);
    expect(SURCHARGE_SLABS[0].rate).toBe(0);
    expect(SURCHARGE_SLABS[3].rate).toBe(0.25);
  });
});

describe('autoPopulateSalary', () => {
  it('should compute correct components for gross of 10,00,000', () => {
    const result = autoPopulateSalary(1000000);
    expect(result.ctc).toBe(1000000);
    expect(result.basicSalary).toBe(400000);
    expect(result.hra).toBe(200000);
    expect(result.specialAllowance).toBe(400000);
  });

  it('should ensure gross components sum to CTC', () => {
    const result = autoPopulateSalary(1500000);
    const grossSum = result.basicSalary + result.hra + result.specialAllowance;
    expect(grossSum).toBeCloseTo(1500000);
  });

  it('should handle zero CTC', () => {
    const result = autoPopulateSalary(0);
    expect(result.basicSalary).toBe(0);
    expect(result.hra).toBe(0);
    expect(result.specialAllowance).toBe(0);
  });
});

describe('computeEPF', () => {
  it('should compute 12% of basic with no cap', () => {
    expect(computeEPF(1524276)).toBe(Math.round(1524276 * 0.12)); // 182913
  });

  it('should compute 12% of basic for low basic', () => {
    expect(computeEPF(120000)).toBe(14400);
  });

  it('should return 0 for zero basic', () => {
    expect(computeEPF(0)).toBe(0);
  });
});

describe('computeSurcharge', () => {
  it('should return 0 for taxable income <= 50L', () => {
    expect(computeSurcharge(4000000, 100000)).toBe(0);
  });

  it('should return 10% for taxable income 50L-1Cr', () => {
    expect(computeSurcharge(7000000, 100000)).toBe(10000);
  });

  it('should return 15% for taxable income 1Cr-2Cr', () => {
    expect(computeSurcharge(15000000, 100000)).toBe(15000);
  });

  it('should return 25% for taxable income > 2Cr', () => {
    expect(computeSurcharge(25000000, 100000)).toBe(25000);
  });
});

describe('computeCess', () => {
  it('should compute 4% of (incomeTax + surcharge)', () => {
    expect(computeCess(100000, 10000)).toBe(4400);
  });

  it('should return 0 when both inputs are 0', () => {
    expect(computeCess(0, 0)).toBe(0);
  });
});

describe('computeHRAExemption', () => {
  it('should return minimum of three components for metro city', () => {
    // min(200000, 180000-40000=140000, 200000) = 140000
    expect(computeHRAExemption(400000, 200000, 180000, true)).toBe(140000);
  });

  it('should use 40% for non-metro city', () => {
    // min(200000, 140000, 160000) = 140000
    expect(computeHRAExemption(400000, 200000, 180000, false)).toBe(140000);
  });

  it('should clamp to 0 when rent minus 10% basic is negative', () => {
    expect(computeHRAExemption(400000, 200000, 10000, true)).toBe(0);
  });

  it('should return 0 when rent is 0', () => {
    expect(computeHRAExemption(400000, 200000, 0, true)).toBe(0);
  });
});

describe('computeInHandSalary', () => {
  it('should compute annual and monthly correctly', () => {
    const result = computeInHandSalary(1200000, 100000, 21600, 2500);
    expect(result.annual).toBe(1200000 - 100000 - 21600 - 2500);
    expect(result.monthly).toBe(result.annual / 12);
  });
});

describe('computeNewRegimeTax (FY 2025-26)', () => {
  it('should return zero tax for gross 12,75,000 (87A rebate covers full tax)', () => {
    // taxable = 1275000 - 75000 = 1200000
    // slab tax: 0-4L:0, 4-8L:20000, 8-12L:40000 = 60000
    // 87A rebate: taxable <= 12L → rebate 60000 → tax = 0
    const input = autoPopulateSalary(1275000);
    const result = computeNewRegimeTax(input);
    expect(result.taxableIncome).toBe(1200000);
    expect(result.incomeTax).toBe(0);
    expect(result.totalTax).toBe(0);
  });

  it('should apply correct slabs for gross 30,48,551', () => {
    // taxable = 3048551 - 75000 = 2973551
    // 0-4L:0, 4-8L:20000, 8-12L:40000, 12-16L:60000, 16-20L:80000, 20-24L:100000
    // 24L+: (2973551-2400000)*0.30 = 172065
    // total slab tax = 472065, cess = 18883, total = 490948
    const input = {
      ctc: 3048551,
      basicSalary: 1524276,
      hra: 609710,
      specialAllowance: 914565,
    };
    const result = computeNewRegimeTax(input);
    expect(result.grossSalary).toBe(3048551);
    expect(result.taxableIncome).toBe(2973551);
    expect(result.incomeTax).toBe(472065);
    expect(result.surcharge).toBe(0);
    expect(result.cess).toBe(18883);
    expect(result.totalTax).toBe(490948);
  });

  it('should handle zero salary', () => {
    const input = { ctc: 0, basicSalary: 0, hra: 0, specialAllowance: 0 };
    const result = computeNewRegimeTax(input);
    expect(result.grossSalary).toBe(0);
    expect(result.taxableIncome).toBe(0);
    expect(result.incomeTax).toBe(0);
    expect(result.totalTax).toBe(0);
  });

  it('should return all TaxResult fields', () => {
    const result = computeNewRegimeTax(autoPopulateSalary(1000000));
    expect(result).toHaveProperty('grossSalary');
    expect(result).toHaveProperty('standardDeduction');
    expect(result).toHaveProperty('totalDeductions');
    expect(result).toHaveProperty('taxableIncome');
    expect(result).toHaveProperty('incomeTax');
    expect(result).toHaveProperty('surcharge');
    expect(result).toHaveProperty('cess');
    expect(result).toHaveProperty('totalTax');
    expect(result).toHaveProperty('epfDeduction');
    expect(result).toHaveProperty('professionalTax');
    expect(result).toHaveProperty('annualInHand');
    expect(result).toHaveProperty('monthlyInHand');
  });
});

describe('computeOldRegimeTax', () => {
  it('should return correct result for 10L salary with deductions', () => {
    const input = { ctc: 1000000, basicSalary: 400000, hra: 200000, specialAllowance: 400000 };
    const deductions = { section80C: 150000, section80D: 25000, rentPaid: 180000, isMetroCity: true };
    const result = computeOldRegimeTax(input, deductions);
    expect(result.grossSalary).toBe(1000000);
    expect(result.standardDeduction).toBe(50000);
    // HRA: min(200000, 140000, 200000) = 140000
    // totalDeductions = 50000 + 150000 + 25000 + 140000 = 365000
    expect(result.totalDeductions).toBe(365000);
    expect(result.taxableIncome).toBe(635000);
    // slab: 0-2.5L:0, 2.5-5L:12500, 5-6.35L:27000 = 39500
    expect(result.incomeTax).toBe(39500);
  });

  it('should apply 87A rebate for taxable income <= 5L', () => {
    const input = { ctc: 600000, basicSalary: 240000, hra: 120000, specialAllowance: 240000 };
    const deductions = { section80C: 150000, section80D: 0, rentPaid: 0, isMetroCity: false };
    const result = computeOldRegimeTax(input, deductions);
    expect(result.taxableIncome).toBe(400000);
    expect(result.incomeTax).toBe(0);
    expect(result.totalTax).toBe(0);
  });

  it('should cap Section 80C at 1,50,000', () => {
    const input = { ctc: 1500000, basicSalary: 600000, hra: 300000, specialAllowance: 600000 };
    const deductions = { section80C: 200000, section80D: 0, rentPaid: 0, isMetroCity: false };
    const result = computeOldRegimeTax(input, deductions);
    expect(result.totalDeductions).toBe(200000);
  });

  it('should handle zero deductions', () => {
    const input = autoPopulateSalary(1000000);
    const deductions = { section80C: 0, section80D: 0, rentPaid: 0, isMetroCity: false };
    const result = computeOldRegimeTax(input, deductions);
    expect(result.totalDeductions).toBe(50000);
  });
});

const arbSalaryInput = fc
  .record({
    ctc: fc.integer({ min: 0, max: 50000000 }),
    basicPercent: fc.integer({ min: 10, max: 60 }),
    hraPercent: fc.integer({ min: 0, max: 50 }),
  })
  .map(({ ctc, basicPercent, hraPercent }) => {
    const basicSalary = Math.round((ctc * basicPercent) / 100);
    const hra = Math.round((basicSalary * hraPercent) / 100);
    const specialAllowance = Math.max(ctc - basicSalary - hra, 0);
    return { ctc, basicSalary, hra, specialAllowance };
  });

const arbOldRegimeDeductions = fc.record({
  section80C: fc.integer({ min: 0, max: 200000 }),
  section80D: fc.integer({ min: 0, max: 100000 }),
  rentPaid: fc.integer({ min: 0, max: 1200000 }),
  isMetroCity: fc.boolean(),
});

describe('Property 12: Regime comparison correctness', () => {
  it('recommendedRegime is the regime with lower totalTax and savings equals the absolute difference', () => {
    fc.assert(
      fc.property(arbSalaryInput, arbOldRegimeDeductions, (salaryInput, deductions) => {
        const result = compareSalary(salaryInput, deductions);

        if (result.newRegime.totalTax <= result.oldRegime.totalTax) {
          expect(result.recommendedRegime).toBe('new');
        } else {
          expect(result.recommendedRegime).toBe('old');
        }

        const expectedSavings = Math.abs(result.newRegime.totalTax - result.oldRegime.totalTax);
        expect(result.savings).toBe(expectedSavings);
      }),
      { numRuns: 100 }
    );
  });
});
