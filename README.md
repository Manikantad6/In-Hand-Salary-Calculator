# Indian Income Tax Calculator — FY 2025-26

A simple, client-side income tax calculator for Indian salaried employees. Supports both New and Old Tax Regimes as per Budget 2025.

## Features

- Calculate taxable income, annual tax, monthly tax, and monthly take-home
- Supports New Regime (FY 2025-26 slabs) and Old Regime
- Auto-calculates Employee PF (12% of Basic) — overridable
- Old Regime deductions: Section 80C, 80D, HRA exemption
- Section 87A rebate applied automatically
- Surcharge and Health & Education Cess (4%) included
- No backend, no dependencies — runs entirely in the browser

## Usage

Just open `simple.html` in any browser. No build step or server required.

```
indian-tax-calculator/
├── simple.html         # Main calculator UI
├── index.html          # Original detailed UI
├── css/
│   └── styles.css
├── js/
│   ├── tax-engine.js   # Pure tax computation functions
│   └── main.js
└── images/             # Illustrations
```

## Tax Slabs Used

### New Regime (FY 2025-26)

| Income Slab | Rate |
|---|---|
| Up to ₹4,00,000 | 0% |
| ₹4,00,001 – ₹8,00,000 | 5% |
| ₹8,00,001 – ₹12,00,000 | 10% |
| ₹12,00,001 – ₹16,00,000 | 15% |
| ₹16,00,001 – ₹20,00,000 | 20% |
| ₹20,00,001 – ₹24,00,000 | 25% |
| Above ₹24,00,000 | 30% |

- Standard Deduction: ₹75,000
- 87A Rebate: Up to ₹60,000 (for taxable income ≤ ₹12,00,000)

### Old Regime

| Income Slab | Rate |
|---|---|
| Up to ₹2,50,000 | 0% |
| ₹2,50,001 – ₹5,00,000 | 5% |
| ₹5,00,001 – ₹10,00,000 | 20% |
| Above ₹10,00,000 | 30% |

- Standard Deduction: ₹50,000
- 87A Rebate: Up to ₹12,500 (for taxable income ≤ ₹5,00,000)

## Assumptions

- Basic Salary = 40% of Gross
- HRA = 50% of Basic
- Employee PF = 12% of Basic (editable in UI)
- Professional Tax = ₹2,400/year (default)

## Disclaimer

This calculator provides estimates based on FY 2025-26 tax rules. Consult a qualified tax professional for exact figures.
