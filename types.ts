
export enum Stroke {
  Free = 'Livre',
  Back = 'Costas',
  Breast = 'Peito',
  Fly = 'Borboleta',
  IM = 'Medley'
}

export enum Course {
  SCM = '25m',
  LCM = '50m'
}

export type UserRole = 'Athlete' | 'Coach';

// --- Management Types ---
export interface Group {
  id: string;
  name: string;
}

export interface AthleteProfile {
  id: string;
  name: string;
  email?: string;
  groupId: string;
  birthDate: string;
  gender: 'M' | 'F';
  photoUrl?: string;
  active: boolean;
}

// --- Biomechanics ---
export interface TrackingPoint {
  time: number;
  x: number;
  y: number;
  type: 'head' | 'hip' | 'ankle';
}

export interface StrokeEvent {
  time: number;
  id: string;
}

export interface DrawingPoint {
  x: number;
  y: number;
}

export interface DrawingData {
  id: string;
  type: string;
  points: DrawingPoint[];
  color: string;
  timestamp?: number;
  angleValue?: number;
}

export interface BiomechanicsAnalysis {
  id: string;
  athleteId: string;
  date: string;
  title: string;
  videoUrl: string;
  stroke: Stroke;
  coachNotes: string;
  focusPoints: string[];
  trackingData?: TrackingPoint[];
  strokeEvents?: StrokeEvent[];
  drawings?: DrawingData[];
  pushOffTime?: number;
}

// --- Pool Workout Specific Types ---
export type PoolIntensity = 'A0' | 'A1' | 'A2' | 'A3' | 'AN1' | 'AN2' | 'AN3' | 'AA' | 'N/A';

export type PoolEquipment = 
  | 'Sem material' 
  | 'Pé de pato' 
  | 'Snorkel' 
  | 'Palmar P' 
  | 'Palmar M' 
  | 'Palmar G' 
  | 'Flutuador' 
  | 'Prancha' 
  | 'Paraquedas' 
  | 'Elástico';

export interface PoolSet {
  id: string;
  description: string;
  distance: number;
  intensity: PoolIntensity;
  interval: string;
  equipment: PoolEquipment;
  equipment2?: PoolEquipment;
  equipment3?: PoolEquipment;
  equipmentList?: PoolEquipment[]; // todos os materiais da série (sem limite); "equipment" guarda o primeiro
}

export interface PoolWorkoutStructure {
  warmUp: PoolSet[];
  preSet: PoolSet[];
  mainSet: PoolSet[];
  coolDown: PoolSet[];
}

// --- Assessment Types ---
export interface PhysicalAssessment {
  id: string;
  athleteId: string;
  date: string;
  wellsBench: number; 
  shoulderMobilityLeft: number;
  shoulderMobilityRight: number;
  t12Test: number;
  medBallThrow: number;
  height: number;
  weight: number;
  wingspan: number;
  skinfolds: {
    tricepital: number;
    subescapular: number;
    bicepital: number;
    peitoral: number;
    axilar: number;
    suprailiaca: number;
    abdominal: number;
    coxa: number;
    panturrilha: number;
  };
  notes?: string;
}

export interface DailyMetric {
  id?: string;
  athleteId?: string;
  date: string;
  readinessScore?: number; // 0-100
  mood: number;
  stress: number;
  sleepQuality: number;
  sleepHours: number;
  bedtime?: string;
  wakeTime?: string;
  restingHeartRate: number;
  rpe: number; // Piscina
  psr: number; // Piscina
  gymRpe?: number;
  gymPsr?: number;
  sRPE: number;
  urineColor: number;
  fatigue: number;
  soreness: number;
  nutritionQuality?: number;
  supplementsTaken?: boolean;
  intensityZones?: {
    aerobic: number; // metros
    anaerobic: number; // metros
    sprint: number; // metros
  };
  painInfo?: {
    location: string;
    intensity: number;
    notes: string;
  };
  menstrualInfo?: {
    active: boolean;
    startDate?: string;
    endDate?: string;
    disposition: number;
    pain: number;
    flow: 'Leve' | 'Moderado' | 'Intenso' | '';
  };
  notes: string;
  trainingLoad: number;
  poolLoad: number;
  gymLoad: number;
  wellbeingSubmittedAt?: string; // quando o bem-estar do dia foi enviado (vazio = ainda não)
  trainingSubmittedAt?: string;  // quando o treino do dia foi enviado (vazio = ainda não)
}

export interface SwimTime {
  id: string;
  date: string;
  event: string;
  stroke: Stroke;
  distance: number;
  course: Course;
  time: string;
  seconds: number;
  type: 'Treino' | 'Competição' | 'Tiro';
  meetName?: string;
  meetId?: string;
  athleteId?: string;
  rpe?: number;
  psr?: number;
}

export interface Competition {
  id: string;
  name: string;
  date: string;
  endDate: string;
  location: string;
  priority: 'A' | 'B' | 'C';
  groupIds: string[];
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName?: string;
  text: string;
  image?: string;
  timestamp: string;
}

export interface ChatContact {
  id: string;
  name: string;
  role: string;
  avatarColor: string;
  isGroup: boolean;
  online: boolean;
  unread: number;
  members?: string[];
  email?: string;
}

export type ResourceType = 'Book' | 'Movie' | 'Mindfulness';

