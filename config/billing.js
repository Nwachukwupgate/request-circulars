const PRICING = {
  NGN: {
    starter: { monthly: 50000, yearly: 480000 },
    professional: { monthly: 120000, yearly: 1150000 },
    enterprise: { monthly: 250000, yearly: 2400000 },
  },
  USD: {
    starter: { monthly: 250, yearly: 2400 },
    professional: { monthly: 500, yearly: 4800 },
    enterprise: { monthly: 1000, yearly: 9600 },
  },
  GBP: {
    starter: { monthly: 250, yearly: 2400 },
    professional: { monthly: 500, yearly: 4800 },
    enterprise: { monthly: 1000, yearly: 9600 },
  },
};

/** One-time perpetual license — not shown on public marketing pages (4× yearly). */
const LIFETIME_PRICING = {
  NGN: {
    starter: 1920000,
    professional: 4600000,
    enterprise: 9600000,
  },
  USD: {
    starter: 9600,
    professional: 19200,
    enterprise: 38400,
  },
  GBP: {
    starter: 9600,
    professional: 19200,
    enterprise: 38400,
  },
};

/** Matches internalops marketing site regional pricing groups */
const AFRICAN_COUNTRIES = [
  'DZ', 'AO', 'BJ', 'BW', 'BF', 'BI', 'CM', 'CV', 'CF', 'TD', 'KM', 'CD', 'DJ', 'EG',
  'GQ', 'ER', 'SZ', 'ET', 'GA', 'GM', 'GH', 'GN', 'GW', 'KE', 'LS', 'LR', 'LY', 'MG',
  'MW', 'ML', 'MR', 'MU', 'YT', 'MA', 'MZ', 'NA', 'NE', 'NG', 'RW', 'RE', 'SH', 'ST',
  'SN', 'SC', 'SL', 'SO', 'ZA', 'SS', 'SD', 'TZ', 'TG', 'TN', 'UG', 'EH', 'ZM', 'ZW',
];

const UK_COUNTRIES = ['GB', 'UK'];

const REGION_LABELS = {
  africa: 'Africa',
  uk: 'United Kingdom',
  usa: 'United States & International',
};

const PLAN_LIMITS = {
  starter: {
    maxUsers: 15,
    maxDepartments: 3,
    features: {
      kpiManagement: false,
      apiAccess: false,
      advancedAnalytics: false,
      customWorkflows: false,
      auditLogs: false,
      sso: false,
      aiInsights: false,
    },
  },
  professional: {
    maxUsers: 50,
    maxDepartments: null,
    features: {
      kpiManagement: true,
      apiAccess: false,
      advancedAnalytics: true,
      customWorkflows: true,
      auditLogs: true,
      sso: false,
      aiInsights: false,
    },
  },
  enterprise: {
    maxUsers: null,
    maxDepartments: null,
    features: {
      kpiManagement: true,
      apiAccess: true,
      advancedAnalytics: true,
      customWorkflows: true,
      auditLogs: true,
      sso: true,
      aiInsights: true,
    },
  },
};

function resolveCurrencyFromCountry(countryCode) {
  if (!countryCode) {
    return 'USD';
  }

  const code = String(countryCode).toUpperCase();

  if (AFRICAN_COUNTRIES.includes(code)) {
    return 'NGN';
  }

  if (UK_COUNTRIES.includes(code)) {
    return 'GBP';
  }

  return 'USD';
}

function getRegionFromCurrency(currency) {
  if (currency === 'NGN') return 'africa';
  if (currency === 'GBP') return 'uk';
  return 'usa';
}

function getRegionFromCountry(countryCode) {
  return getRegionFromCurrency(resolveCurrencyFromCountry(countryCode));
}

function getRegionLabel(region) {
  return REGION_LABELS[region] || REGION_LABELS.usa;
}

function resolveCompanyCurrency(company) {
  if (company?.currency) {
    return company.currency;
  }
  return resolveCurrencyFromCountry(company?.country);
}

function getPricingForCompany(company) {
  const currency = resolveCompanyCurrency(company);
  const region = getRegionFromCurrency(currency);

  return {
    currency,
    region,
    regionLabel: getRegionLabel(region),
    pricing: PRICING[currency] || PRICING.USD,
  };
}

function getLifetimeAmount(company) {
  const { currency } = getPricingForCompany(company);
  const overrides = company?.settings?.lifetimePriceOverrides;
  const plan = company.subscriptionPlan || 'starter';

  if (overrides && overrides[plan] != null) {
    return Number(overrides[plan]);
  }

  const lifetimePricing = LIFETIME_PRICING[currency] || LIFETIME_PRICING.USD;
  return lifetimePricing[plan] || lifetimePricing.starter;
}

function getPlanAmount(company, billingType = company?.billingType) {
  if (billingType === 'lifetime') {
    return getLifetimeAmount(company);
  }

  const { currency, pricing } = getPricingForCompany(company);
  const planPricing = pricing[company.subscriptionPlan] || pricing.starter;
  return planPricing[company.billingCycle] || planPricing.monthly;
}

/** Paystack expects amount in smallest currency unit (kobo / cents). */
function toPaystackAmount(amount, currency) {
  const numeric = Number(amount);
  if (['NGN', 'USD', 'GBP', 'GHS', 'ZAR', 'KES'].includes(currency)) {
    return Math.round(numeric * 100);
  }
  return Math.round(numeric * 100);
}

function fromPaystackAmount(amount, currency) {
  const numeric = Number(amount);
  if (['NGN', 'USD', 'GBP', 'GHS', 'ZAR', 'KES'].includes(currency)) {
    return numeric / 100;
  }
  return numeric / 100;
}

module.exports = {
  PRICING,
  LIFETIME_PRICING,
  PLAN_LIMITS,
  AFRICAN_COUNTRIES,
  UK_COUNTRIES,
  REGION_LABELS,
  resolveCurrencyFromCountry,
  getRegionFromCountry,
  getRegionFromCurrency,
  getRegionLabel,
  resolveCompanyCurrency,
  getPricingForCompany,
  getPlanAmount,
  getLifetimeAmount,
  toPaystackAmount,
  fromPaystackAmount,
};
