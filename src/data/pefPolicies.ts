import type {
  EventType,
  IndicatorTemplate,
  PhotoCategory,
  SchoolInfrastructure,
  VisitChecklistItem,
  VisitType,
} from '../types/mne';

export const VISIT_TYPES: VisitType[] = [
  'Functionality Visit',
  'SIS Verification',
  'Infrastructure Verification Visit',
  'Books Distribution Visit',
  'Inquiry Visit',
  'General Visit',
];

export const EVENT_TYPES: EventType[] = [
  'Morning Assembly',
  'Independence Day / National Event',
  'Annual Sports Day',
  'Parent-Teacher Meeting (PTM)',
  'Plantation Drive',
  'Health & Hygiene Campaign',
  'Quiz / Debate / Naat Competition',
  'Annual Prize Distribution',
  'Other Ceremony',
];

export const REQUIRED_SCHOOL_PHOTO_SLOTS: { category: PhotoCategory; label: string; note: string }[] = [
  { category: 'Main Gate', label: 'Main Gate & PEF Board', note: 'Clear front entrance with school name & PEF code visible' },
  { category: 'Building', label: 'School Building', note: 'Front elevation showing classrooms and roof condition' },
  { category: 'Boundary Wall', label: 'Boundary Wall', note: 'Perimeter wall height, safety, and gate integrity' },
  { category: 'Washroom', label: 'Washrooms / Toilets', note: 'Functional doors, cleanliness, and water supply' },
];

export const OPTIONAL_SCHOOL_PHOTO_SLOTS: { category: PhotoCategory; label: string; note: string }[] = [
  { category: 'Classroom', label: 'Classroom Interior', note: 'Seating, ventilation, lighting, and whiteboard' },
  { category: 'Drinking Water', label: 'Drinking Water Point', note: 'Filtration plant, cooler, or hand pump' },
  { category: 'Playground / Assembly', label: 'Playground / Assembly Area', note: 'Morning assembly ground or open activity space' },
  { category: 'Science / Computer Lab', label: 'Science / Computer Lab', note: 'Equipment or library shelving (if applicable)' },
];

export const REGISTER_PHOTO_SLOTS: { category: PhotoCategory; label: string; note: string }[] = [
  { category: 'Teacher Attendance Register', label: 'Teacher Attendance Register', note: 'Include latest marked register date' },
  { category: 'Visit Register', label: 'PEF Visit Register', note: 'Include latest signed monitor visit date' },
];

export const ALL_PHOTO_CATEGORIES: PhotoCategory[] = [
  'Main Gate',
  'Building',
  'Boundary Wall',
  'Washroom',
  'Classroom',
  'Drinking Water',
  'Playground / Assembly',
  'Science / Computer Lab',
  'Teacher Attendance Register',
  'Visit Register',
  'Other',
];

export const DEFAULT_PEF_INDICATOR_TEMPLATES: IndicatorTemplate[] = [
  // Zero-Tolerance & Governance
  {
    id: 'ind-pef-free-edu',
    label: 'Zero Tuition / Hidden Fee Charged (Free Education)',
    category: 'PEF Policy Compliance',
    policyRef: 'PEF-POL-01',
  },
  {
    id: 'ind-pef-corporal',
    label: 'Zero Corporal Punishment Compliance',
    category: 'PEF Policy Compliance',
    policyRef: 'PEF-POL-02',
  },
  {
    id: 'ind-pef-board',
    label: 'PEF Partnership Board & Complete Code Displayed at Gate',
    category: 'PEF Visibility',
    policyRef: 'PEF-VIS-01',
  },
  {
    id: 'ind-pef-qat',
    label: 'Latest QAT Result Summary Displayed',
    category: 'PEF Visibility',
    policyRef: 'PEF-VIS-02',
  },
  // Attendance & SIS
  {
    id: 'ind-pef-student-att',
    label: 'Student Attendance >= 80% (Physical vs Register)',
    category: 'Enrolment & SIS',
    policyRef: 'PEF-SIS-01',
  },
  {
    id: 'ind-pef-sis-sync',
    label: 'SIS Portal Data Matches Physical Headcount (No Ghost Students)',
    category: 'Enrolment & SIS',
    policyRef: 'PEF-SIS-02',
  },
  {
    id: 'ind-pef-teacher-att',
    label: 'Teacher Attendance >= 90% & CNIC Records Updated',
    category: 'Staff & Teaching',
    policyRef: 'PEF-HR-01',
  },
  // Mandatory Registers
  {
    id: 'ind-pef-teacher-reg',
    label: 'Teacher Attendance Register Daily Updated',
    category: 'Mandatory Registers',
    policyRef: 'PEF-REG-01',
  },
  {
    id: 'ind-pef-visit-reg',
    label: 'PEF Monitor Visit Register Maintained & Signed',
    category: 'Mandatory Registers',
    policyRef: 'PEF-REG-02',
  },
  {
    id: 'ind-pef-adm-reg',
    label: 'Admission / Withdrawal & Student Daily Registers Complete',
    category: 'Mandatory Registers',
    policyRef: 'PEF-REG-03',
  },
  // Infrastructure & Safety
  {
    id: 'ind-pef-building',
    label: 'Safe Building Structure, Ventilation & Classroom Lighting',
    category: 'Infrastructure',
    policyRef: 'PEF-INF-01',
  },
  {
    id: 'ind-pef-boundary',
    label: 'Complete Boundary Wall & Functional Main Gate',
    category: 'Infrastructure',
    policyRef: 'PEF-INF-02',
  },
  {
    id: 'ind-pef-washroom',
    label: 'Clean & Functional Separate Washrooms (Boys / Girls)',
    category: 'WASH & Hygiene',
    policyRef: 'PEF-WASH-01',
  },
  {
    id: 'ind-pef-water',
    label: 'Safe Drinking Water & Handwashing Facility Available',
    category: 'WASH & Hygiene',
    policyRef: 'PEF-WASH-02',
  },
  {
    id: 'ind-pef-furniture',
    label: 'Adequate Student Desks, Chairs & Electricity/Fans',
    category: 'Infrastructure',
    policyRef: 'PEF-INF-03',
  },
  // Academics, Books & Events
  {
    id: 'ind-pef-books',
    label: 'Free PTB Textbooks Distributed & Stock Recorded',
    category: 'Academic & Books',
    policyRef: 'PEF-BKS-01',
  },
  {
    id: 'ind-pef-assembly',
    label: 'Regular Morning Assembly, Events & PTM Records Maintained',
    category: 'Co-Curricular & Events',
    policyRef: 'PEF-EVT-01',
  },
  {
    id: 'ind-pef-safety',
    label: 'First Aid Kit & Basic Emergency Safety Available',
    category: 'Health & Safety',
    policyRef: 'PEF-SAF-01',
  },
];

