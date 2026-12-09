import crypto from 'crypto';

export const handler = async (event: any) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' };
  }

  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const sheetsWebhookUrl = process.env.GOOGLE_SHEETS_WEBHOOK_URL;

  if (!webhookSecret || !sheetsWebhookUrl) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Webhook secret or Google Sheets URL missing.' }),
    };
  }

  const headers = event.headers || {};
  const signature = headers['x-razorpay-signature'] || headers['X-Razorpay-Signature'];

  if (!signature || !event.body) {
    return { statusCode: 400, body: 'Missing signature or body.' };
  }

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(event.body)
    .digest('hex');

  if (signature !== expectedSignature) {
    return { statusCode: 400, body: 'Invalid webhook signature.' };
  }

  try {
    const payload = JSON.parse(event.body);

    if (payload.event === 'payment.captured') {
      const p = payload?.payload?.payment?.entity;
      const notes = p?.notes || {};

      if (notes.source_site !== 'bodhipress.org') {
        return {
          statusCode: 200,
          body: JSON.stringify({ received: true, skipped: 'Non-BodhiPress payment' }),
        };
      }

      const rowData = {
        timestamp_ist: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        customer_name: notes.customer_name || '',
        customer_email: notes.customer_email || p?.email || '',
        customer_phone: notes.customer_phone || p?.contact || '',
        shipping_address: notes.shipping_address || '',
        city: notes.city || '',
        state: notes.state || '',
        pincode: notes.pincode || '',
        book_title:
          notes.book_title ||
          "Intellectual Sycophancy in the Era of Stooges: A Review of Teltumbde's Iconoclast",
        quantity: notes.quantity || '1',
        amount_inr: p?.amount ? (p.amount / 100).toFixed(2) : '0.00',
        payment_id: p?.id || '',
        order_id: p?.order_id || '',
        payment_method: p?.method || '',
        status: p?.status || 'captured',
      };

      await fetch(sheetsWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rowData),
      });
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ received: true }),
    };
  } catch (err: any) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message || 'Webhook processing error.' }),
    };
  }
};
