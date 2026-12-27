export type SchoolLevel = 'Primary' | 'Middle' | 'High' | 'Higher Secondary';
export type SchoolCategory = 'FAS' | 'EVS' | 'NSP' | 'PSRap';
export type SchoolShift = 'Morning' | 'Afternoon' | 'Double Shift';
export type GenderType = 'Boys' | 'Girls' | 'Co-Education';
export type EvaluationStatus = 'Satisfactory' | 'Needs Attention' | 'Critical';

export type PhotoVerificationStatus =
  | 'Pending'
  | 'Verified'
  | 'Rejected'
  | 'Maintenance Required'
  | 'Other';

export type IndicatorStatus =
  | 'Approved'
  | 'Maintenance Required'
  | 'Rejected'
  | 'Pending';

export type VisitType =
  | 'Functionality Visit'
  | 'SIS Verification'
  | 'Infrastructure Verification Visit'
  | 'Books Distribution Visit'
  | 'Inquiry Visit'
  | 'General Visit';

export type ChecklistStatus = 'Compliant' | 'Non-Compliant' | 'Needs Attention' | 'N/A';

export type EventType =
  | 'Morning Assembly'
  | 'Independence Day / National Event'
  | 'Annual Sports Day'
  | 'Parent-Teacher Meeting (PTM)'
  | 'Plantation Drive'
  | 'Health & Hygiene Campaign'
  | 'Quiz / Debate / Naat Competition'
  | 'Annual Prize Distribution'
  | 'Other Ceremony';

export interface SchoolUtilities {
  electricity: boolean;
  drinkingWater: boolean;
  boundaryWall: boolean;
  washrooms: boolean;
  scienceLab: boolean;
  library: boolean;
}

export interface SchoolInfrastructure {
  buildingOwnership: 'Owned' | 'Rented' | 'Community / Donated' | 'Government';
  buildingCondition: 'Good' | 'Fair' | 'Needs Repair' | 'Dangerous';
  totalClassrooms: number;
  functionalClassrooms: number;
  dangerousClassrooms: number;
  boundaryWallStatus: 'Complete' | 'Partial' | 'Damaged' | 'None';
  boundaryWallHeightFt: number;
  mainGateFunctional: boolean;
  drinkingWaterSource: 'Filtration Plant' | 'Electric Cooler' | 'Hand Pump' | 'WASA / Tap' | 'None';
  waterFiltration: boolean;
  drinkingWaterFunctional: boolean;
  totalToilets: number;
  functionalToilets: number;
  girlsToilets: number;
  boysToilets: number;
  handwashingStation: boolean;
  electricity: boolean;
  solarOrBackup: boolean;
  fansCount: number;
  lightsCount: number;
  studentDesks: number;
  teacherChairs: number;
  whiteboards: number;
  scienceLab: boolean;
  computerLab: boolean;
  library: boolean;
  playground: boolean;
  disabilityRamp: boolean;
  firstAidKit: boolean;
  fireExtinguisher: boolean;
  internetAvailable: boolean;
  cctvAvailable: boolean;
  pefBoardDisplayed: boolean;
  qatResultDisplayed: boolean;
  cleanlinessStatus: 'Good' | 'Satisfactory' | 'Poor';
  remarks: string;
  lastUpdatedAt: string; // YYYY-MM-DD
}

export interface SchoolEvent {
  id: string;
  title: string;
  eventType: EventType;
  eventDate: string; // YYYY-MM-DD
  participantsCount: number;
  chiefGuestOrOrganizer: string;
  summary: string;
  outcome: string;
  createdAt: string;
}

export interface ClassAttendanceRow {
  id: string;
  className: string;
  totalStudents: number;
  presentStudents: number;
  teacherAssigned: string;
}

export interface MonitoringIndicator {
  id: string;
  label: string;
  category: string;
  policyRef?: string;
  status: IndicatorStatus;
  faultArea: string;
  remarks: string;
  updatedAt: string; // YYYY-MM-DD
  reviewedBy: string;
}