export const VISIT_CHECKLIST_TEMPLATES: Record<
  VisitType,
  { id: string; label: string; policyRef: string }[]
> = {
  'Functionality Visit': [
    { id: 'fn-open', label: 'School opened on scheduled time', policyRef: 'PEF-FN-01' },
    { id: 'fn-head', label: 'Principal / Head Teacher physically present', policyRef: 'PEF-FN-02' },
    { id: 'fn-assembly', label: 'Morning assembly conducted properly', policyRef: 'PEF-FN-03' },
    { id: 'fn-classes', label: 'All classes actively engaged in teaching', policyRef: 'PEF-FN-04' },
    { id: 'fn-teachers', label: 'Present teachers match attendance register', policyRef: 'PEF-FN-05' },
    { id: 'fn-free-edu', label: 'Zero tuition fee / hidden charges verified', policyRef: 'PEF-POL-01' },
    { id: 'fn-corporal', label: 'Zero corporal punishment environment', policyRef: 'PEF-POL-02' },
    { id: 'fn-timetable', label: 'Class timetable & lesson plans available', policyRef: 'PEF-FN-06' },
  ],
  'SIS Verification': [
    { id: 'sis-headcount', label: 'Physical headcount matches SIS enrollment report', policyRef: 'PEF-SIS-01' },
    { id: 'sis-ghost', label: 'No ghost or duplicate student entries found', policyRef: 'PEF-SIS-02' },
    { id: 'sis-bform', label: 'Student B-Form / CRC records updated on SIS', policyRef: 'PEF-SIS-03' },
    { id: 'sis-dropout', label: 'Dropouts & new admissions timely updated', policyRef: 'PEF-SIS-04' },
    { id: 'sis-teacher', label: 'Teacher CNIC, qualification & salaries synced on SIS', policyRef: 'PEF-SIS-05' },
    { id: 'sis-classes', label: 'Class-wise sections & room allocation match SIS', policyRef: 'PEF-SIS-06' },
  ],
  'Infrastructure Verification Visit': [
    { id: 'inf-structure', label: 'Roofs, walls, and floors structurally safe', policyRef: 'PEF-INF-01' },
    { id: 'inf-boundary', label: 'Boundary wall complete & main gate lockable', policyRef: 'PEF-INF-02' },
    { id: 'inf-rooms', label: 'Adequate classroom space, light & ventilation', policyRef: 'PEF-INF-03' },
    { id: 'inf-washroom', label: 'Separate functional washrooms with privacy & doors', policyRef: 'PEF-WASH-01' },
    { id: 'inf-water', label: 'Clean drinking water & handwashing working', policyRef: 'PEF-WASH-02' },
    { id: 'inf-electric', label: 'Electricity, fans & lights functional', policyRef: 'PEF-INF-04' },
    { id: 'inf-furniture', label: 'Sufficient student desks & whiteboards', policyRef: 'PEF-INF-05' },
    { id: 'inf-firstaid', label: 'First aid kit & fire safety equipment available', policyRef: 'PEF-SAF-01' },
  ],
  'Books Distribution Visit': [
    { id: 'bk-demand', label: 'Accurate textbook demand submitted for session', policyRef: 'PEF-BKS-01' },
    { id: 'bk-received', label: 'Books received match PEF dispatch challan', policyRef: 'PEF-BKS-02' },
    { id: 'bk-free', label: 'All textbooks distributed free of cost', policyRef: 'PEF-BKS-03' },
    { id: 'bk-complete', label: 'Complete subject sets issued per class', policyRef: 'PEF-BKS-04' },
    { id: 'bk-register', label: 'Distribution register signed by parents / students', policyRef: 'PEF-BKS-05' },
    { id: 'bk-storage', label: 'Surplus stock stored cleanly in dry area', policyRef: 'PEF-BKS-06' },
  ],
  'Inquiry Visit': [
    { id: 'inq-notice', label: 'Official inquiry reference verified & recorded', policyRef: 'PEF-INQ-01' },
    { id: 'inq-statements', label: 'Statements taken from school head & relevant staff', policyRef: 'PEF-INQ-02' },
    { id: 'inq-records', label: 'Registers, fee receipts & attendance audited', policyRef: 'PEF-INQ-03' },
    { id: 'inq-parents', label: 'Parent / community feedback verified where needed', policyRef: 'PEF-INQ-04' },
    { id: 'inq-evidence', label: 'Photographic evidence attached & dated', policyRef: 'PEF-INQ-05' },
    { id: 'inq-rec', label: 'Objective finding & corrective action documented', policyRef: 'PEF-INQ-06' },
  ],
  'General Visit': [
    { id: 'gen-clean', label: 'Campus, classrooms & washrooms clean', policyRef: 'PEF-GEN-01' },
    { id: 'gen-board', label: 'PEF display board & complete code legible', policyRef: 'PEF-VIS-01' },
    { id: 'gen-treg', label: 'Teacher attendance register up to date', policyRef: 'PEF-REG-01' },
    { id: 'gen-vreg', label: 'Visit register available & signed', policyRef: 'PEF-REG-02' },
    { id: 'gen-events', label: 'Recent ceremony / assembly / PTM logs maintained', policyRef: 'PEF-EVT-01' },
    { id: 'gen-community', label: 'Community / parent feedback noted', policyRef: 'PEF-GEN-02' },
  ],
};

