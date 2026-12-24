export type UserRole = 'ADMIN' | 'OWNER' | 'BUYER' | 'USER' | 'COMPANY' | 'AUDITOR';

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  companyName: string | null;
  role: UserRole;
  createdAt: string;
};

export type LandDocumentKey = 'lalpurja' | 'citizenship' | 'naksa' | 'taxReceipt';

export type LandDocumentsStatus = Record<LandDocumentKey, boolean>;

export type LandReviewChecks = {
  malpotVerified: boolean;
  noEncumbranceConfirmed: boolean;
  napiMapVerified: boolean;
  taxCleared: boolean;
};

export type LandVerificationSummary = {
  district?: string;
  municipality?: string;
  wardNo?: string;
  kittaNo?: string;
  sheetNo?: string | null;
  malpotVerified?: boolean;
  noEncumbranceConfirmed?: boolean;
  napiMapVerified?: boolean;
  taxCleared?: boolean;
  status: string;
  verifiedAt: string | null;
  rejectionReason?: string | null;
  documents: LandDocumentsStatus;
};

export type LandVerificationDetails = {
  district: string;
  municipality: string;
  wardNo: string;
  kittaNo: string;
  sheetNo: string | null;
  ownerCitizenshipNo: string;
  status: string;
  documents: LandDocumentsStatus;
} & LandReviewChecks;

export type ParcelPlot = {
  id: string;
  ownerId?: string;
  title: string;
  description: string;
  locationName: string;
  latitude: number;
  longitude: number;
  areaHectares: number;
  measuredAreaHectares?: number | null;
  landUse?: string | null;
  price?: number | null;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED';
  listingStatus?: string;
  landParcelId?: string;
  rejectionReason?: string | null;
  landVerification?: LandVerificationSummary | null;
  boundaryGeoJson?: string | null;
  owner?: {
    id: string;
    name: string;
    email?: string;
    companyName: string | null;
  };
};

export type ThreadSummary = {
  id: string;
  listing: {
    id: string;
    title: string;
    locationName: string;
    price: number | null;
    listingStatus: string;
  };
  buyer: { id: string; name: string };
  owner: { id: string; name: string };
  messages: {
    body: string | null;
    attachmentKey: string | null;
    createdAt: string;
    senderId: string;
  }[];
  updatedAt: string;
};

export type ThreadMessage = {
  id: string;
  senderId: string;
  body: string | null;
  attachmentKey: string | null;
  attachmentUrl: string | null;
  createdAt: string;
  sender: { id: string; name: string };
};

export type ThreadDetail = {
  id: string;
  buyerId: string;
  ownerId: string;
  listing: {
    id: string;
    title: string;
    locationName: string;
    price: number | null;
    listingStatus: string;
  };
  buyer: { id: string; name: string };
  owner: { id: string; name: string };
  messages: ThreadMessage[];
};
