/* Veyra Academy user guide (1.23.0).
   One source for the website help centre (/guide, /guide/<slug>) and the PDF guide.
   Only describe what the app really does. Plan prices come from HQ at render time: use {TRIAL}, {MONTHLY}, {YEARLY}, {XM}, {XY}.
   Article: slug, cat, title, desc (search snippet, about 150 characters), who, img (file in /guide/img without .webp), alt,
   intro, steps [[title, text]], parts [{ h, p: [..], list: [..] }], tips [..], faq [[q, a]], related [slugs], keys (extra search words). */

const CATS = [
  ['start', 'Getting started', 'Sign up, install the app, log in and find your way round.'],
  ['setup', 'Set up your academy', 'Batches, sports, venues, coaches, UPI and your plan.'],
  ['players', 'Players and admissions', 'Add and import players, enquiries, trials, breaks and family details.'],
  ['daily', 'Attendance', 'Player and coach attendance, one tap at a time.'],
  ['fees', 'Fees and payments', 'UPI fees, approvals, cash, reminders, receipts and imports.'],
  ['coaching', 'Coaching', 'Training plans, matches, sport records, progress, health and kit.'],
  ['talk', 'Notices and offers', 'Tell parents what is happening and send them offers.'],
  ['money', 'Money and reports', 'Salaries, leave, expenses, reports and your data.'],
  ['apps', 'Manager, coach and parent apps', 'What each person sees and does in their own app.'],
  ['grow', 'Grow your academy', 'Add-ons that bring parents, income and sponsors.'],
  ['help', 'Questions and fixes', 'Common questions and quick fixes.']
];

const A = [];
const add = a => A.push(a);

/* ---------------- Getting started ---------------- */
add({ slug: 'what-is-veyra-academy', cat: 'start', title: 'What is Veyra Academy?', who: ['Everyone'],
  desc: 'Veyra Academy is a sports academy management app for any sport: batches, attendance, UPI fees, coaches and a parent app in one place.',
  img: 'admin-home', alt: 'Veyra Academy owner dashboard with players, attendance and fees',
  intro: 'Veyra Academy runs your sports academy from one app: batches, players, attendance, fees, coaches, matches and parent updates. It works for every sport, on a phone, tablet or laptop.',
  parts: [
    { h: 'Four apps, one academy', p: ['Everyone logs in at the same address and sees the app for their role. Every change shows up live in the other apps.'], list: [
      '<b>Owner (Admin app):</b> runs everything, including fees, salaries, settings and the plan.',
      '<b>Manager app:</b> runs the day: coach attendance, player attendance, admissions, notices and coaching pages. No money pages.',
      '<b>Coach app:</b> today\'s sessions, one-tap attendance, training plans, matches, player progress and sport records for their own batches.',
      '<b>Parent app:</b> attendance, fees and UPI payment, matches, progress card, health details, notices and offers for each child.'] },
    { h: 'Made for every sport', p: ['Pick your sport when you sign up. The app uses that sport\'s words, levels, skills, drills and match stats. If you run more than one sport, each batch picks its own sport.'] },
    { h: 'Languages', p: ['The apps work in English, हिंदी (Hindi) and मराठी (Marathi). Each person picks their own language from the language button at the top.'] },
    { h: 'Where the money goes', p: ['Parents pay fees straight to your academy\'s own UPI ID. Veyra never holds your fee money. Razorpay is used only when you buy your Veyra Academy plan.'] }
  ],
  tips: ['Want to look around first? Open the demo at /demo and switch between the owner, manager, coach and parent apps. Nothing there is real.'],
  related: ['start-free-trial', 'setup-checklist', 'install-the-app'], keys: 'about overview introduction features roles demo' });

add({ slug: 'start-free-trial', cat: 'start', title: 'Start your free trial', who: ['Owner'],
  desc: 'Sign up for Veyra Academy in two minutes: academy name, sport, your name and email or Google. {TRIAL}-day free trial, no payment needed.',
  img: 'site-signup', alt: 'Veyra Academy sign-up form',
  intro: 'Every new academy gets a {TRIAL}-day free trial with every feature. You do not need a card or UPI to start.',
  steps: [
    ['Open the sign-up form', 'Go to academy.veyracreatives.com and tap <b>Free trial</b> (top right) or <b>Start free trial</b>.'],
    ['Fill in your academy', 'Type your <b>Academy name</b> and pick your <b>Sport</b>. If your sport is not listed, pick <b>Other</b> and type its name.'],
    ['Add your details', 'Type <b>Your name</b>, your <b>Area or city</b> and your phone. Then type your email and a password of at least 8 characters, or tap <b>Continue with Google</b> when it is shown.'],
    ['Discount code (optional)', 'If Veyra gave you a code, type it in the code box. A link with a code fills it in for you.'],
    ['You are in', 'You land on your Dashboard with the setup checklist. Your trial has started.']
  ],
  tips: ['Use the email you check every day. Receipts, password resets and plan reminders go there.', 'Already have an account? Tap <b>Log in</b> instead. One email can belong to more than one academy.'],
  related: ['setup-checklist', 'log-in-and-passwords', 'plans-and-payment'], keys: 'signup register create account trial new academy' });

add({ slug: 'setup-checklist', cat: 'start', title: 'Your first-day setup checklist', who: ['Owner'],
  desc: 'Set up Veyra Academy in four steps: add batches, add coaches and a manager, add players, then add your UPI ID so parents can pay fees.',
  img: 'admin-home', alt: 'Setup checklist on the owner dashboard',
  intro: 'New academies see a <b>Set up your academy</b> card on the Dashboard. Each step ticks off as you finish it, and the card goes away when all four are done.',
  steps: [
    ['Add your batches', 'Days, time, venue and the monthly fee. Players always join a batch, so do this first. See <a href="/guide/batches">Batches</a>.'],
    ['Add coaches and a manager', 'Each person gets their own login. See <a href="/guide/coaches-and-staff">Coaches and staff</a>.'],
    ['Add players', 'One by one, or all at once from Excel or Google Sheets. Parents get their app login by email. See <a href="/guide/add-players">Add players</a>.'],
    ['Add your UPI ID', 'So parents can pay fees in the app. The <b>Start</b> button jumps straight to the UPI box. See <a href="/guide/fee-settings-and-upi">Fee settings and UPI</a>.']
  ],
  tips: ['Tap the <b>?</b> button at the top any time to replay the quick tour for your app.'],
  related: ['batches', 'coaches-and-staff', 'add-players', 'fee-settings-and-upi'], keys: 'onboarding first steps getting started setup' });

add({ slug: 'install-the-app', cat: 'start', title: 'Install the app on a phone or laptop', who: ['Everyone'],
  desc: 'Install Veyra Academy on Android or iPhone from the browser, or download the app for a Windows PC or laptop. No app store needed.',
  img: 'm-parent-home', alt: 'Veyra Academy parent app on a phone',
  intro: 'On a phone, Veyra Academy installs from the browser, so there is no app store. On a Windows computer you download the app once. Either way, your login and your data are the same, and you always get the latest version.',
  parts: [
    { h: 'Android (Chrome)', list: ['Open academy.veyracreatives.com and log in.', 'Tap the ⋮ menu, then <b>Install app</b> or <b>Add to Home screen</b>.'] },
    { h: 'iPhone and iPad (Safari)', list: ['Open the site in <b>Safari</b> (apps install only from Safari on iPhone).', 'Tap <b>Share</b> (the square with an arrow).', 'Tap <b>Add to Home Screen</b>, then <b>Add</b>.'] },
    { h: 'Windows PC or laptop', list: ['Open academy.veyracreatives.com and click <b>Download for Windows</b>.', 'Open <b>Veyra-Academy-Setup.exe</b> from your Downloads folder.', 'If Windows shows a blue warning, click <b>More info</b>, then <b>Run anyway</b>. Windows shows this for new apps.', 'Open <b>Veyra Academy</b> from the desktop or Start menu and log in with your email and password.'] },
    { h: 'Mac', list: ['Open the website in Chrome and click the install icon at the right end of the address bar.'] }
  ],
  tips: ['The Windows app updates itself. When a card says <b>Update ready</b>, click <b>Restart now</b>. You can also open the menu with your name and choose <b>App & updates</b>.', 'In the Windows app, <b>Continue with Google</b> opens your browser. Log in there, choose <b>Open Veyra Academy</b>, and the app opens logged in.', 'You can also tap <b>Get the app</b> on the website, or <b>Install the app</b> in the app menu, for these steps on your device.', 'On iPhone, phone notifications work only after Add to Home Screen (iOS 16.4 or newer).'],
  related: ['notifications', 'log-in-and-passwords'], keys: 'download app pwa android iphone ios home screen laptop windows pc computer exe desktop software setup mac' });

