// Dakshina — starter templates for each kind of business.
// Everything here is copied into a new business, so owners can change any of it later in Settings.

export const CYCLES = {
  monthly: { label: 'Monthly', short: '/mo', months: 1 },
  quarterly: { label: 'Every 3 months', short: '/qtr', months: 3 },
  half: { label: 'Every 6 months', short: '/6 mo', months: 6 },
  yearly: { label: 'Yearly', short: '/yr', months: 12 },
  once: { label: 'One time', short: ' once', months: 0 },
};

export const MESSAGE_KINDS = {
  upcoming: 'Before the due date',
  today: 'On the due date',
  overdue: 'After the due date',
  receipt: 'Payment receipt',
  welcome: 'Welcome message',
};

export const PLACEHOLDERS = ['name', 'guardian', 'amount', 'due_date', 'days', 'plan', 'business', 'pay_link', 'upi', 'receipt_no', 'paid', 'next_due', 'phone'];

const en = (dueNoun, extra = '') => ({
  upcoming: `Namaste {name} 🙏\nA gentle reminder from {business}: your ${dueNoun} of ₹{amount} ({plan}) is due on {due_date}.${extra}\nPay here: {pay_link}\nThank you!`,
  today: `Namaste {name} 🙏\nYour ${dueNoun} of ₹{amount} at {business} is due today ({due_date}).\nPay here: {pay_link}\nPlease ignore if already paid.`,
  overdue: `Namaste {name},\nYour ${dueNoun} of ₹{amount} at {business} was due on {due_date} ({days} days ago).\nPlease clear it at the earliest.\nPay here: {pay_link}\nIgnore if already paid. Thank you 🙏`,
  receipt: `Thank you {name}! 🙏\nWe received ₹{paid} at {business}.\nReceipt no. {receipt_no}\nNext due: {next_due}`,
  welcome: `Welcome to {business}, {name}! 🎉\nPlan: {plan} (₹{amount}). Your first due date is {due_date}.\nSave this number for fee reminders and receipts.`,
});

// For schools and tuition the message goes to a parent, about their child.
const enG = (dueNoun) => ({
  upcoming: `Namaste {guardian} 🙏\nA gentle reminder from {business}: {name}'s ${dueNoun} of ₹{amount} ({plan}) is due on {due_date}.\nPay here: {pay_link}\nThank you!`,
  today: `Namaste {guardian} 🙏\n{name}'s ${dueNoun} of ₹{amount} at {business} is due today ({due_date}).\nPay here: {pay_link}\nPlease ignore if already paid.`,
  overdue: `Namaste {guardian},\n{name}'s ${dueNoun} of ₹{amount} at {business} was due on {due_date} ({days} days ago).\nKindly clear it at the earliest.\nPay here: {pay_link}\nIgnore if already paid. Thank you 🙏`,
  receipt: `Thank you {guardian}! 🙏\n{business} has received ₹{paid} towards {name}'s ${dueNoun}.\nReceipt no. {receipt_no}\nNext due: {next_due}`,
  welcome: `Welcome to {business}! 🎉\n{name} is enrolled in {plan} (₹{amount}). The first due date is {due_date}.\nSave this number for fee reminders and receipts.`,
});

const hiG = (dueNoun) => ({
  upcoming: `नमस्ते {guardian} जी 🙏\n{business} की ओर से याद दिलाना था: {name} की ${dueNoun} ₹{amount} ({plan}) {due_date} को देय है।\nभुगतान करें: {pay_link}\nधन्यवाद!`,
  today: `नमस्ते {guardian} जी 🙏\n{name} की ${dueNoun} ₹{amount} आज ({due_date}) देय है।\nभुगतान करें: {pay_link}\nयदि भुगतान हो चुका है तो कृपया इसे अनदेखा करें।`,
  overdue: `नमस्ते {guardian} जी,\n{name} की ${dueNoun} ₹{amount} {due_date} को देय थी ({days} दिन पहले)।\nकृपया जल्द भुगतान करें।\nभुगतान करें: {pay_link}\nधन्यवाद 🙏`,
  receipt: `धन्यवाद {guardian} जी! 🙏\n{business} को {name} की ${dueNoun} के ₹{paid} प्राप्त हुए।\nरसीद नं. {receipt_no}\nअगली देय तिथि: {next_due}`,
  welcome: `{business} में आपका स्वागत है! 🎉\n{name} का प्रवेश {plan} (₹{amount}) में हुआ है। पहली देय तिथि {due_date} है।`,
});

const hi = (dueNoun) => ({
  upcoming: `नमस्ते {name} जी 🙏\n{business} की ओर से याद दिलाना था: आपकी ${dueNoun} ₹{amount} ({plan}) {due_date} को देय है।\nभुगतान करें: {pay_link}\nधन्यवाद!`,
  today: `नमस्ते {name} जी 🙏\n{business} की ${dueNoun} ₹{amount} आज ({due_date}) देय है।\nभुगतान करें: {pay_link}\nयदि भुगतान हो चुका है तो कृपया इसे अनदेखा करें।`,
  overdue: `नमस्ते {name} जी,\n{business} की ${dueNoun} ₹{amount} {due_date} को देय थी ({days} दिन पहले)।\nकृपया जल्द भुगतान करें।\nभुगतान करें: {pay_link}\nधन्यवाद 🙏`,
  receipt: `धन्यवाद {name} जी! 🙏\n{business} को ₹{paid} प्राप्त हुए।\nरसीद नं. {receipt_no}\nअगली देय तिथि: {next_due}`,
  welcome: `{business} में आपका स्वागत है, {name} जी! 🎉\nप्लान: {plan} (₹{amount})। पहली देय तिथि {due_date} है।`,
});

