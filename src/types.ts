export type RelationType = 'prerequisite' | 'derives_from' | 'applies_to' | 'contrasts_with' | 'related_to';
export type NoteType = 'concept' | 'definition' | 'theorem' | 'formula' | 'method' | 'example' | 'exercise' | 'vocabulary' | 'paper' | 'experiment' | 'dataset';

export interface QuizItem {
  prompt: string;
  choices: string[];
  answer: number;
  explanation: string;
}

export interface Note {
  id: string;
  title: string;
  course: string;
  chapter: string;
  section?: string;
  order?: number;
  type: NoteType;
  status: 'draft' | 'review' | 'verified';
  visibility: 'public' | 'local';
  updated_at: string;
  source: {
    id: string;
    title: string;
    locator: string;
    kind: 'material' | 'original';
    format?: 'pdf' | 'pptx' | 'docx' | 'md' | 'txt';
    units?: number[];
  };
  prerequisites: string[];
  related: { id: string; type: Exclude<RelationType, 'prerequisite'> }[];
  tags: string[];
  summary?: string;
  body: string;
  details?: Record<string, string>;
  recall?: { prompt: string; answer: string };
  quiz?: QuizItem[];
}

export interface Course {
  id: string;
  title: string;
  en: string;
  icon: string;
  color: string;
  description: string;
  fields: Partial<Record<string, string>>;
}

export interface Edge {
  source: string;
  target: string;
  type: RelationType;
}