add({ slug: 'log-in-and-passwords', cat: 'start', title: 'Log in, passwords and switching academies', who: ['Everyone'],
  desc: 'Log in with email or Google, reset a forgotten password, change your password, and switch between academies or roles in Veyra Academy.',
  img: 'site-login', alt: 'Veyra Academy log-in screen',
  intro: 'Owners, managers, coaches and parents all log in at the same place. The app opens the right screens for your role.',
  parts: [
    { h: 'Log in', list: ['Tap <b>Log in</b> on the website.', 'Type your email and password, or tap <b>Continue with Google</b> if your email is a Google account.'] },
    { h: 'Forgot your password', list: ['On the log-in screen tap <b>Forgot password</b> and type your email.', 'Open the email and choose a new password (at least 8 characters).', 'Resetting logs you out on every device.'] },
    { h: 'Change your password', list: ['Open the menu, tap <b>My account</b>, then change your password.', 'Your other phones and computers are logged out.'] },
    { h: 'Owner sets a password for someone', list: ['In <b>Coaches & staff</b> or <b>Parents</b>, tap <b>New password</b>.', 'Type one they can remember, or let the app make one. Very easy passwords like 12345678 or "password" are refused.', 'Copy it or send it on WhatsApp.'] },
    { h: 'More than one academy or role', p: ['One email can belong to many academies, or you can be both a coach and a parent. Open the menu and tap the academy or app you want. New updates from your other academies show at the top of Home and Fees, and tapping a phone alert opens the right academy.'] }
  ],
  related: ['install-the-app', 'coaches-and-staff', 'parents-list'], keys: 'login sign in forgot password reset google account switch' });

add({ slug: 'find-your-way-around', cat: 'start', title: 'Find your way around the app', who: ['Everyone'],
  desc: 'How the Veyra Academy screens work: side menu, bottom bar on phones, the ? quick guide, the bell, the language button and the menu.',
  img: 'm-admin-home', alt: 'Bottom bar and top buttons of the app on a phone',
  intro: 'Every app uses the same layout, so once you know one you know them all.',
  parts: [
    { h: 'On a laptop', p: ['The menu is on the left, grouped by topic. The owner menu has Academy, Daily, Coaching, People, Grow and Money & setup.'] },
    { h: 'On a phone', p: ['The four most used pages sit in the bottom bar. Tap <b>More</b> for everything else.'] },
    { h: 'Top buttons', list: ['<b>Language</b>: English, हिंदी or मराठी.', '<b>?</b>: replays the quick tour for your app.', '<b>Bell</b>: payments, absences, notices and other updates. A red number shows how many are new.', '<b>Menu</b> (your name or the ⇄ button): My account, Install the app, switch academy or role, Log out.'] },
    { h: 'Search any list', p: ['Every page or pop-up with 6 or more rows has a search box that filters as you type. On a computer, press <b>/</b> to jump to it.'] },
    { h: 'Live updates', p: ['When a coach marks attendance or a parent pays, the owner\'s Dashboard updates by itself. The <b>Live across your apps</b> list shows what just happened.'] }
  ],
  related: ['notifications', 'language'], keys: 'navigation menu bottom bar help tour bell layout' });

add({ slug: 'language', cat: 'start', title: 'Use the app in Hindi or Marathi', who: ['Everyone'],
  desc: 'Switch Veyra Academy between English, Hindi (हिंदी) and Marathi (मराठी). Each person chooses their own language.',
  img: 'm-parent-attendance', alt: 'Language button at the top of the app',
  intro: 'Each person picks their own language, so a parent can use Marathi while the owner uses English.',
  steps: [['Tap the language button', 'It is at the top of every screen and shows the current language, for example <b>English</b>.'], ['Pick a language', 'English, हिंदी or मराठी. The app switches at once and remembers your choice on that device.']],
  related: ['find-your-way-around'], keys: 'hindi marathi english language translate' });

/* ---------------- Set up your academy ---------------- */
add({ slug: 'academy-settings', cat: 'setup', title: 'Academy settings: logo, colour and name', who: ['Owner'],
  desc: 'Change your academy logo, colour, name, area and main sport, and turn coach check-in, coach fee view and Google sign-in on or off.',
  img: 'admin-setup', alt: 'Settings & plan page',
  intro: 'Open <b>Settings & plan</b> (Money & setup in the menu). Everything about your academy lives here.',
  parts: [
    { h: 'Your brand', list: ['<b>Logo</b>: PNG, JPG or SVG. It shows in every app and on receipts, certificates and emails.', '<b>Colour</b>: used on receipts and emails. It stays Veyra blue until you add a logo or pick a colour.', '<b>Academy name</b> and <b>Area</b>: shown to parents and on receipts.', '<b>Main sport</b>: new batches start with it. Each batch keeps its own sport.'] },
    { h: 'Switches', list: ['<b>Coaches can check themselves in</b>: off means only you and the manager mark coach attendance.', '<b>Coaches see fees for their own batches</b>: read only. They see who paid and who owes in their batches and can send a WhatsApp reminder. Never totals or other batches.', '<b>Sign in with Google</b>: lets coaches and parents log in with their Google account.'] },
    { h: 'Also here', list: ['<b>Venues</b>: add and edit your grounds, courts or pools.', '<b>Fee collection</b>: UPI ID, due day, late fee and where bills start.', '<b>Your plan</b>: buy, renew, auto-debit, discount code or licence key.', '<b>Your data</b>: download everything.'] }
  ],
  related: ['fee-settings-and-upi', 'plans-and-payment', 'venues-and-grounds', 'download-your-data'], keys: 'settings logo colour color brand name sport switch' });

add({ slug: 'fee-settings-and-upi', cat: 'setup', title: 'Fee settings and your UPI ID', who: ['Owner'],
  desc: 'Add your academy UPI ID, the name parents see, the due day, the late fee and the month bills start from in Veyra Academy.',
  img: 'admin-setup', alt: 'Fee collection settings with UPI ID and due day',
  intro: 'Parents pay to the UPI ID you add here and paste the transaction ID. You approve it under Fees. The money never passes through Veyra.',
  steps: [
    ['Open Settings & plan', 'Scroll to <b>Fee collection</b>.'],
    ['Academy UPI ID', 'For example yourname@okaxis. Copy it from your UPI app so there are no typos.'],
    ['Name parents see', 'The name on your bank account, so parents trust the payment screen.'],
    ['Due on day and Late after day', 'For example due on the 5th and late after the 10th.'],
    ['Late fee (₹)', 'Added to the bill after the late day. Leave 0 for no late fee.'],
    ['Fees start from', 'Bills normally start the month you joined Veyra. Pick up to 24 months earlier to bring in older fees.'],
    ['Save', 'Parents see the new details at once.']
  ],
  tips: ['Each batch has its own monthly fee. A single player can also have their own fee (see <a href="/guide/add-players">Add players</a>).', 'Months before you joined Veyra never get a late fee and never trigger automatic reminders.'],
  related: ['how-fees-work', 'approve-upi-payments', 'import-past-payments'], keys: 'upi id vpa due date late fee payee bank fees start' });

add({ slug: 'batches', cat: 'setup', title: 'Create and manage batches', who: ['Owner', 'Manager'],
  desc: 'Create batches with ages, days, time, length, venue, coach, monthly fee, branch and sport. Cancel a single session and tell parents.',
  img: 'admin-batches', alt: 'Batches page with days, time, venue, coach and fee',
  intro: 'A batch is a group that trains together, like "U-10 Morning". Players join a batch, and the batch decides their days, coach and fee.',
  steps: [
    ['Open Batches', 'Tap <b>New batch</b>.'],
    ['Name and ages', 'For example "U-10 Morning" and "8 to 10 yrs".'],
    ['Sport', 'Starts with your main sport. Pick another sport if this batch plays something else.'],
    ['Days, time and length', 'Tick the days, set the start time and minutes.'],
    ['Venue and coaches', 'Pick the ground or court, then tick every coach who takes this batch (as many as you need). Each coach sees the batch, takes attendance and gets its alerts. The app stops two batches using the same venue at the same time, and stops one coach having two batches at once.'],
    ['Coaches', 'Tick everyone who takes the batch, as many as you need. Parents see all the names, and every coach sees the batch, takes attendance and gets its alerts.'],
    ['Monthly fee', 'Every player in the batch is billed this, unless they have their own fee.'],
    ['Branch (optional)', 'For academies with more than one centre. See <a href="/guide/branches">Branches</a>.'],
    ['Save', 'Coaches see the batch in their app straight away.']
  ],
  parts: [
    { h: 'Cancel one session', p: ['On the batch card tap <b>Cancel a session</b>, pick the day and type a reason parents will see. Tap <b>Cancel session and tell parents</b>. You can put it back on later from the same screen.'] }
  ],
  related: ['branches', 'venues-and-grounds', 'more-than-one-sport', 'add-players'], keys: 'batch group class timing schedule coach two three many coaches second coach assistant coach fee cancel session holiday' });

add({ slug: 'branches', cat: 'setup', title: 'Branches for academies with more than one centre', who: ['Owner', 'Manager'],
  desc: 'Group batches by branch or centre, send notices and fee reminders to one branch, and filter attendance by branch.',
  img: 'admin-attendance', alt: 'Attendance with a branch filter',
  intro: 'If you run several centres, give each batch a branch name, for example "Ryan" or "Kharghar". Batches with the same name (capitals ignored) form one branch.',
  parts: [{ h: 'What branches let you do', list: ['See batches grouped by branch.', 'Send fee reminders to one branch only.', 'Post a notice to one branch\'s parents.', 'Filter attendance by branch.', 'Set the joining date for a whole branch at once.'] }],
  related: ['batches', 'fee-reminders', 'notices'], keys: 'branch centre center location multi branch multiple centres' });

