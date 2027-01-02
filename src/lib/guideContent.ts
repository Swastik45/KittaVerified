export interface SignboardItem {
  label: string;
  detail: string;
}

export interface SignboardDef {
  step: string;
  kicker: string;
  title: string;
  shortTitle: string;
  summary: string;
  items: SignboardItem[];
  footnote?: string;
  accent?: string;
  icon: 'docs' | 'map' | 'shield' | 'flow';
}

export const GUIDE_CHAPTERS: SignboardDef[] = [
  {
    step: '01',
    kicker: 'PLATFORM SCOPE',
    title: 'What KittaVerified is — and is not.',
    shortTitle: 'Platform Scope',
    summary:
      'KittaVerified is an account-gated pre-transfer verification and inquiry platform for Nepal land parcels. It is not a government land registry, brokerage, or title insurance provider.',
    items: [
      { label: 'No anonymous access', detail: 'All parcel data, documents, and negotiations require an authenticated account.' },
      { label: 'Pre-transfer review only', detail: 'The platform checks submitted documents before inquiries open; it does not hold funds or transfer deeds.' },
      { label: 'Official authority', detail: 'Legal title, tax status, and final ownership transfer are governed exclusively by Malpot and Napi records.' },
      { label: 'Supported units', detail: 'Ropani–Aana–Paisa–Daam (Hill), Bigha–Kattha–Dhur (Terai), square metres, and hectares.' },
    ],
    footnote:
      'By creating an account or submitting a parcel, you agree to the KittaVerified Privacy Policy, Listing Rules, and Acceptable Use Guidelines.',
    accent: '#6ee7b7',
    icon: 'shield',
  },
  {
    step: '02',
    kicker: 'PRIVACY POLICY',
    title: 'How your land & identity data is protected.',
    shortTitle: 'Privacy Policy',
    summary:
      'Sensitive land and identity records are collected strictly for verification and dispute integrity — never sold, indexed publicly, or exposed via public storage URLs.',
    items: [
      { label: 'Data collected', detail: 'Account details, Lalpurja, Citizenship ID, Naksha map, tax receipt, plot coordinates, and inquiry messages.' },
      { label: 'Private storage only', detail: 'Uploaded files live in private buckets accessed solely through authenticated, server-verified routes.' },
      { label: 'Session & secret hygiene', detail: 'HttpOnly signed HS256 JWT cookies, rate-limited endpoints, CSRF Origin checks, and zero password/OTP leaks.' },
      { label: 'Retention & removal', detail: 'Records tied to active disputes or verified decisions are preserved for audit integrity; account removal requests are reviewed by admins.' },
    ],
    footnote:
      'Data is visible only to the submitting owner, authorized reviewing admins, and signed-in buyers within their permitted listing/thread scope.',
    accent: '#6ee7b7',
    icon: 'docs',
  },
  {
    step: '03',
    kicker: 'LISTING GUIDELINES',
    title: 'Submission rules & spatial checks.',
    shortTitle: 'Listing Rules',
    summary:
      'Every parcel submitted by an owner must pass automated geographic and document-integrity checks before entering admin review.',
    items: [
      { label: 'Four mandatory documents', detail: 'Current Lalpurja, Citizenship ID matching the account holder, Naksha map, and land tax clearance receipt.' },
      { label: 'Nepal bounds & district match', detail: 'Coordinates must fall inside Nepal and match the declared district; centroids are computed server-side.' },
      { label: 'Duplicate hash blocking', detail: 'Reused Lalpurja files are automatically rejected using SHA-256 content hashes (HTTP 409).' },
      { label: 'Polygon overlap prevention', detail: 'New boundaries that overlap existing active or pending parcels are blocked pending resolution.' },
    ],
    footnote:
      'Submitting altered, cropped, or third-party land documents without authorization may result in permanent account suspension.',
    accent: '#fcd34d',
    icon: 'map',
  },
  {
    step: '04',
    kicker: 'VERIFICATION POLICY',
    title: 'Accountable review & clear limits.',
    shortTitle: 'Review Policy',
    summary:
      'Every verification outcome is tied to a specific administrator and timestamp so decisions remain traceable and disputable if an error occurs.',
    items: [
      { label: 'Named reviewer record', detail: 'Both approvals and rejections preserve the reviewing admin user ID, timestamp, and status history.' },
      { label: 'Mandatory rejection reason', detail: 'Rejections record an explicit reason so owners know which document or boundary issue to fix.' },
      { label: 'Honest labels', detail: 'Boundaries are labelled “owner-declared” and papers “admin-checked” — never advertised as government-certified.' },
      { label: 'No warranty of title', detail: 'Admin review reduces fraud risk but does not replace in-person due diligence at Malpot or Napi.' },
    ],
    footnote:
      'KittaVerified assumes no liability for undisclosed encumbrances, rokkas, family claims, or discrepancies discovered during official registration.',
    accent: '#6ee7b7',
    icon: 'shield',
  },
  {
    step: '05',
    kicker: 'USER GUIDELINES',
    title: 'Rules for owners, buyers & conduct.',
    shortTitle: 'User Guidelines',
    summary:
      'All participants must act truthfully and keep parcel communications inside the recorded inquiry thread so both sides remain protected.',
    items: [
      { label: 'True ownership & authority', detail: 'Owners warrant they are the rightful holder or legally authorized representative for the submitted kitta.' },
      { label: 'One kitta, one active listing', detail: 'Do not create duplicate accounts or re-upload modified files to bypass review or list the same land twice.' },
      { label: 'Recorded negotiations', detail: 'Keep photos, price discussions, and commitments inside the thread so the evidence trail stays intact.' },
      { label: 'Prohibited conduct', detail: 'Fraud, impersonation, harassment, scraping, automated abuse, or bypassing authentication are strictly prohibited.' },
    ],
    footnote:
      'Violations may result in listing removal, thread freeze, account suspension, and preservation of records for lawful authorities.',
    accent: '#93c5fd',
    icon: 'flow',
  },
  {
    step: '06',
    kicker: 'LEGAL TRANSFER',
    title: 'Malpot handoff & governing terms.',
    shortTitle: 'Malpot & Terms',
    summary:
      'Once both parties agree inside the verified parcel record, all legal execution, identity verification, fee payment, and deed registration happen strictly offline at Malpot.',
    items: [
      { label: 'Original documents required', detail: 'Verify original Lalpurja, latest tax receipts, and seller IDs physically before signing or paying.' },
      { label: 'Official Malpot check', detail: 'Confirm absence of bank mortgages, court stays, or rokkas directly in the Land Revenue Office ledger.' },
      { label: 'No online payments held', detail: 'KittaVerified does not collect escrow, earnest money, or land purchase funds.' },
      { label: 'Full policy document', detail: 'Open the complete Privacy Policy, Terms of Use & Guidelines page before signing in.' },
    ],
    footnote:
      'Governing jurisdiction: laws of Nepal. Use KittaVerified only for lawful verification and inquiry of real property within Nepal.',
    accent: '#fcd34d',
    icon: 'flow',
  },
];