export function createVisitChecklist(visitType: VisitType): VisitChecklistItem[] {
  return VISIT_CHECKLIST_TEMPLATES[visitType].map((tpl) => ({
    id: tpl.id,
    label: tpl.label,
    policyRef: tpl.policyRef,
    status: 'Compliant',
    remarks: '',
  }));
}

export function createDefaultInfrastructure(dateStr = ''): SchoolInfrastructure {
  return {
    buildingOwnership: 'Rented',
    buildingCondition: 'Good',
    totalClassrooms: 6,
    functionalClassrooms: 6,
    dangerousClassrooms: 0,
    boundaryWallStatus: 'Complete',
    boundaryWallHeightFt: 7,
    mainGateFunctional: true,
    drinkingWaterSource: 'Electric Cooler',
    waterFiltration: true,
    drinkingWaterFunctional: true,
    totalToilets: 3,
    functionalToilets: 3,
    girlsToilets: 2,
    boysToilets: 1,
    handwashingStation: true,
    electricity: true,
    solarOrBackup: false,
    fansCount: 12,
    lightsCount: 14,
    studentDesks: 90,
    teacherChairs: 10,
    whiteboards: 6,
    scienceLab: false,
    computerLab: false,
    library: true,
    playground: true,
    disabilityRamp: false,
    firstAidKit: true,
    fireExtinguisher: false,
    internetAvailable: true,
    cctvAvailable: false,
    pefBoardDisplayed: true,
    qatResultDisplayed: true,
    cleanlinessStatus: 'Good',
    remarks: '',
    lastUpdatedAt: dateStr || new Date().toISOString().slice(0, 10),
  };
}

export function computeInfrastructureScore(inf: SchoolInfrastructure): number {
  let points = 0;
  let total = 0;
  const check = (cond: boolean, weight = 1) => {
    total += weight;
    if (cond) points += weight;
  };
  check(inf.buildingCondition === 'Good' || inf.buildingCondition === 'Fair', 2);
  check(inf.dangerousClassrooms === 0, 2);
  check(inf.boundaryWallStatus === 'Complete', 2);
  check(inf.mainGateFunctional, 1);
  check(inf.drinkingWaterFunctional && inf.drinkingWaterSource !== 'None', 2);
  check(inf.functionalToilets >= 2 && inf.functionalToilets === inf.totalToilets, 2);
  check(inf.handwashingStation, 1);
  check(inf.electricity, 1);
  check(inf.fansCount >= Math.max(1, inf.functionalClassrooms), 1);
  check(inf.studentDesks > 0, 1);
  check(inf.pefBoardDisplayed, 1);
  check(inf.firstAidKit, 1);
  check(inf.cleanlinessStatus !== 'Poor', 1);
  return total === 0 ? 0 : Math.round((points / total) * 100);
}

export function formatCnic(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}