add({ slug: 'more-than-one-sport', cat: 'setup', title: 'Run more than one sport', who: ['Owner'],
  desc: 'Run several sports in one academy. Each batch picks its own sport. Your first sport is included; each extra sport is a small add-on.',
  img: 'admin-sport', alt: 'Sport records for several sports',
  intro: 'Veyra Academy covers 30 sports, from football, cricket and badminton to swimming, chess, yoga and horse riding. Pick <b>Other</b> to type any sport that is not listed.',
  parts: [
    { h: 'How it works', list: ['Each batch picks its own sport when you create or edit it.', 'Progress-card skills, levels, the drill library and match words follow each batch\'s sport.', 'Offers can go to all parents of one sport.'] },
    { h: 'Price', p: ['Your first sport is included in the plan. Each extra sport your batches run adds ₹{XM} a month on the Monthly plan, or ₹{XY} a year on the Yearly plan. Settings & plan always shows your exact price before you pay.'] }
  ],
  related: ['batches', 'plans-and-payment', 'sport-records'], keys: 'multi sport extra sport add-on football cricket swimming other' });

add({ slug: 'venues-and-grounds', cat: 'setup', title: 'Venues: grounds, courts and pools', who: ['Owner', 'Manager'],
  desc: 'Add your venues, see which batch is on which ground each day, and book free slots without clashes.',
  img: 'admin-grounds', alt: 'Venues timetable for the next 7 days',
  intro: 'A venue is anything you train on: a ground, court, pool, net or hall. The <b>Grounds</b> page shows a 7-day timetable for each venue.',
  steps: [
    ['Add a venue', 'In Settings & plan › Venues tap <b>Manage</b>, or tap <b>Edit</b> on the Grounds page. Add the name and an optional address or Google Maps link so people get directions.'],
    ['Same place, several courts?', 'Add each court as its own venue, like "Court 1" and "Court 2".'],
    ['See the week', 'On <b>Grounds</b>, pick a venue to see which batch uses each slot.'],
    ['Book a free slot', 'Tap a <b>Free</b> slot to book it, for example for an extra session.']
  ],
  tips: ['The app never lets two batches use the same venue at the same time, and never gives one coach two batches at once.'],
  related: ['batches', 'grow-rent-grounds'], keys: 'ground court pool venue timetable clash booking slot' });

add({ slug: 'coaches-and-staff', cat: 'setup', title: 'Add coaches and a manager', who: ['Owner'],
  desc: 'Add coaches and managers with their own login, set pay per month or per day, set a password, record leave and remove staff.',
  img: 'admin-staff', alt: 'Coaches & staff list',
  intro: 'Each coach and manager logs in with their own email or Google account and sees only what their role allows.',
  steps: [
    ['Open Coaches & staff', 'Tap <b>Add coach or manager</b>.'],
    ['Name and email', 'The email is their login.'],
    ['Role', '<b>Coach</b>: marks players, training and results. <b>Manager</b>: marks coaches and runs the day.'],
    ['Title and phone', 'For example "Head coach".'],
    ['Password (optional)', 'Type one (at least 8 characters) or leave it empty and the app makes one.'],
    ['Pay', '<b>Fixed per month</b>, <b>Per day worked</b>, or <b>Per day, by place</b> when a coach earns a different amount at each centre. Salaries are then worked out from attendance.'],
    ['Add and make login', 'You see their login details. They are emailed, and you can copy them or send them on WhatsApp.']
  ],
  parts: [{ h: 'Later', list: ['Tap <b>Manage</b> on a person to edit them, see past salaries, add <b>Leave / holiday</b>, set a <b>New password</b> or <b>Remove</b> them.', 'Give a coach batches by ticking them in the batch form in <a href="/guide/batches">Batches</a>. A batch can have several coaches.'] }],
  related: ['coach-attendance', 'salaries-and-leave', 'coach-app', 'manager-app'], keys: 'add coach staff manager login role salary pay remove' });

add({ slug: 'plans-and-payment', cat: 'setup', title: 'Plans, payment and auto-debit', who: ['Owner'],
  desc: 'Veyra Academy costs ₹{MONTHLY} a month or ₹{YEARLY} a year after a {TRIAL}-day free trial. No GST. Pay by Razorpay or turn on auto-debit.',
  img: 'admin-setup', alt: 'Your plan section with monthly and yearly prices',
  intro: 'Your plan is in <b>Settings & plan › Your plan</b>. It shows how many trial days are left and your exact price.',
  parts: [
    { h: 'Prices', list: ['Free trial: {TRIAL} days, every feature.', 'Monthly: ₹{MONTHLY} a month.', 'Yearly: ₹{YEARLY} a year.', 'Each extra sport: ₹{XM} a month or ₹{XY} a year. Your first sport is included.', 'No GST is added.'] },
    { h: 'Pay', list: ['Tap <b>Pay with Razorpay</b> on Monthly or Yearly. Pay by UPI, card or net banking.', 'Your plan is active at once and the receipt comes by email.', '<b>Have a discount code?</b> Type it before paying.', '<b>Have a licence key from Veyra?</b> Tap <b>Activate key</b> and paste it.'] },
    { h: 'Monthly auto-debit', list: ['Tap <b>Turn on auto-debit</b> to pay the Monthly plan by UPI AutoPay or card every month, so your academy never stops.', 'You get an email before every debit and can turn it off any time.', 'The Yearly plan is always a one-time payment.'] },
    { h: 'Refunds', p: ['Within 7 days of a payment, if Veyra Academy does not work for you, write to marketing@veyracreatives.com for a full refund. See the <a href="/terms">terms</a>.'] }
  ],
  tips: ['Your data is kept even if your plan ends.'],
  related: ['more-than-one-sport', 'download-your-data'], keys: 'price pricing plan cost subscription razorpay autopay auto debit renew licence key discount code refund gst' });

/* ---------------- Players and admissions ---------------- */
add({ slug: 'add-players', cat: 'players', title: 'Add a player', who: ['Owner', 'Manager'],
  desc: 'Add a player with batch, jersey number, date of birth and parent details. The parent gets their app login by email.',
  img: 'admin-players', alt: 'Players list',
  intro: 'Every player belongs to a batch. Add the batch first, then the player.',
  steps: [
    ['Open Players', 'Tap <b>Add player</b> (also on the Dashboard).'],
    ['Player details', 'Name, date of birth, batch and player number (jersey or bib).'],
    ['Parent details', 'Parent name, phone (for WhatsApp reminders) and email. The email is the parent\'s login.'],
    ['Optional', 'Home address. Owners can also set an <b>Own monthly fee</b> (empty means the batch fee), the <b>Joined on</b> date and <b>Previous fees pending</b> (what they owe from before).'],
    ['Save', 'If you added an email, the parent gets their login by email. You can also copy it or send it on WhatsApp.']
  ],
  parts: [
    { h: 'Previous fees pending', p: ['Does the player still owe fees from before? When adding or editing them, tap <b>Add previous fees pending</b> and type the total. It becomes one bill called <b>Previous dues</b>, with no late fee. The parent sees it and can pay by UPI. In <b>Fees & billing</b> you can record cash for it, all at once or in parts.'] },
    { h: 'Brothers and sisters', p: ['Use the same parent email for each child. The parent sees all their children in one app and switches between them at the top.'] },
    { h: 'Adult players', p: ['For an adult player, use their own email. Their login and emails use their own name and they are not asked for a parent name.'] },
    { h: 'Player record', p: ['Tap <b>View</b> on any player for their batch, parent, contact, attendance and fees. From there you can <b>Edit</b> them (including moving them to another batch) or add a break.'] }
  ],
  related: ['import-players', 'missing-details-on-whatsapp', 'player-breaks', 'joining-dates'], keys: 'new player student child enrol register jersey number parent email previous old pending fees dues balance' });

add({ slug: 'import-players', cat: 'players', title: 'Import players from Excel or Google Sheets', who: ['Owner', 'Manager'],
  desc: 'Bring all your players into Veyra Academy at once from a CSV file. Download the template, fill it in, check the preview and add.',
  img: 'admin-players', alt: 'Import and Export buttons on the Players page',
  intro: 'Already have a list? Import it in one go instead of typing each player.',
  steps: [
    ['Add your batches first', 'The file uses batch names, so the batches must exist.'],
    ['Download the template', 'On <b>Players</b> tap <b>Import</b>, then <b>Download template</b>.'],
    ['Fill one row per player', 'Use your batch names exactly as they are in the app.'],
    ['Save as CSV', 'Excel: File › Save as › CSV. Google Sheets: File › Download › CSV.'],
    ['Pick the file', 'Tap <b>Pick CSV file</b>. You see a preview before anything is added.'],
    ['Fix batch names', 'If a batch name in the file does not match, pick the right batch from the list.'],
    ['Add', 'Tap <b>Add players</b>. Parents with an email get their login by email. Rows that could not be added are listed with the reason.']
  ],
  tips: ['Need your list out again? Tap <b>Export CSV</b> on the Players page.'],
  related: ['add-players', 'import-past-payments'], keys: 'import csv excel google sheets bulk upload template export' });

