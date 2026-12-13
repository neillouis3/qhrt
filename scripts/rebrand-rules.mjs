/**
 * Rewrites the old program name in participant-facing text.
 * The program is Living with Deliberate Intention and the word QHRT must not appear in it.
 *
 * `brand` mode spells out the program name. `content` mode reads like lesson prose:
 * "the program", or "The program" at the start of a sentence.
 */
export const PROGRAM_NAME = 'Living with Deliberate Intention';

// Order matters: specific phrases first, the generic name last.
const SHARED = [
  [/QHRT-receipt-/g, 'receipt-'],
  [/`QHRT-\$\{/g, '`LDI-${'],
  [/QHRT home/g, 'Home'],
  [/Guided QHRT Reflection/g, 'Guided Reflection'],
  [/GUIDED QHRT REFLECTION/g, 'GUIDED REFLECTION'],
  [/Choose a QHRT Reflection Theme/g, 'Choose a Reflection Theme'],
  [/Edit QHRT reflection/g, 'Edit reflection'],
  [/'QHRT reflection'/g, "'Reflection'"],
  [/(this|a) QHRT Reflection/g, '$1 reflection'],
  [/(This|A|your|Your) QHRT Reflection/g, '$1 Reflection'],
  [/QHRT Reflection/g, 'Reflection'],
  [/QHRT breathing sequence/g, 'breathing sequence'],
  [/([Tt]he) QHRT team/g, '$1 team'],
  [/'QHRT team: '/g, "'Team: '"],
  [/'QHRT team'/g, "'Team'"],
  [/équipe QHRT/g, 'équipe'],
  [/From QHRT ·/g, 'From the team ·'],
  [/No updates from QHRT yet\./g, 'No updates yet.'],
  [/QHRT Foundation/g, 'Foundation'],
  [/Bundle of QHRT modules/g, 'Bundle of modules'],
  [/'QHRT module'/g, "'Module'"],
  [/Every QHRT module/g, 'Every module'],
  [/every other module on QHRT/g, 'every other module in the program'],
  [/Days with QHRT/g, 'Days in the program'],
  [/Open more of QHRT/g, 'Open more of the program'],
  [/Through QHRT/g, 'Through this program'],
  [/Ready to Explore QHRT\?/g, 'Ready to Explore the Program?'],
  [/Is Self-Directed QHRT Right for Me\?/g, 'Is This Self-Directed Program Right for Me?'],
  [/Are You Ready for Self-Directed QHRT\?/g, 'Are You Ready for This Self-Directed Program?'],
  [/Self-Directed QHRT May Be Suitable for You/g, 'This Self-Directed Program May Be Suitable for You'],
  [/(?:the )?self-directed QHRT Wellness Program/g, 'the self-directed program'],
  [/(?:the )?QHRT Wellness Program/g, 'the program'],
  [/main self-directed QHRT program/g, 'main self-directed program'],
  [/self-directed QHRT/g, 'the self-directed program'],
  [/Self-Directed QHRT/g, 'Self-Directed Program'],
  [/A QHRT Self-Directed Learning Experience/g, 'A Self-Directed Learning Experience'],
  [/QHRT learning sequence/g, 'learning sequence'],
  [/QHRT Sleep Exploration Map/g, 'Sleep Exploration Map'],
  [/QHRT check-in/g, 'Check-in'],
  [/QHRT lesson/g, 'Lesson'],
  [/QHRT member/g, 'Member'],
  [/QHRT program/g, 'program'],
  [/QHRT original/g, 'original'],
  [/QHRT Assessment Engine/g, 'Assessment Engine'],
  [/QHRT learning modules/g, 'Learning modules'],
  // Coaching language does not belong to an exclusively educational program.
  [/is self-paced wellness coaching/g, 'is a self-paced educational program'],
  [/is a free, self-paced wellness and coaching platform/g, 'is a free, self-paced educational program'],
  [/is a self-paced wellness and coaching platform/g, 'is a self-paced educational program'],
  [/is educational coaching, not/g, 'is an educational program, not'],
  [/is coaching and education only/g, 'is an educational program only'],
  [/is coaching and education, not/g, 'is an educational program, not'],
  [/is education and coaching, not/g, 'is education, not'],
  [/est du coaching éducatif/g, 'est un programme éducatif'],
  [/est du coaching bien-être autoguidé/g, 'est un programme éducatif autoguidé'],
  [/ay coaching at edukasyon/g, 'ay isang programang pang-edukasyon'],
  [/ay self-paced na wellness coaching/g, 'ay isang self-paced na programang pang-edukasyon'],
  [/coaching और शिक्षा है/g, 'एक शैक्षिक कार्यक्रम है'],
  [/self-paced wellness coaching है/g, 'एक self-paced शैक्षिक कार्यक्रम है'],
];

const ESC = '(?<![A-Za-z0-9_])QHRT(?![A-Za-z0-9_])';
const START = new RegExp(`((?:^|[.!?]\\s+|["'“(]|\\n\\s*))${ESC}`, 'g');
const ANY = new RegExp(ESC, 'g');

export function rebrand(text, mode = 'content') {
  if (typeof text !== 'string' || !text.includes('QHRT')) return text;
  let out = text;
  for (const [pattern, replacement] of SHARED) out = out.replace(pattern, replacement);
  if (mode === 'brand') return out.replace(ANY, PROGRAM_NAME);
  return out.replace(START, '$1The program').replace(ANY, 'the program');
}
