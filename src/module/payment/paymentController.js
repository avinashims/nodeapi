import { Bill } from '../models/Bill.js';
import { Payment } from '../models/Payment.js';
import { Patient } from '../models/Patient.js';
import { getStripe } from '../config/stripe.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find()
    .populate('bill')
    .populate({ path: 'patient', populate: { path: 'user', select: 'name' } })
    .sort({ createdAt: -1 });
  res.json(payments);
});

export const createCheckoutSession = asyncHandler(async (req, res) => {
  const stripe = getStripe();
  if (!stripe) {
    return res.status(503).json({ message: 'Payment gateway not configured. Set STRIPE_SECRET_KEY.' });
  }
  const bill = await Bill.findById(req.params.billId);
  if (!bill) return res.status(404).json({ message: 'Bill not found' });
  if (bill.status === 'paid') {
    return res.status(400).json({ message: 'Bill already paid' });
  }
  let patientId = bill.patient;
  if (req.user.role === 'patient') {
    const profile = await Patient.findOne({ user: req.user.id });
    if (!profile || String(profile._id) !== String(bill.patient)) {
      return res.status(403).json({ message: 'Not allowed to pay this bill' });
    }
    patientId = profile._id;
  }
  const payment = await Payment.create({
    bill: bill._id,
    patient: patientId,
    amount: bill.total,
    currency: 'usd',
    status: 'pending',
    method: 'stripe',
  });
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    payment_method_types: ['card'],
    line_items: bill.items.map((item) => ({
      price_data: {
        currency: 'usd',
        product_data: { name: item.description },
        unit_amount: Math.round(item.amount * 100),
      },
      quantity: 1,
    })),
    metadata: {
      billId: String(bill._id),
      paymentId: String(payment._id),
    },
    success_url: `${clientUrl}/payments/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/payments/cancel`,
  });
  payment.stripeSessionId = session.id;
  await payment.save();
  res.json({ url: session.url, sessionId: session.id });
});

export const confirmPayment = asyncHandler(async (req, res) => {
  const stripe = getStripe();
  const { sessionId } = req.body;
  if (!stripe || !sessionId) {
    return res.status(400).json({ message: 'sessionId required' });
  }
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.payment_status !== 'paid') {
    return res.status(400).json({ message: 'Payment not completed' });
  }
  const payment = await Payment.findOne({ stripeSessionId: sessionId });
  if (!payment) return res.status(404).json({ message: 'Payment record not found' });
  payment.status = 'succeeded';
  payment.stripePaymentIntentId = session.payment_intent;
  await payment.save();
  await Bill.findByIdAndUpdate(payment.bill, { status: 'paid' });
  res.json({ message: 'Payment confirmed', payment });
});

export const recordCashPayment = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.billId);
  if (!bill) return res.status(404).json({ message: 'Bill not found' });
  const payment = await Payment.create({
    bill: bill._id,
    patient: bill.patient,
    amount: bill.total,
    method: 'cash',
    status: 'succeeded',
  });
  bill.status = 'paid';
  await bill.save();
  res.status(201).json(payment);
});