add({ slug: 'missing-details-on-whatsapp', cat: 'players', title: 'Get missing details from families on WhatsApp', who: ['Owner', 'Manager'],
  desc: 'Send families a private WhatsApp link to fill in missing details like emergency contact and date of birth. It saves straight into the app.',
  img: 'admin-players', alt: 'Missing details banner on the Players page',
  intro: 'The Players page shows how many players are missing details, such as the emergency contact or date of birth. Families fill them in from a private link. No login needed.',
  steps: [
    ['Tap Ask on WhatsApp', 'On the Players page, in the missing details banner. Or open one player and send their link.'],
    ['Send each family their link', 'WhatsApp opens with the message ready.'],
    ['They fill it in', 'The link asks only for what is still empty and saves into the player\'s record.']
  ],
  parts: [
    { h: 'Send one link to the whole group', p: ['Under <b>Send to everyone at once</b>, tap <b>Send to parents\' group</b>. WhatsApp then asks where to send it: pick your parents\' group or broadcast list, not each parent. (WhatsApp always asks this, because one message goes to the whole group.) Each family types the WhatsApp number you have for them and their child\'s first name, and only a match opens that child\'s form. Tap <b>New group link</b> to stop the old one.'] },
    { h: 'Mark asked', p: ['Sent the message by copy-paste or from another phone? Tap <b>Mark asked</b> on a family, or <b>Mark all as asked</b>, so you know who has been asked.'] }
  ],
  tips: ['Each personal link works for one child only, for 30 days, and cannot change details you already have.', 'Parents also see a "needs a few details" card in their app with an <b>Add now</b> button.'],
  related: ['add-players', 'health-and-documents'], keys: 'missing details whatsapp link emergency contact date of birth form group broadcast mark asked' });

add({ slug: 'admissions', cat: 'players', title: 'Admissions: enquiries, trials and new joins', who: ['Owner', 'Manager'],
  desc: 'Track every enquiry from first call to first class on one board: Enquiry, Trial booked, First fee pending and Joined.',
  img: 'admin-admissions', alt: 'Admissions board with four columns',
  intro: 'Every enquiry, trial and first fee sits on one board with four columns: <b>Enquiry</b>, <b>Trial booked</b>, <b>First fee pending</b> and <b>Joined</b>.',
  steps: [
    ['Add an enquiry', 'Tap <b>Add enquiry</b>: child\'s name, age group, parent, phone, where they came from (walk-in, Instagram, Google, referral, school camp, Facebook, other), monthly fee and a note.'],
    ['Move it along', 'Drag the card to the next column. On a keyboard, focus a card and press ← or →.'],
    ['Book a trial', 'In Trial booked, add the trial day and time.'],
    ['Enrol', 'Tap the card, then <b>Add as player</b>. The player form opens already filled in.']
  ],
  parts: [{ h: 'Numbers at the top', p: ['Enquiries waiting, trials coming up, first fees pending and how many joined this month. Reports shows your trial-to-joined rate.'] }],
  tips: ['Trial requests from Veyra Find and your website land here on their own.', 'Managers see this as <b>Leads & admissions</b>, with new leads from the last 7 days on their home screen.'],
  related: ['add-players', 'grow-get-new-parents', 'reports'], keys: 'admission enquiry inquiry lead trial pipeline crm walk-in' });

add({ slug: 'player-breaks', cat: 'players', title: 'Put a player on a break', who: ['Owner'],
  desc: 'Pause a player for exams or travel. No fee is billed for break months and they leave the attendance list until they return.',
  img: 'admin-players', alt: 'Player marked On break',
  intro: 'Use a break when a player stops for a while but is coming back.',
  steps: [['Open the player', 'Tap <b>View</b> on the player, then <b>Break / holiday (no fee)</b>.'], ['Pick the months', 'First month, and a last month if you know it. Empty means until you remove the break.'], ['Add a reason (optional)', 'For example "Exams" or "Family trip".'], ['Add break', 'They show as <b>On break</b>.']],
  tips: ['Months already paid are not changed.', 'Remove the break from the same screen when they come back.'],
  related: ['how-fees-work', 'add-players'], keys: 'break pause holiday leave exams stop fee freeze' });

add({ slug: 'joining-dates', cat: 'players', title: 'Change joining dates', who: ['Owner'],
  desc: 'Set a player\'s real joining date, or set it for a whole branch or batch at once, without adding fees for earlier months.',
  img: 'admin-players', alt: 'Players page',
  intro: 'Bills start from the later of the month the player joined and the month your fees start. Real joining dates keep bills right.',
  parts: [{ h: 'How', list: ['One player: open the player, edit, and change <b>Joined on</b>.', 'Many players: on the Players page, set the date for a whole branch or batch at once. The page shows a tip when many players share one date.'] }],
  tips: ['Moving a date earlier never adds fees for earlier months.', 'Moving a date after a month that is already paid is blocked.'],
  related: ['fee-settings-and-upi', 'import-past-payments'], keys: 'joining date joined on start date bulk' });

add({ slug: 'parents-list', cat: 'players', title: 'Parents: logins and what they owe', who: ['Owner'],
  desc: 'See every family, their children, whether they have a login and what they owe. Send a reminder or set a new password.',
  img: 'admin-parents', alt: 'Parents list',
  intro: 'The <b>Parents</b> page lists every family with their children, login status and how much they owe.',
  parts: [{ h: 'What you can do', list: ['<b>Remind</b>: send a fee reminder to a family that owes.', '<b>New password</b>: set a password for a parent who cannot log in.', 'See at a glance which families have not logged in yet.'] }],
  related: ['fee-reminders', 'log-in-and-passwords'], keys: 'parents families login owes list' });

/* ---------------- Attendance ---------------- */
add({ slug: 'take-attendance', cat: 'daily', title: 'Take player attendance', who: ['Owner', 'Manager', 'Coach'],
  desc: 'Mark a batch present in one tap, change the few who missed, and save. Parents get a phone notification when their child is absent or late.',
  img: 'm-coach-mark', alt: 'Take attendance screen on a phone',
  intro: 'Attendance takes a few seconds: mark everyone present, then change the few who are late or absent.',
  steps: [
    ['Open the batch', 'Coach: <b>Take attendance</b> or the button on today\'s session. Owner and manager: <b>Attendance</b>, or <b>Mark now</b> on the Dashboard.'],
    ['Tap All present', 'Everyone is marked P.'],
    ['Change the few', 'Tap <b>L</b> for late or <b>A</b> for absent next to a player.'],
    ['Save and tell parents', 'Parents of absent or late players get a notification in their app.']
  ],
  parts: [
    { h: 'Earlier days (owner and manager)', list: ['Pick <b>Yesterday</b> or a date. The owner can go back up to 2 months, the manager up to 30 days. Coaches mark today only.', 'Filter by branch if you have branches.', '<b>Message parents</b> is on for today and off for earlier days. Off saves quietly with no message.'] },
    { h: 'Who marked it', p: ['Each saved batch shows who first marked it, who last changed it, and if parents were not messaged.'] }
  ],
  tips: ['Players on a break are not on the list.', 'Injured players are shown so the coach knows not to play them.'],
  related: ['coach-attendance', 'notifications', 'coach-app'], keys: 'attendance present absent late mark register roll call' });

add({ slug: 'coach-attendance', cat: 'daily', title: 'Coach and staff attendance', who: ['Owner', 'Manager', 'Coach'],
  desc: 'Mark coaches present, late, absent or day off as they arrive. The arrival time is saved and salaries are worked out from it.',
  img: 'manager-staffatt', alt: 'Coach attendance list',
  intro: 'The manager (or owner) marks each coach as they arrive. The time is saved with each mark and feeds into salaries.',
  steps: [['Open Coach attendance', 'Manager: <b>Coaches</b> in the bottom bar. Owner: <b>Attendance › Coaches & staff</b>.'], ['Tap P, L, A or Off', 'Marks save as you tap.'], ['Leave', 'For leave or holidays, open <b>Manage</b> on the coach in Coaches & staff.']],
  parts: [{ h: 'Coaches checking themselves in', p: ['Turn on <b>Coaches can check themselves in</b> in Settings & plan. Coaches then check in from their own app. They see their month in <b>My attendance</b>.'] }],
  related: ['salaries-and-leave', 'coaches-and-staff'], keys: 'coach attendance staff check in arrival time' });

add({ slug: 'dashboard', cat: 'daily', title: 'The owner Dashboard', who: ['Owner'],
  desc: 'Your day at a glance: active players, attendance today, fees collected, overdue amounts, today\'s sessions and UPI payments to check.',
  img: 'admin-home', alt: 'Owner dashboard',
  intro: 'The Dashboard is your home screen. It updates live as coaches and parents use their apps.',
  parts: [{ h: 'What is on it', list: ['<b>Active players</b>, batches and who is on a break.', '<b>Present today</b> and how many batches are marked.', '<b>Fees in</b> this month, the total due and how much is waiting to be checked.', '<b>Overdue</b> amount with a <b>Send reminder</b> link.', '<b>Today\'s sessions</b> with <b>Mark now</b>.', '<b>UPI payments to check</b> with Approve and Reject.', '<b>Coaches today</b>, the 14-day attendance chart and the live activity list.', '<b>Record payment</b> and <b>Add player</b> buttons.'] }],
  related: ['approve-upi-payments', 'take-attendance', 'fee-reminders'], keys: 'dashboard home overview today summary' });

