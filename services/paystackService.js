const axios = require('axios');
const crypto = require('crypto');
const { toPaystackAmount } = require('../config/billing');

const PAYSTACK_BASE_URL = 'https://api.paystack.co';

function getSecretKey() {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) {
    throw new Error('PAYSTACK_SECRET_KEY is not configured');
  }
  return key;
}

function getPublicKey() {
  return process.env.PAYSTACK_PUBLIC_KEY || '';
}

function paystackClient() {
  return axios.create({
    baseURL: PAYSTACK_BASE_URL,
    headers: {
      Authorization: `Bearer ${getSecretKey()}`,
      'Content-Type': 'application/json',
    },
  });
}

function generatePaymentReference(companyId) {
  const suffix = crypto.randomBytes(4).toString('hex');
  return `sub_${companyId}_${Date.now()}_${suffix}`;
}

async function createPlan({ name, amount, currency, interval }) {
  const client = paystackClient();
  const { data } = await client.post('/plan', {
    name,
    amount: toPaystackAmount(amount, currency),
    interval,
    currency,
  });

  if (!data?.status) {
    throw new Error(data?.message || 'Failed to create Paystack plan');
  }

  return data.data;
}

async function initializeTransaction({
  email,
  amount,
  currency,
  reference,
  callbackUrl,
  metadata,
  planCode,
}) {
  const client = paystackClient();
  const payload = {
    email,
    amount: toPaystackAmount(amount, currency),
    currency,
    reference,
    callback_url: callbackUrl,
    metadata,
  };

  if (planCode) {
    payload.plan = planCode;
  }

  const { data } = await client.post('/transaction/initialize', payload);

  if (!data?.status) {
    throw new Error(data?.message || 'Failed to initialize Paystack transaction');
  }

  return data.data;
}

async function verifyTransaction(reference) {
  const client = paystackClient();
  const { data } = await client.get(`/transaction/verify/${encodeURIComponent(reference)}`);

  if (!data?.status) {
    throw new Error(data?.message || 'Failed to verify Paystack transaction');
  }

  return data.data;
}

async function fetchSubscription(subscriptionCodeOrId) {
  const client = paystackClient();
  const { data } = await client.get(
    `/subscription/${encodeURIComponent(subscriptionCodeOrId)}`
  );

  if (!data?.status) {
    throw new Error(data?.message || 'Failed to fetch Paystack subscription');
  }

  return data.data;
}

async function listCustomerSubscriptions(customerCode) {
  const client = paystackClient();
  const { data } = await client.get('/subscription', {
    params: { customer: customerCode },
  });

  if (!data?.status) {
    throw new Error(data?.message || 'Failed to list Paystack subscriptions');
  }

  return data.data || [];
}

async function disableSubscription(subscriptionCode) {
  const subscription = await fetchSubscription(subscriptionCode);
  const emailToken = subscription.email_token;

  if (!emailToken) {
    throw new Error('Unable to retrieve subscription cancellation token');
  }

  const client = paystackClient();
  const { data } = await client.post('/subscription/disable', {
    code: subscriptionCode,
    token: emailToken,
  });

  if (!data?.status) {
    throw new Error(data?.message || 'Failed to cancel Paystack subscription');
  }

  return data.data;
}

function verifyWebhookSignature(rawBody, signatureHeader) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret || !signatureHeader) {
    return false;
  }

  const hash = crypto
    .createHmac('sha512', secret)
    .update(rawBody)
    .digest('hex');

  return hash === signatureHeader;
}

module.exports = {
  getPublicKey,
  generatePaymentReference,
  createPlan,
  initializeTransaction,
  verifyTransaction,
  fetchSubscription,
  listCustomerSubscriptions,
  disableSubscription,
  verifyWebhookSignature,
};