export interface School {
  id: string;
  emisCode: string;
  completeCode: string;
  category: SchoolCategory;
  phase: string;
  portalPassword: string;
  mustChangePassword?: boolean;
  securityQuestion?: string;
  securityAnswerHash?: string;
  recoveryCodeHash?: string;
  lastPasswordChange?: string;
  name: string;
  level: SchoolLevel;
  shift: SchoolShift;
  genderType: GenderType;
  province: string;
  district: string;
  tehsil: string;
  unionCouncil: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  establishedYear: number | null;
  enrollment: number;
  classrooms: number;
  functionalClassrooms: number;
  principalName: string;
  principalPhone: string;
  principalEmail: string;
  principalPhoneVerified?: boolean;
  principalEmailVerified?: boolean;
  utilities: SchoolUtilities;
  infrastructure: SchoolInfrastructure;
  events: SchoolEvent[];
  teacherAttendanceRegisterDate?: string;
  visitRegisterDate?: string;
  classesData: ClassAttendanceRow[];
  indicators: MonitoringIndicator[];
  lastInspectionDate: string; // YYYY-MM-DD
  status: EvaluationStatus;
  notes: string;
  coverPhotoId?: string;
  createdAt: string;
  updatedAt: string;
}

export type StaffDesignation =
  | 'Principal / Head Teacher'
  | 'Senior Teacher'
  | 'Subject Specialist'
  | 'Primary Teacher'
  | 'Elementary Teacher'
  | 'Lab Assistant'
  | 'Admin Officer'
  | 'Support Staff / Chowkidar';

export type AttendanceStatus = 'Present' | 'On Leave' | 'Transferred' | 'Vacant';

export interface StaffMember {
  id: string;
  schoolId: string;
  employeeCode: string;
  fullName: string;
  cnic: string;
  designation: StaffDesignation;
  subject: string;
  qualification: string;
  phone: string;
  email: string;
  joiningDate: string; // YYYY-MM-DD
  status: AttendanceStatus;
  notes: string;
}

export interface StudentRecord {
  id: string;
  schoolId: string;
  registrationNo: string; // digits only, globally unique
  studentName: string;
  fatherName: string;
  className: string;
  bFormNo: string; // XXXXX-XXXXXXX-X
  picStorageKey?: string;
  createdAt: string;
  updatedAt: string;
}

export type PhotoCategory =
  | 'Main Gate'
  | 'Building'
  | 'Boundary Wall'
  | 'Washroom'
  | 'Classroom'
  | 'Drinking Water'
  | 'Playground / Assembly'
  | 'Science / Computer Lab'
  | 'Teacher Attendance Register'
  | 'Visit Register'
  | 'Other';

export interface PhotoLog {
  id: string;
  schoolId: string;
  title: string;
  category: PhotoCategory;
  captureDate: string; // YYYY-MM-DD
  registerDate?: string; // YYYY-MM-DD (used for Attendance & Visit register photos)
  inspectorName: string;
  uploadedByRole: 'school' | 'monitor';
  uploadedByName: string;
  evaluationRating: EvaluationStatus;
  verificationStatus: PhotoVerificationStatus;
  verificationRemarks: string;
  verifiedBy: string;
  verifiedAt: string; // YYYY-MM-DD
  faultArea: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  imageUrl?: string;
  storageKey?: string;
  fileName: string;
  fileSizeKB: number;
  width?: number;
  height?: number;
  createdAt: string;
}

export interface VisitChecklistItem {
  id: string;
  label: string;
  policyRef: string;
  status: ChecklistStatus;
  remarks: string;
}

export interface MonitorVisit {
  id: string;
  schoolId: string;
  monitorName: string;
  monitorUsername: string;
  visitDate: string; // YYYY-MM-DD
  visitTime: string; // HH:MM
  visitType: VisitType;
  purpose: string;
  checklist: VisitChecklistItem[];
  approvedCount: number;
  maintenanceCount: number;
  rejectedCount: number;
  faultAreas: string[];
  totalClassesSnapshot: number;
  totalEnrollmentSnapshot: number;
  presentStudentsSnapshot: number;
  // Specific visit type fields
  sisReportedStudents?: number;
  physicalHeadcount?: number;
  ghostStudentsFound?: number;
  teacherRegisteredCount?: number;
  teacherPresentCount?: number;
  booksDemand?: number;
  booksReceived?: number;
  booksDistributed?: number;
  booksDeficit?: number;
  inquiryRefNo?: string;
  inquirySubject?: string;
  inquirySeverity?: 'Low' | 'Medium' | 'High' | 'Critical';
  inquiryRecommendation?: string;
  witnessesInterviewed?: string;
  teacherRegisterLastDate?: string;
  visitRegisterLastDate?: string;
  followUpDate?: string;
  summaryNotes: string;
  createdAt: string;
}