/* ---------------- Fees ---------------- */
add({ slug: 'how-fees-work', cat: 'fees', title: 'How fees work', who: ['Owner'],
  desc: 'Each player gets a monthly bill from their batch fee. Parents pay your UPI ID in the app, you approve, and a receipt goes out.',
  img: 'admin-fees', alt: 'Fees & billing page',
  intro: 'Fees run on their own once your batches, players and UPI ID are in.',
  steps: [
    ['A bill each month', 'Every player gets a bill for their batch fee (or their own fee). Players on a break get none.'],
    ['Parent pays', 'In their app the parent pays your UPI ID and pastes the 12-digit transaction ID.'],
    ['You check', 'The payment shows under <b>UPI payments to check</b>. Match the ID in your bank app and tap <b>Approve</b>.'],
    ['Receipt', 'The bill turns Paid and the receipt goes to the parent.'],
    ['Reminders', 'Anyone who still owes gets automatic reminders at 9 AM.']
  ],
  parts: [{ h: 'Fees & billing page', list: ['Pick a month at the top.', 'Totals: <b>Collected</b>, <b>To check (UPI)</b>, <b>Due</b> and <b>Overdue</b>.', 'Filter the bills: All, Paid, To check, Due, Overdue.', '<b>Search</b> a player, parent, batch or phone number to see at once if they have paid that month.', 'Per player: <b>WhatsApp</b>, <b>Mark paid</b>, <b>Waive</b> or <b>Receipt</b>.'] }],
  related: ['approve-upi-payments', 'record-cash-payment', 'fee-reminders', 'receipts'], keys: 'fees billing monthly bill due overdue paid how it works search who paid check paid status' });

add({ slug: 'approve-upi-payments', cat: 'fees', title: 'Approve or reject UPI payments', who: ['Owner'],
  desc: 'Match the 12-digit UPI transaction ID a parent pasted with your bank app, then approve to send the receipt or reject with a reason.',
  img: 'admin-fees', alt: 'UPI payments to check with Approve and Reject buttons',
  intro: 'When a parent pays your UPI ID and pastes the transaction ID, it waits for you under <b>UPI payments to check</b> on the Dashboard and the Fees page.',
  steps: [
    ['Open your bank or UPI app', 'Find the payment with the same 12-digit transaction ID (UTR) and amount.'],
    ['Approve', 'Tap <b>Approve</b>, then tap again to confirm. The bill turns Paid and the parent gets the receipt.'],
    ['Or reject', 'Tap <b>Reject</b> and tell the parent why, for example "We could not find this ID in our bank." They can check and send it again.']
  ],
  tips: ['Always match the ID in your bank before approving. The app cannot see your bank account.', 'Rejected one by mistake? Under the list, open <b>Rejected by mistake?</b> and tap <b>Undo reject</b>. It goes back to To check and the parent is told.', 'Approved one by mistake? Open its receipt and tap <b>Undo this payment</b>.'],
  related: ['how-fees-work', 'parent-pay-fees', 'receipts'], keys: 'approve reject upi transaction id utr verify payment check' });

add({ slug: 'record-cash-payment', cat: 'fees', title: 'Record a cash or bank payment', who: ['Owner'],
  desc: 'Record fees paid in cash, bank transfer, cheque or already-checked UPI. The bill turns paid and the parent gets a receipt.',
  img: 'admin-fees', alt: 'Record payment button',
  intro: 'Paid in cash to the coach or the office? That counts too.',
  steps: [['Tap Record payment', 'On the Dashboard or Fees & billing.'], ['Pick the player and month', 'Only players who owe are listed.'], ['How they paid', 'Cash, UPI (already checked), Bank transfer or Cheque.'], ['Amount', 'Leave it empty for the full bill.'], ['Save and send receipt', 'The parent sees the receipt in their app.']],
  tips: ['Marked the wrong player or month? Tap the Paid bill to open its receipt, then <b>Undo this payment</b> and tap again. The fee is due again, your totals go down and the receipt is cancelled.'],
  related: ['bulk-mark-paid', 'receipts'], keys: 'cash payment record offline cheque bank transfer manual' });

add({ slug: 'bulk-mark-paid', cat: 'fees', title: 'Mark many players paid at once', who: ['Owner'],
  desc: 'Tick players with a due or overdue bill, choose how they paid, then Mark paid or Waive in one go.',
  img: 'admin-fees', alt: 'Bills list with tick boxes',
  intro: 'Collected a lot of fees offline? Mark them together.',
  steps: [['Open Fees & billing', 'Pick the month.'], ['Tick the players', 'Or tap <b>Tick all</b>.'], ['Choose how they paid', 'Cash, bank transfer and so on.'], ['Mark paid or Waive', '<b>Email receipts</b> is off by default. Turn it on to email each parent.']],
  related: ['record-cash-payment', 'import-past-payments'], keys: 'bulk mark paid waive many tick all' });

add({ slug: 'import-past-payments', cat: 'fees', title: 'Import past payments', who: ['Owner'],
  desc: 'Bring fees paid before you used Veyra Academy from a CSV file. Each payment gets a receipt and parents are not notified.',
  img: 'admin-fees', alt: 'Import payments button',
  intro: 'Moving from a register or spreadsheet? Bring your older payments in so balances are right.',
  steps: [
    ['Set where fees start', 'In <a href="/guide/fee-settings-and-upi">Fee settings</a>, pick an earlier <b>Fees start from</b> month if needed.'],
    ['Make a CSV', 'Columns: <b>Player name</b>, <b>Batch</b> (only needed when two players share a name), <b>Month</b> (Nov 2026, 2026-11 or 11/2026), <b>Amount</b> (empty = normal fee), <b>Paid by</b>, <b>Paid on</b>. Add a <b>Previous pending</b> column for older dues.'],
    ['Import', 'Fees & billing › <b>Import payments</b> › pick the file.'],
    ['Check', 'A check runs first and lists rows that cannot be added and why.'],
    ['Add', 'Each payment gets a receipt. Parents are not emailed or notified.']
  ],
  related: ['fee-settings-and-upi', 'bulk-mark-paid', 'joining-dates'], keys: 'import past payments old fees csv history migrate' });

add({ slug: 'fee-reminders', cat: 'fees', title: 'Fee reminders: automatic and on demand', who: ['Owner'],
  desc: 'Fee reminders go out on their own at 9 AM to everyone who owes, by app, email or WhatsApp. Send them now to one batch or branch too.',
  img: 'admin-reminders', alt: 'Fee reminders page',
  intro: 'You never have to chase fees by hand. Reminders go out on their own at 9:00 AM to everyone who owes.',
  parts: [
    { h: 'When to remind', list: ['3 days before the due date (a gentle heads-up).', 'On the due date ("Due today").', '3 days after the due date (mentions the late fee).', 'Every 7 days while overdue. Stops once paid.'] },
    { h: 'How to send', list: ['<b>App notification</b>: shows in the parent app bell.', '<b>Email</b>: from Veyra Academy, in your academy\'s name.', '<b>WhatsApp</b>: opens WhatsApp with the text ready, one parent at a time. On a computer it opens WhatsApp Web in one tab, straight on the chat.'] },
    { h: 'Your message', p: ['Edit the text and use these words, which fill in by themselves: {parent} {player} {month} {amount} {due}. A preview shows how it reads. Tap <b>Save message</b>.'] },
    { h: 'Send now', p: ['Under <b>Send to</b>, pick everyone who owes, one branch or one batch, then tap <b>Remind now</b>. The list shows who gets it.'] }
  ],
  related: ['how-fees-work', 'parents-list', 'branches'], keys: 'reminder fee reminder whatsapp email notification overdue automatic 9 am' });

add({ slug: 'receipts', cat: 'fees', title: 'Receipts', who: ['Owner', 'Parent'],
  desc: 'Every paid fee gets a numbered receipt with your academy name and logo. Send it on WhatsApp, print it or download a PDF.',
  img: 'admin-fees', alt: 'Receipt button on a paid bill',
  intro: 'Every payment you approve or record gets a numbered receipt (like R-2026-0002) with your academy name and logo.',
  parts: [{ h: 'Open a receipt', list: ['Owner: tap <b>Receipt</b> next to a paid bill.', 'Parent: Fees › Past payments.', 'From the receipt: <b>Send on WhatsApp</b>, <b>Print</b> or <b>Download PDF</b>.'] }],
  tips: ['Receipts say "No GST charged".'],
  related: ['approve-upi-payments', 'record-cash-payment'], keys: 'receipt invoice pdf print proof of payment' });

