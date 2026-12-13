/**
 * The standard program description. Use this wording on the website, in educational
 * presentations, in legal documentation and in marketing materials.
 */
export const PROGRAM_NAME = 'Living with Deliberate Intention';

export const PROGRAM_TITLE = 'Foundations of Mind-Body Wellness';

export const PROGRAM_SUBTITLE = 'A Self-Directed Educational Program';

export const PROGRAM_PARAGRAPHS = [
  'Foundations of Mind-Body Wellness is a comprehensive, self-paced, self-directed educational program designed to expand participants’ understanding of the interconnected nature of everyday habits, personal perspectives, lifestyle choices and overall well-being.',
  'Through structured educational modules, participants explore foundational concepts, engage in personal reflection and consider practical ways to apply their learning to everyday life.',
  'Participants independently select areas of interest, progress at their own pace and determine how they wish to incorporate their learning into their daily lives.',
  'The program is exclusively educational and is not intended to provide medical, psychological, therapeutic or other healthcare services.',
] as const;

/** One-line form for page descriptions and metadata. */
export const PROGRAM_SUMMARY = PROGRAM_PARAGRAPHS[0];

/** The scope statement on its own, for footers, receipts and emails. */
export const PROGRAM_SCOPE = PROGRAM_PARAGRAPHS[3];
