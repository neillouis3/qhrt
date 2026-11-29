export type DiaryPromptStep = 'Notice' | 'Explore' | 'Choose' | 'Try';

export interface DiaryPrompt {
  step: DiaryPromptStep;
  text: string;
}

/** Each prompt doubles as an entry title, so keep them under the 80-character title limit. */
export const DIARY_PROMPTS: readonly DiaryPrompt[] = [
  { step: 'Notice', text: 'What stood out to you today, even if it was small?' },
  { step: 'Explore', text: 'Is there another way to look at something that happened today?' },
  { step: 'Choose', text: 'What is one small thing you want to try tomorrow?' },
  { step: 'Try', text: 'What did you try today, and what happened?' },
  { step: 'Notice', text: 'Where did you feel the day in your body?' },
  { step: 'Explore', text: 'What would you tell a friend who had your day?' },
  { step: 'Choose', text: 'What would make tomorrow feel a little lighter?' },
  { step: 'Try', text: 'What helped today, even a little?' },
  { step: 'Notice', text: 'What pattern showed up again today?' },
  { step: 'Explore', text: 'Which thought kept returning, and what was it asking for?' },
  { step: 'Choose', text: 'What do you want to keep doing, and what can you set down?' },
  { step: 'Try', text: 'How did your practice change how you felt afterwards?' },
  { step: 'Notice', text: 'What did you notice just before your mood shifted?' },
  { step: 'Explore', text: 'What felt true today that you did not expect?' },
  { step: 'Try', text: 'What do you want to remember from today?' },
];

const FALLBACK_PROMPT: DiaryPrompt = { step: 'Notice', text: 'What stood out to you today, even if it was small?' };

/** Same prompt for the same day; `offset` steps through the rest when the member asks for another. */
export function promptForDate(dateKey: string, offset = 0): DiaryPrompt {
  let hash = 0;
  for (const char of dateKey) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return DIARY_PROMPTS[(hash + offset) % DIARY_PROMPTS.length] ?? FALLBACK_PROMPT;
}