add({ slug: 'special-fees-and-waivers', cat: 'fees', title: 'Special fees, previous dues and waivers', who: ['Owner'],
  desc: 'Give one player their own monthly fee, waive a month, or put a player on a break so no fee is billed.',
  img: 'admin-fees', alt: 'Waive button on a bill',
  intro: 'Not every family pays the batch fee. Three ways to handle it:',
  parts: [{ h: 'Options', list: ['<b>Own monthly fee</b>: edit the player and set their fee. Empty means the batch fee.', '<b>Waive</b>: on Fees & billing, tap Waive on one month\'s bill.', '<b>Break</b>: no fee for break months. See <a href="/guide/player-breaks">Player breaks</a>.', '<b>Previous dues</b>: edit the player and type the total in <b>Previous fees pending (₹)</b>. Parents see it as "Previous dues" and can pay it, part payments reduce it, there is no late fee, and it is in automatic reminders. Set it to 0 to remove it. All open previous dues show in one list on Fees & billing.', 'For a discount for everyone, send an <a href="/guide/offers">offer</a>.'] }],
  related: ['player-breaks', 'offers', 'add-players'], keys: 'discount scholarship concession sibling waive own fee special previous dues pending old fees arrears' });

/* ---------------- Coaching ---------------- */
add({ slug: 'training-plans', cat: 'coaching', title: 'Training plans and the drill library', who: ['Owner', 'Manager', 'Coach'],
  desc: 'Build a session plan for each batch from a ready-made drill library for your sport. Coaches see it on their phone before the session.',
  img: 'admin-training', alt: 'Training plan with timed drills and drill library',
  intro: 'Each batch has a training plan: a theme, timed drills and a note. Coaches see it on their phone before the session.',
  steps: [['Open Training plan', 'Pick the batch.'], ['Tap Edit plan', 'Set the theme, for example "Dribbling with both feet".'], ['Add drills', 'From the <b>Drill library</b> for that batch\'s sport, or tap <b>New</b> to add your own. Each drill has a type and minutes.'], ['Add a note', 'For example "Keep groups of 3".'], ['Save', 'The plan shows the running time of each drill and the total.']],
  related: ['coach-app', 'sport-records'], keys: 'training plan session drill library practice coaching' });

add({ slug: 'tournaments-and-matches', cat: 'coaching', title: 'Tournaments, matches and certificates', who: ['Owner', 'Manager', 'Coach'],
  desc: 'Add tournaments, pick the squad, add fixtures, enter results and scorers, and give players certificates. Parents see it all.',
  img: 'admin-tournaments', alt: 'Tournaments & matches page',
  intro: 'Keep every league, cup, friendly and festival in one place. Parents see their child\'s matches and stats.',
  steps: [
    ['New tournament', 'Name, type (League, Cup, Friendly, Festival), batch, dates, venue, format and entry fee. The entry fee is added to your expenses.'],
    ['Pick the squad', 'Injured players are marked so you can leave them out.'],
    ['Add matches', 'Opponent, date, time and venue.'],
    ['Enter results', 'Score, scorers (or your sport\'s stats) and player of the match.'],
    ['Final place', 'For example Winners, Runners-up or Semi-final.'],
    ['Certificates', 'Open a match and give a player a certificate. Parents can see it in their app.']
  ],
  tips: ['Coaches see this as <b>Matches</b> in their app.', 'The <b>Near you</b> tab shows tournaments listed by organisers near your academy.'],
  related: ['sport-records', 'parent-app'], keys: 'tournament match fixture result score league cup certificate squad' });

add({ slug: 'sport-records', cat: 'coaching', title: 'Sport records: levels, bests, fitness and trials', who: ['Owner', 'Manager', 'Coach'],
  desc: 'Track levels and gradings, personal bests, fitness tests, match stats and team trials for every sport. Parents see their child\'s record.',
  img: 'admin-sport', alt: 'Sport records squad view',
  intro: 'Sport records follow each batch\'s sport: belts for karate, times for swimming, juggling for football, and so on.',
  parts: [
    { h: 'Tabs', list: ['<b>Squad</b>: each player\'s level, position or event and key record. Tap a player for the full record.', '<b>Levels & gradings</b> (or Belts & gradings): plan a grading, pick who is taking it, then enter results. Parents get the date in their app.', '<b>Records & fitness</b>: personal bests and fitness tests over time.', '<b>Trials</b>: team selections, with places and scores.', 'Some sports add tabs such as <b>Ladder</b>, <b>Scorecards</b>, <b>Routes</b> or equipment.'] },
    { h: 'Certificates and videos', p: ['Players can get a level certificate from their record. Coaches can also share video links (YouTube or Google Drive) on a player\'s record. Parents see them under <b>Videos from the coach</b>.'] }
  ],
  tips: ['Marked a player Passed by mistake? Open the grading Results, change it back, and their level goes back too.', 'Entered a ladder match wrongly? Tap <b>Remove</b> on the newest match and the ladder goes back to before.'],
  related: ['player-progress', 'tournaments-and-matches', 'more-than-one-sport'], keys: 'records level belt grading personal best fitness test trial selection stats' });

add({ slug: 'player-progress', cat: 'coaching', title: 'Player progress cards', who: ['Coach', 'Owner', 'Parent'],
  desc: 'Coaches rate each player\'s skills out of 5 and add a note. Parents see the progress card, badges and records in their app.',
  img: 'm-parent-progress', alt: 'Progress card in the parent app',
  intro: 'Rate skills every few weeks so parents see how their child is improving.',
  steps: [['Open Player progress', 'In the coach app, pick a player.'], ['Rate each skill', 'Out of 5. The skills match the batch\'s sport.'], ['Note for parents', 'One or two lines on what is going well and what comes next.'], ['Save and share', 'The parent sees it under <b>Progress & health</b>.']],
  tips: ['Players who already have a card this month show a ✓ in the list.', 'Parents also see badges such as full attendance and player of the match.'],
  related: ['sport-records', 'coach-app', 'parent-app'], keys: 'progress card report card skills rating feedback note' });

add({ slug: 'health-and-documents', cat: 'coaching', title: 'Health, injuries and documents', who: ['Owner', 'Manager', 'Coach'],
  desc: 'Log injuries, keep blood group, allergies and emergency contacts, and collect birth certificates, photos and consent forms from parents.',
  img: 'admin-health', alt: 'Health & documents page',
  intro: 'Everything about player safety in one page.',
  parts: [
    { h: 'Injuries', list: ['Tap <b>Log an injury</b>: player, what happened, <b>Out</b> or <b>Light training only</b>, and expected return date.', 'Save and the parent is told. The coach sees who is out.', 'Change it to Light training or <b>Fit again</b> as they recover.'] },
    { h: 'Medical notes', list: ['Blood group, allergies, a note for the coach and the emergency contact.', 'Coaches see allergies for their own players.'] },
    { h: 'Documents', list: ['Birth certificate, photo, medical form and parent consent.', 'Parents upload them in their app. Tap <b>Ask parents</b> to request missing ones.', 'Tap a cross to mark a paper copy as received.'] }
  ],
  tips: ['Coaches see medical details and documents only for players in their own batches.'],
  related: ['missing-details-on-whatsapp', 'parent-app'], keys: 'injury medical allergy blood group emergency contact documents birth certificate consent form' });

add({ slug: 'kit-and-equipment', cat: 'coaching', title: 'Kit and equipment stock', who: ['Owner', 'Manager'],
  desc: 'Track balls, cones, bibs and kit at all grounds. Set a minimum and low items turn red. Record kit given to each player.',
  img: 'admin-kit', alt: 'Kit & equipment stock list',
  intro: 'Know what you have before a session, not during it.',
  steps: [['Add an item', 'Name, how many you have and <b>Keep at least</b>.'], ['Update counts', 'Tap − or + as stock goes out or comes in.'], ['Watch for red', 'Items below the minimum turn red and are listed at the top.']],
  parts: [{ h: 'Kit given to players', p: ['The <b>Kit given to players</b> list shows who has their kit. Mark a player\'s kit as given with their size; their number and name are noted for printing.'] }],
  tips: ['Need to restock? See the <a href="/guide/grow-kit-store">Kit store</a>.'],
  related: ['grow-kit-store'], keys: 'kit equipment stock inventory balls cones bibs jersey' });

/* ---------------- Notices and offers ---------------- */
add({ slug: 'notices', cat: 'talk', title: 'Send notices to parents and coaches', who: ['Owner', 'Manager', 'Coach'],
  desc: 'Post holidays, ground changes and match days to all parents, one batch, one branch or coaches only. It shows in the app at once.',
  img: 'admin-notices', alt: 'Post a notice form',
  intro: 'Notices replace the WhatsApp group: they reach the right parents and stay in the app.',
  steps: [['Open Notices', 'Type a title.'], ['Send to', 'All parents, one batch, one branch, or coaches only.'], ['Message', 'Keep it short: what, when, where.'], ['Post notice', 'It shows in their app straight away. Notices from the owner also go by email.']],
  tips: ['Coaches can post to their own batches\' parents.', 'Tap <b>Remove</b> to take an old notice down.'],
  related: ['offers', 'notifications', 'branches'], keys: 'notice announcement message broadcast holiday circular' });

