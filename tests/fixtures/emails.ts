// Fake emails for classifier tests. All companies, people and addresses are invented.
import type { EmailCategory, Source } from "@/lib/domain";
import type { EmailInput } from "@/lib/classifier/types";

export interface Fixture {
  name: string;
  email: EmailInput;
  expect: {
    category: EmailCategory;
    company?: string | null;
    role?: string | null;
    source?: Source | null;
    /** true: rules should be confident on their own; false: should go to the review queue */
    confident: boolean;
  };
}

const d = (s: string) => new Date(s);

export const FIXTURES: Fixture[] = [
  {
    name: "greenhouse confirmation",
    email: {
      id: "f1",
      from: '"Brightloop Hiring Team" <no-reply@us.greenhouse-mail.io>',
      subject: "Thank you for applying to Brightloop",
      body: "Hi Sam,\n\nThanks for applying for the Senior Frontend Engineer position at Brightloop. We have received your application and our team will review it shortly.\n\nBest,\nBrightloop Recruiting",
      receivedAt: d("2026-11-02T10:00:00Z"),
    },
    expect: { category: "APPLICATION_CONFIRMATION", company: "Brightloop", role: "Senior Frontend Engineer", confident: true },
  },
  {
    name: "linkedin easy apply sent",
    email: {
      id: "f2",
      from: '"LinkedIn" <jobs-noreply@linkedin.com>',
      subject: "Sam, your application was sent to Quillstack",
      body: "Your application was sent to Quillstack\n\nBackend Developer\nQuillstack · Bengaluru (Hybrid)\nApplied on 3 Nov 2026",
      receivedAt: d("2026-11-03T08:00:00Z"),
    },
    expect: { category: "APPLICATION_CONFIRMATION", company: "Quillstack", role: "Backend Developer", source: "LINKEDIN", confident: true },
  },
  {
    name: "naukri applied",
    email: {
      id: "f3",
      from: '"Naukri" <info@naukri.com>',
      subject: "You have successfully applied to Data Analyst at Tarnwell Analytics",
      body: "Dear Sam,\nYou have successfully applied for the Data Analyst role at Tarnwell Analytics. Recruiters will reach out if your profile is shortlisted.",
      receivedAt: d("2026-11-04T08:00:00Z"),
    },
    expect: { category: "APPLICATION_CONFIRMATION", company: "Tarnwell Analytics", role: "Data Analyst", source: "NAUKRI", confident: true },
  },
  {
    name: "hackerrank assessment",
    email: {
      id: "f4",
      from: '"Fernwave Recruiting" <recruiting@fernwave.io>',
      subject: "Fernwave - Online Assessment for Software Engineer Intern",
      body: "Hi Sam,\n\nAs the next step for the Software Engineer Intern role, please complete the online assessment on HackerRank within 5 days. The test takes about 90 minutes.\n\nGood luck!\nFernwave Talent",
      receivedAt: d("2026-11-06T08:00:00Z"),
    },
    expect: { category: "ASSESSMENT_INVITE", company: "Fernwave", role: "Software Engineer Intern", confident: true },
  },
  {
    name: "codility take-home",
    email: {
      id: "f5",
      from: '"Orbitly Talent" <talent@orbitly.com>',
      subject: "Next step: take-home challenge",
      body: "Hello Sam,\n\nThank you for your interest in the Platform Engineer position at Orbitly. We'd like you to complete a take-home challenge on Codility. You will have 72 hours.",
      receivedAt: d("2026-11-07T08:00:00Z"),
    },
    expect: { category: "ASSESSMENT_INVITE", company: "Orbitly", role: "Platform Engineer", confident: true },
  },
  {
    name: "interview invite",
    email: {
      id: "f6",
      from: '"Priya at Brightloop" <priya@brightloop.com>',
      subject: "Interview invitation - Senior Frontend Engineer",
      body: "Hi Sam,\n\nWe enjoyed reviewing your application and would like to invite you to a technical interview for the Senior Frontend Engineer role at Brightloop. Please pick a slot using calendly.com/brightloop/tech.\n\nPriya",
      receivedAt: d("2026-11-09T08:00:00Z"),
    },
    expect: { category: "INTERVIEW_INVITE", company: "Brightloop", role: "Senior Frontend Engineer", confident: true },
  },
  {
    name: "recruiter phone screen",
    email: {
      id: "f7",
      from: '"Lumenforge Careers" <careers@lumenforge.ai>',
      subject: "Lumenforge: schedule your phone screen",
      body: "Hi Sam, thanks for applying to Lumenforge. We'd like to schedule a phone screen with our recruiter for the ML Engineer position. Please share your availability for next week.",
      receivedAt: d("2026-11-10T08:00:00Z"),
    },
    expect: { category: "INTERVIEW_INVITE", company: "Lumenforge", role: "ML Engineer", confident: true },
  },
  {
    name: "rejection with thanks for applying",
    email: {
      id: "f8",
      from: '"Quillstack Talent Acquisition" <no-reply@ashbyhq.com>',
      subject: "Update on your application to Quillstack",
      body: "Hi Sam,\n\nThank you for applying for the Backend Developer position at Quillstack. After careful review, we have decided not to move forward with your application at this time. We wish you the best in your job search.\n\nQuillstack",
      receivedAt: d("2026-11-11T08:00:00Z"),
    },
    expect: { category: "REJECTION", company: "Quillstack", role: "Backend Developer", confident: true },
  },
  {
    name: "rejection regret to inform",
    email: {
      id: "f9",
      from: '"Tarnwell Analytics HR" <hr@tarnwell.in>',
      subject: "Your application status",
      body: "Dear Sam,\n\nWe regret to inform you that you have not been selected for the Data Analyst role at Tarnwell Analytics. The position has been filled by candidates whose experience more closely matches our needs.",
      receivedAt: d("2026-11-12T08:00:00Z"),
    },
    expect: { category: "REJECTION", company: "Tarnwell Analytics", role: "Data Analyst", confident: true },
  },
  {
    name: "offer letter",
    email: {
      id: "f10",
      from: '"Fernwave People Team" <people@fernwave.io>',
      subject: "Offer letter - Software Engineer Intern at Fernwave",
      body: "Hi Sam,\n\nCongratulations! We are delighted to offer you the Software Engineer Intern position at Fernwave. Your offer letter with compensation details is attached. Please sign by Friday.\n\nWelcome to the team!",
      receivedAt: d("2026-11-20T08:00:00Z"),
    },
    expect: { category: "OFFER", company: "Fernwave", role: "Software Engineer Intern", confident: true },
  },
  {
    name: "linkedin job alert digest",
    email: {
      id: "f11",
      from: '"LinkedIn Job Alerts" <jobalerts-noreply@linkedin.com>',
      subject: "30+ new jobs for you: Frontend Engineer",
      body: "Your job alert for Frontend Engineer in Bengaluru\n\nNew jobs matching your preferences. Apply now to the Frontend Engineer position at Brightloop, Orbitly and more.\n\nUnsubscribe",
      receivedAt: d("2026-11-05T08:00:00Z"),
    },
    expect: { category: "IRRELEVANT", confident: true },
  },
  {
    name: "shopping newsletter",
    email: {
      id: "f12",
      from: '"Cartwheel Store" <deals@cartwheel.shop>',
      subject: "Weekend sale: 40% off sneakers",
      body: "Sale ends Sunday! Grab 40% off on all sneakers. Unsubscribe at any time.",
      receivedAt: d("2026-11-05T09:00:00Z"),
    },
    expect: { category: "IRRELEVANT", confident: true },
  },
  {
    name: "referral confirmation",
    email: {
      id: "f13",
      from: '"Orbitly Recruiting" <recruiting@orbitly.com>',
      subject: "We received your application",
      body: "Hi Sam, you were referred by Anika for the Data Engineer role at Orbitly. We have received your application and will be in touch.",
      receivedAt: d("2026-11-08T08:00:00Z"),
    },
    expect: { category: "APPLICATION_CONFIRMATION", company: "Orbitly", role: "Data Engineer", source: "REFERRAL", confident: true },
  },
  {
    name: "ambiguous recruiter follow-up",
    email: {
      id: "f14",
      from: '"Meera" <meera.k@lumenforge.ai>',
      subject: "Quick question",
      body: "Hi Sam, following up on our conversation about the role. Do you have a moment to chat about next steps this week?",
      receivedAt: d("2026-11-14T08:00:00Z"),
    },
    expect: { category: "IRRELEVANT", confident: false },
  },
  {
    name: "workday status update (vague)",
    email: {
      id: "f15",
      from: "kestrelbank@myworkday.com",
      subject: "Your application status has changed",
      body: "Hello Sam, there is an update on your candidacy for Risk Analyst. Please log in to the candidate portal to view it.",
      receivedAt: d("2026-11-15T08:00:00Z"),
    },
    expect: { category: "IRRELEVANT", company: "Kestrelbank", confident: false },
  },
  {
    name: "background check from vendor, employer named",
    email: {
      id: "f16",
      from: '"Background Check OnGrid" <noreply@ongrid.in>',
      subject: "Action required: complete your background verification",
      body: "Hi Sam,\n\nOnGrid has been engaged by Fernwave to carry out your pre-employment background verification. Please upload your documents within 3 days.\n\nTeam OnGrid",
      receivedAt: d("2026-12-16T12:54:00Z"),
    },
    expect: { category: "OFFER", company: "Fernwave", confident: false },
  },
  {
    name: "background check from vendor, no employer",
    email: {
      id: "f17",
      from: '"Background Check OnGrid" <noreply@ongrid.in>',
      subject: "Your BGV link",
      body: "Hello, please complete your verification using the link below. This link expires in 48 hours.",
      receivedAt: d("2026-12-16T13:00:00Z"),
    },
    expect: { category: "OFFER", company: null, confident: false },
  },
  {
    name: "explicit offer still wins over background check mention",
    email: {
      id: "f18",
      from: '"Orbitly People" <people@orbitly.com>',
      subject: "Your offer letter from Orbitly",
      body: "We are delighted to offer you the Platform Engineer role at Orbitly. Your offer letter is attached. A background check will follow once you sign.",
      receivedAt: d("2026-12-17T09:00:00Z"),
    },
    expect: { category: "OFFER", company: "Orbitly", confident: true },
  },
];