export const TEMPLATES = {
  gym: {
    label: 'Gym & fitness', icon: '🏋️', blurb: 'Memberships, PT packages, renewals',
    noun: 'Member', nounPlural: 'Members', phoneLabel: 'Phone', guardian: false,
    plans: [
      { name: 'Monthly membership', amount: 1500, cycle: 'monthly' },
      { name: 'Quarterly membership', amount: 4000, cycle: 'quarterly' },
      { name: 'Half-yearly membership', amount: 7500, cycle: 'half' },
      { name: 'Annual membership', amount: 13000, cycle: 'yearly' },
      { name: 'Personal training (monthly)', amount: 5000, cycle: 'monthly' },
      { name: 'Joining / admission fee', amount: 1000, cycle: 'once' },
    ],
    fields: ['Batch timing', 'Trainer', 'Goal'],
    messages: en('membership renewal'),
    messagesHi: hi('सदस्यता नवीनीकरण राशि'),
    samples: [['Rohit Sharma', 'Morning 6–7', 'Vikram', 'Weight loss'], ['Priya Nair', 'Evening 7–8', 'Anita', 'Strength'], ['Aman Gupta', 'Morning 7–8', 'Vikram', 'Muscle gain'], ['Sneha Patil', 'Evening 6–7', 'Anita', 'Fitness'], ['Karan Mehta', 'Morning 6–7', 'Vikram', 'Weight loss'], ['Neha Verma', 'Evening 8–9', 'Anita', 'Yoga']],
  },
  school: {
    label: 'School', icon: '🏫', blurb: 'Tuition, transport, exam & annual fees',
    noun: 'Student', nounPlural: 'Students', phoneLabel: "Parent's phone", guardian: true,
    plans: [
      { name: 'Tuition fee (monthly)', amount: 3000, cycle: 'monthly' },
      { name: 'Tuition fee (quarterly)', amount: 8500, cycle: 'quarterly' },
      { name: 'Transport fee', amount: 1200, cycle: 'monthly' },
      { name: 'Annual charges', amount: 6000, cycle: 'yearly' },
      { name: 'Exam fee', amount: 800, cycle: 'half' },
      { name: 'Admission fee', amount: 10000, cycle: 'once' },
    ],
    fields: ['Class & section', 'Roll no.', 'Bus route'],
    messages: enG('school fee'),
    messagesHi: hiG('स्कूल फीस'),
    samples: [['Aarav Singh', 'Class 5 A', '12', 'Route 3'], ['Diya Joshi', 'Class 3 B', '7', 'Route 1'], ['Vihaan Rao', 'Class 8 A', '21', '—'], ['Ananya Iyer', 'Class 1 C', '4', 'Route 2'], ['Kabir Malhotra', 'Class 10 B', '18', 'Route 3'], ['Ira Kulkarni', 'Class 6 A', '9', '—']],
  },
  tuition: {
    label: 'Tuition & coaching', icon: '📚', blurb: 'Batches, subjects, monthly fees',
    noun: 'Student', nounPlural: 'Students', phoneLabel: "Parent's phone", guardian: true,
    plans: [
      { name: 'Monthly fee — 1 subject', amount: 1200, cycle: 'monthly' },
      { name: 'Monthly fee — all subjects', amount: 3000, cycle: 'monthly' },
      { name: 'Crash course', amount: 6000, cycle: 'once' },
      { name: 'Quarterly fee', amount: 3300, cycle: 'quarterly' },
      { name: 'Registration fee', amount: 500, cycle: 'once' },
    ],
    fields: ['Class', 'Subjects', 'Batch'],
    messages: enG('tuition fee'),
    messagesHi: hiG('ट्यूशन फीस'),
    samples: [['Arjun Desai', 'Class 10', 'Maths, Science', '5 pm'], ['Meera Pillai', 'Class 12', 'Physics', '6 pm'], ['Ishaan Chawla', 'Class 9', 'Maths', '5 pm'], ['Saanvi Reddy', 'Class 11', 'Chemistry', '7 pm'], ['Rehan Khan', 'Class 10', 'All subjects', '4 pm'], ['Tara Bose', 'Class 8', 'English', '4 pm']],
  },
  custom: {
    label: 'My own business', icon: '✨', blurb: 'Dance, music, yoga, hostel, rent — anything',
    noun: 'Member', nounPlural: 'Members', phoneLabel: 'Phone', guardian: false,
    plans: [{ name: 'Monthly fee', amount: 1000, cycle: 'monthly' }],
    fields: ['Batch'],
    messages: en('fee'),
    messagesHi: hi('फीस'),
    samples: [['Ravi Kumar', 'Morning'], ['Pooja Shah', 'Evening'], ['Sameer Ali', 'Morning'], ['Kavya Menon', 'Weekend']],
  },
};

export const CUSTOM_IDEAS = ['Dance academy', 'Music classes', 'Yoga studio', 'Swimming pool', 'Library / study room', 'PG / hostel', 'Rent', 'Cricket academy', 'Day care', 'Society maintenance'];