add({ slug: 'offers', cat: 'talk', title: 'Send offers: camps, discounts and kit sales', who: ['Owner', 'Manager', 'Parent'],
  desc: 'Send holiday camps, fee discounts, kit sales and bring-a-friend offers. Parents get a phone notification and tap I\'m interested.',
  img: 'admin-offers', alt: 'Offers page',
  intro: 'Fill your camps and sell kit without chasing parents one by one.',
  steps: [
    ['New offer', 'Pick the type: fee discount, holiday camp, kit sale, bring a friend, clinic or event, or other.'],
    ['Send to', 'All parents, all parents of one sport, or one batch.'],
    ['Details', 'Title, details, an optional offer price and regular price, and the last day.'],
    ['Send', 'Parents get a phone notification and a bell entry, and see it on their Home screen.'],
    ['Follow up', 'Parents tap <b>I\'m interested</b>. You see their name with WhatsApp and call buttons in the Interested list.']
  ],
  tips: ['Parents can turn offer notifications off. They still see offers in the app.', 'No email is sent for offers.'],
  related: ['notices', 'notifications'], keys: 'offer camp discount promotion kit sale referral bring a friend' });

add({ slug: 'notifications', cat: 'talk', title: 'Notifications and the bell', who: ['Everyone'],
  desc: 'How Veyra Academy notifies people: the bell, phone notifications, emails, and what to do on iPhone.',
  img: 'm-parent-home', alt: 'Bell with new notifications',
  intro: 'The bell at the top shows what is new. A red number shows how many.',
  parts: [
    { h: 'Parents are told about', list: ['Their child marked absent or late.', 'Fee reminders and receipts.', 'Notices, offers and injury updates.'] },
    { h: 'Owners see', list: ['UPI payments to check.', 'What coaches, the manager and parents just did, in the live list on the Dashboard.'] },
    { h: 'Phone notifications', p: ['Allow notifications when the app asks. On iPhone they work only after <a href="/guide/install-the-app">Add to Home Screen</a> (iOS 16.4 or newer).'] }
  ],
  related: ['install-the-app', 'fee-reminders', 'offers'], keys: 'notification bell push alert iphone' });

/* ---------------- Money and reports ---------------- */
add({ slug: 'salaries-and-leave', cat: 'money', title: 'Coach salaries and leave', who: ['Owner'],
  desc: 'Salaries are worked out from coach attendance, monthly or per day. Record paid or unpaid leave, advances and bonuses, then mark paid.',
  img: 'admin-money', alt: 'Coach & staff salaries',
  intro: 'Open <b>Expenses & salaries</b>. Each coach\'s pay for the month is worked out from their attendance.',
  parts: [
    { h: 'Pay a coach', list: ['Tap <b>Mark paid</b> next to the coach.', 'The worked-out amount is filled in. Change it for an advance, bonus or cut and add a note.', 'Tap <b>Mark paid</b>.'] },
    { h: 'Different pay at each place', list: ['Coaches & staff › Manage › Pay: pick <b>Per day, by place</b>.', 'Type the amount for one day at each place, for example Vibgyor ₹1,200 and Imperium ₹600. Places are your branches, or venues when a batch has no branch.', 'Mark the coach present as usual. The app knows from the batch where they were and adds up the salary.', 'A day at two places pays both. A day with no batch pays the usual amount.'] },
    { h: 'Leave', list: ['Coaches & staff › Manage › <b>Leave / holiday</b>: first day, last day, paid or unpaid, reason.', 'Monthly pay: each unpaid leave day cuts one day\'s pay.', 'Per-day pay: paid leave days are paid like days worked.', 'Pay by place: each day is paid at the rate of the branch or venue the coach worked at. Two places in one day pay both.'] }
  ],
  related: ['coach-attendance', 'expenses', 'coaches-and-staff'], keys: 'salary payroll pay coach leave holiday advance bonus per day branch place centre different rate' });

add({ slug: 'expenses', cat: 'money', title: 'Expenses and what is left over', who: ['Owner'],
  desc: 'Record ground rent, equipment and other expenses and see fees received, salaries, expenses and what is left over each month.',
  img: 'admin-money', alt: 'Expenses & salaries summary',
  intro: 'The top of <b>Expenses & salaries</b> shows the month: fees received, salaries, expenses and what is left over.',
  steps: [['Tap Add expense', 'What it was for, amount, type (equipment, rent, tournament, travel, medical, marketing, other) and date.'], ['Save', 'It is added to the month.']],
  tips: ['Tournament entry fees are added to expenses for you.'],
  related: ['salaries-and-leave', 'reports'], keys: 'expense spending rent profit loss left over accounts' });

add({ slug: 'reports', cat: 'money', title: 'Reports and CSV downloads', who: ['Owner'],
  desc: 'See fees collected by month, attendance by batch, paid-on-time rate, active players and trial-to-joined rate. Download fees and attendance CSV.',
  img: 'admin-reports', alt: 'Reports page',
  intro: '<b>Reports</b> shows the last six months.',
  parts: [{ h: 'What it shows', list: ['Fees collected each month.', 'Attendance by batch for this month.', 'Paid on time (by the late-fee date) last month.', 'Active players and how many left.', 'Trial to joined, from the Admissions board.', '<b>Fees CSV</b> and <b>Attendance CSV</b> to open in Excel or Google Sheets.'] }],
  related: ['expenses', 'admissions', 'download-your-data'], keys: 'report analytics csv export chart collection attendance' });

add({ slug: 'download-your-data', cat: 'money', title: 'Download all your data', who: ['Owner'],
  desc: 'Your academy data belongs to you. Download all of it from Settings at any time. It is kept even when a plan ends.',
  img: 'admin-setup', alt: 'Your data section in Settings',
  intro: 'Your academy\'s data belongs to you. The server keeps daily backups, and updates never delete your data. For lists, use Players › Export CSV, and Reports for fees and attendance.',
  steps: [['Open Settings & plan', 'Scroll to <b>Your data</b>.'], ['Tap Download all data', 'You get one file with everything in your academy.']],
  related: ['reports', 'plans-and-payment'], keys: 'data export backup download privacy' });

/* ---------------- Apps by role ---------------- */
add({ slug: 'manager-app', cat: 'apps', title: 'The manager app', who: ['Manager'],
  desc: 'What a manager does in Veyra Academy: coach attendance, player attendance, leads and admissions, players, batches, notices and coaching pages.',
  img: 'manager-home', alt: 'Manager home screen',
  intro: 'The manager runs the day. They do not see fee totals, salaries or settings.',
  parts: [
    { h: 'Today', p: ['Staff in today, sessions today, new leads from the last 7 days and players with low attendance.'] },
    { h: 'Pages', list: ['<b>Coach attendance</b>: mark coaches as they arrive.', '<b>Player attendance</b>: any batch, up to 30 days back.', '<b>Leads & admissions</b>: the admissions board.', '<b>Players</b> and <b>Batches</b>.', '<b>Notices</b> and <b>Offers</b>.', '<b>Tournaments</b>, <b>Training plan</b>, <b>Sport records</b>, <b>Health & documents</b>, <b>Grounds</b> and <b>Kit & equipment</b>.'] },
    { h: 'Bottom bar on phones', p: ['Home, Coaches, Attendance and Leads.'] }
  ],
  related: ['coach-attendance', 'take-attendance', 'admissions'], keys: 'manager app role permissions' });

add({ slug: 'coach-app', cat: 'apps', title: 'The coach app', who: ['Coach'],
  desc: 'What a coach does in Veyra Academy: today\'s sessions, one-tap attendance, training plans, matches, player progress and sport records.',
  img: 'm-coach-home', alt: 'Coach home screen on a phone',
  intro: 'Coaches see only their own batches. The app is made for a phone on the field.',
  parts: [
    { h: 'Today', p: ['My sessions today with <b>Take attendance</b>, injured players, the next match and the latest notice.'] },
    { h: 'Pages', list: ['<b>Take attendance</b>: today only.', '<b>Fees</b>: only if the owner shares them. Read only. Search a player or tap <b>Paid</b> or <b>To pay</b> to see who has paid, with a WhatsApp reminder button.', '<b>Training plan</b>, <b>Matches</b>, <b>Player progress</b> and <b>Sport records</b>.', '<b>My attendance</b>: your month and check-in times.', '<b>Notices</b>: read and post to your batches\' parents.'] },
    { h: 'Bottom bar on phones', p: ['Home, Mark, Training and Matches.'] }
  ],
  tips: ['Coaches cannot mark fees paid or see money pages.'],
  related: ['take-attendance', 'training-plans', 'player-progress'], keys: 'coach app trainer role' });

add({ slug: 'parent-app', cat: 'apps', title: 'The parent app', who: ['Parent'],
  desc: 'What parents see in Veyra Academy: attendance calendar, fees and UPI payment, matches, progress card, health, notices, offers and events.',
  img: 'm-parent-home', alt: 'Parent home screen on a phone',
  intro: 'Parents get their login by email when the academy adds their child. Everything about their child is in one place.',
  parts: [
    { h: 'Home', p: ['Next session, today\'s attendance, this month\'s attendance, fees, offers, matches coming up and the latest notice.'] },
    { h: 'Pages', list: ['<b>Attendance</b>: a calendar for each month. A notification comes as soon as the coach marks your child absent or late.', '<b>Fees</b>: what is due for each child, pay by UPI and past payments with receipts.', '<b>Matches</b>: tournaments, results, goals or stats and certificates.', '<b>Progress & health</b>: progress card, coach\'s note, badges, sport record, videos from the coach, health details and forms to upload.', '<b>Notices</b> and <b>Offers</b>.'] },
    { h: 'More than one child', p: ['Each child shows at the top. Tap a name to switch. They can play different sports.', 'Fees shows what is due for each child and the total.'] },
    { h: 'Children in two academies', p: ['If both academies use Veyra Academy with the same parent email, one login opens both. The other academy shows at the top of Home and Fees, with the number of new alerts. Tap it to switch.'] }
  ],
  related: ['parent-pay-fees', 'player-progress', 'notifications'], keys: 'parent app family child guardian two children siblings two academies switch academy different sports' });