export type AdminAccountRole = 'admin' | 'monitor';

export interface AdminAccount {
  id: string;
  username: string;
  password: string;
  fullName: string;
  roleTitle: string;
  accountRole: AdminAccountRole;
  assignedDistrict?: string;
  email?: string;
  phone?: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  mustChangePassword?: boolean;
  securityQuestion?: string;
  securityAnswerHash?: string;
  recoveryCodeHash?: string;
  lastPasswordChange?: string;
}

export interface IndicatorTemplate {
  id: string;
  label: string;
  category: string;
  policyRef?: string;
}

export type AuthSession =
  | {
      role: 'admin';
      adminId: string;
      username: string;
      adminName: string;
      roleTitle: string;
    }
  | {
      role: 'monitor';
      monitorId: string;
      username: string;
      monitorName: string;
      roleTitle: string;
    }
  | {
      role: 'school';
      schoolId: string;
      emisCode: string;
      schoolName: string;
      principalName: string;
    };

export interface DistrictEntry {
  id: string;
  name: string;
  province: string;
  tehsils: string[];
}

export type AppView =
  | 'digimon'
  | 'overview'
  | 'schools'
  | 'indicators'
  | 'visits'
  | 'photos'
  | 'students'
  | 'staff'
  | 'reports'
  | 'corrections'
  | 'districts'
  | 'locations'
  | 'accounts';

export type AssignmentStatus = 'Assigned' | 'Draft' | 'Submitted';

export interface SchoolCluster {
  id: string;
  name: string;
  code: string;
  province: string;
  district: string;
  tehsil: string;
  assignedMonitorId: string;
  schoolIds: string[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface InspectionAssignment {
  id: string;
  clusterId?: string;
  schoolId: string;
  monitorId: string;
  monitorName: string;
  visitType: VisitType;
  scheduledDate: string; // YYYY-MM-DD
  status: AssignmentStatus;
  notes: string;
  draftedAt?: string;
  submittedAt?: string;
  visitId?: string;
  // Saved inspection draft / submission snapshot fields
  sisReportedStudents?: number;
  physicalHeadcount?: number;
  ghostStudentsFound?: number;
  teacherRegisteredCount?: number;
  teacherPresentCount?: number;
  booksDemand?: number;
  booksReceived?: number;
  booksDistributed?: number;
  booksDeficit?: number;
  teacherRegisterLastDate?: string;
  visitRegisterLastDate?: string;
  faultAreas?: string;
  approvedCount?: number;
  maintenanceCount?: number;
  rejectedCount?: number;
  correctionRequested?: boolean;
  correctionReason?: string;
  correctionRequestedAt?: string;
  correctionRequestedBy?: string;
  correctionStatus?: 'Pending' | 'Accepted' | 'Rejected';
  correctionDecidedAt?: string;
  correctionDecidedBy?: string;
  correctionDecisionNote?: string;
  schoolStatusDuringMonitoring?: 'Open' | 'Closed';
  addressVerification?: 'Correct' | 'Incorrect';
  createdAt: string;
  updatedAt: string;
}

export interface MneBackupPayload {
  version: number;
  appName?: string;
  exportedAt: string;
  districts?: DistrictEntry[];
  schools: School[];
  students?: StudentRecord[];
  staff: StaffMember[];
  photos: PhotoLog[];
  visits?: MonitorVisit[];
  clusters?: SchoolCluster[];
  assignments?: InspectionAssignment[];
  admins?: AdminAccount[];
  indicatorTemplates?: IndicatorTemplate[];
  photoDataMap?: Record<string, string>;
}
