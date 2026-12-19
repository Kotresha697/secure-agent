export interface Student {
  student_id: string
  name: string
  grade: number
  coach_id: string
  status: string
}

export interface StudentListData {
  students: Student[]
}

export interface Milestone {
  milestone_id: string
  title: string
  status: string
  due_date: string
}

export interface Goal {
  goal_id: string
  title: string
  milestones: Milestone[]
}

export interface Roadmap {
  student_id: string
  updated_at: string
  goals: Goal[]
}

export interface Session {
  session_id: string
  student_id: string
  type: string
  mentor_name: string
  start: string
  duration_min: number
  status: string
  summary: string | null
}

export interface SessionListData {
  sessions: Session[]
}

export interface ProgressEntry {
  log_id: string
  student_id: string
  date: string
  text: string
}

export interface ProgressData {
  entries: ProgressEntry[]
}

export interface FaqEntry {
  faq_id: string
  question: string
  answer: string
  updated_at: string
}

export interface FaqData {
  results: FaqEntry[]
}