add({ slug: 'parent-pay-fees', cat: 'apps', title: 'For parents: pay fees by UPI', who: ['Parent'],
  desc: 'Pay your child\'s academy fee by UPI in the Veyra Academy app: open your UPI app or scan the QR, then paste the 12-digit transaction ID.',
  img: 'm-parent-fees', alt: 'Fees page in the parent app',
  intro: 'You pay the academy directly. The money goes to the academy\'s own UPI ID.',
  steps: [
    ['Open Fees', 'Tap <b>Pay</b> on the month that is due.'],
    ['Pay', 'On a phone tap <b>Open UPI app</b>. On a laptop scan the QR code with GPay, PhonePe or Paytm. You can also copy the UPI ID.'],
    ['Come back and tap I have paid', 'Paste the 12-digit transaction ID (UTR) from your UPI app.'],
    ['Wait for approval', 'The academy matches it in their bank. You get the receipt in the app.']
  ],
  tips: ['Paid in cash to the coach or the office? That counts too. The academy marks it paid and you get a receipt.', 'If the academy cannot find your ID, they reject it with a reason. Check the ID and send it again.'],
  related: ['parent-app', 'receipts', 'approve-upi-payments'], keys: 'parent pay fees upi gpay phonepe paytm transaction id utr qr' });

/* ---------------- Grow ---------------- */
add({ slug: 'grow-get-new-parents', cat: 'grow', title: 'Get new parents with Veyra Find', who: ['Owner'],
  desc: 'List your academy on Veyra Find so parents nearby can find you and book a trial class. Requests land in Admissions.',
  img: 'admin-find', alt: 'Get new parents page',
  intro: 'Parents search Veyra Find for academies near them and book a trial class. Requests land in your Admissions board.',
  steps: [['Open Get new parents', 'Under Grow in the owner menu.'], ['Turn on your listing', 'Add a few lines about your academy, your area and city, and pictures.'], ['Trial classes', 'Take trial requests or not, and set a trial price (0 = free).'], ['Share your link', 'Tap <b>Copy your page link</b> and put it in your Instagram bio and WhatsApp status.']],
  tips: ['Parents see your batches, days, times, fees and venues. Never your players.', 'A number of trial requests each month are free. The page shows how many are left and the price of more.'],
  related: ['admissions', 'grow-overview'], keys: 'veyra find listing new students leads trial marketing' });

add({ slug: 'grow-kit-store', cat: 'grow', title: 'Kit store: bulk orders from partners', who: ['Owner', 'Manager'],
  desc: 'Order jerseys, balls and gear in bulk from Veyra partner stores. Prices drop as quantity grows. The partner invoices and delivers.',
  img: 'admin-store', alt: 'Kit store',
  intro: 'Order team kit and gear in bulk. The partner store invoices you and delivers.',
  steps: [['Open Kit store', 'Browse items with prices, bulk prices and minimum quantity.'], ['Add to cart', 'Pick sizes and quantity.'], ['Place the order', 'Track it under <b>Your orders</b>. You can cancel while it is still placed.']],
  related: ['kit-and-equipment', 'grow-overview'], keys: 'kit store order jersey bulk buy equipment shop' });

add({ slug: 'grow-overview', cat: 'grow', title: 'All Grow add-ons', who: ['Owner', 'Manager', 'Coach', 'Parent'],
  desc: 'Hire coaches, sell event tickets, rent out empty ground hours, find sponsors, scout profiles, coach courses and sports cover.',
  img: 'admin-events', alt: 'Events & tickets page',
  intro: 'The <b>Grow</b> section of the owner menu has add-ons that bring parents, income and help. Each page explains its own price before you use it.',
  parts: [
    { h: 'Get new parents', p: ['Your page on Veyra Find. See <a href="/guide/grow-get-new-parents">Get new parents</a>.'] },
    { h: 'Kit store', p: ['Bulk kit from partners. See <a href="/guide/grow-kit-store">Kit store</a>.'] },
    { h: 'Hire coaches', p: ['Post a job on Veyra Coach Jobs for free. Applicants show here with their experience and certificates. Shortlist, mark hired or not now, and reply on WhatsApp or email.'] },
    { h: 'Events & tickets', p: ['Sell tickets for sports day, finals and camps. Buyers pay your UPI ID and you confirm with <b>Received</b>. Each ticket has a QR code, and <b>At the gate</b> lets people in. Free tickets cost nothing.'] },
    { h: 'Rent out grounds', p: ['Let teams book your empty hours online. Set the price per hour, opening times and days. Your batch times stay blocked. Teams pay your UPI ID and you confirm.'] },
    { h: 'Sponsors', p: ['List what a local brand gets, like a jersey logo or banners. Brands see your player numbers, never names. Accept to share your email.'] },
    { h: 'Scout profiles', p: ['Parents can switch on a scout profile for their child. Approved clubs and scouts see the first name, age group, sport, records and the coach\'s comment. Never a photo or contact. Coaches add the comment.'] },
    { h: 'Courses & cover', p: ['Short courses with a certificate for your coaches, a sports cover enquiry with a licensed partner, and any Veyra fees from tickets and bookings.'] }
  ],
  tips: ['Ticket and booking money goes to your own UPI ID. Veyra\'s small per-ticket and per-booking fees are paid in Courses & cover; unpaid after 30 days, your public grounds and events pause.'],
  related: ['grow-get-new-parents', 'grow-kit-store', 'grow-rent-grounds'], keys: 'grow marketplace jobs hire events tickets sponsors scouts courses insurance cover rent' });

add({ slug: 'grow-rent-grounds', cat: 'grow', title: 'Rent out your grounds in empty hours', who: ['Owner', 'Manager'],
  desc: 'Earn from empty hours: teams book free slots on your grounds online, pay your UPI ID and you confirm. Batch times stay blocked.',
  img: 'admin-rent', alt: 'Rent out venues page',
  intro: 'Turn empty hours into income.',
  steps: [['Open Rent out grounds', 'Pick a venue and turn on <b>Let teams book free hours online</b>.'], ['Set price and times', 'Price an hour, opening and closing time, days and sport.'], ['Confirm bookings', 'Check the UPI transaction ID in your bank, then tap <b>Received</b>. Or <b>Decline</b>.']],
  related: ['venues-and-grounds', 'grow-overview'], keys: 'rent ground booking turf hourly earn' });

/* ---------------- Help ---------------- */
add({ slug: 'faq', cat: 'help', title: 'Questions and quick fixes', who: ['Everyone'],
  desc: 'Answers to common Veyra Academy questions: fees, UPI, logins, data safety, GST, sports, devices and support.',
  img: '', alt: '',
  intro: 'Short answers to what academies ask most.',
  faq: [
    ['Does fee money go through Veyra?', 'No. Parents pay your academy\'s own UPI ID. You approve each payment. Veyra never holds your fee money.'],
    ['Is GST added?', 'No GST is added to Veyra Academy plans, and fee receipts say "No GST charged".'],
    ['Which sports does it support?', 'Thirty sports, including football, cricket, badminton, tennis, swimming, skating, athletics, karate, chess and yoga, plus Other for any sport. Each batch can have its own sport.'],
    ['Do I need to install anything?', 'No. It runs in the browser. You can install it on a phone from the browser, or download the app for a Windows PC. See Install the app.'],
    ['A parent did not get their login', 'Check the parent email on the player. Then go to Parents, tap New password and send it to them on WhatsApp.'],
    ['A parent paid but it is not showing', 'Ask them to tap I have paid in Fees and paste the 12-digit transaction ID. It then shows under UPI payments to check.'],
    ['I approved a payment by mistake', 'Write to marketing@veyracreatives.com with the player and month and we will help.'],
    ['Can coaches see fees?', 'Only if you turn on Coaches see fees for their own batches in Settings. It is read only and limited to their batches.'],
    ['Is my data safe?', 'Data is stored on a server in India with daily backups. It is never sold or used for ads. You can download all of it from Settings.'],
    ['What happens when the trial ends?', 'Buy a Monthly or Yearly plan in Settings & plan. Your data is kept.'],
    ['Can I use it for more than one centre?', 'Yes. Give batches a branch name. See Branches.'],
    ['How do I get help?', 'Email marketing@veyracreatives.com. We reply the same day.']
  ],
  related: ['what-is-veyra-academy', 'plans-and-payment', 'parent-pay-fees'], keys: 'faq help support questions problem troubleshoot fix contact' });

module.exports = { CATS, ARTICLES: A };
