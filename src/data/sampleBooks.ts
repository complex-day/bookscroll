import { buildBookCards } from '../engine/chunker';
import type { Book, ParsedChapter, ScrollCard } from '../types';

export interface SampleBookMeta {
  id: string;
  title: string;
  author: string;
  tagline: string;
  chapters: ParsedChapter[];
}

export const SAMPLE_BOOKS: SampleBookMeta[] = [
  {
    id: 'sample-meditations',
    title: 'Meditations (Selections)',
    author: 'Marcus Aurelius',
    tagline: 'Stoic notes on clarity, patience, and self-command',
    chapters: [
      {
        title: 'Title Page',
        paragraphs: [
          'Meditations by Marcus Aurelius Antoninus. Translated by George Long (Public Domain Edition).',
        ],
      },
      {
        title: 'Introduction',
        paragraphs: [
          'Written as private notes to himself while on military campaigns, Meditations was never meant for publication. It remains one of the clearest guides to keeping calm under pressure.',
        ],
      },
      {
        title: 'Book II — Morning Resolve',
        paragraphs: [
          'Begin the morning by saying to thyself, I shall meet with the busybody, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil.',
          'I cannot be injured by any of them, for no one can fix on me what is ugly, nor can I be angry with my kinsman, nor hate him. We are made for cooperation, like feet, like hands, like eyelids, like the rows of the upper and lower teeth.',
          'Do every act of thy life as though it were the very last act of thy life, since it is laid down by nature that thou shouldst have a limit of time.',
        ],
      },
      {
        title: 'Book IV — The Inner Citadel',
        paragraphs: [
          'Men seek retreats for themselves, houses in the country, sea-shores, and mountains. But this is altogether a mark of the most common sort of men, for it is in thy power whenever thou shalt choose to retire into thyself.',
          'Nowhere either with more quiet or more freedom from trouble does a man retire than into his own soul, particularly when he has within him such thoughts that by looking into them he is immediately in perfect tranquility.',
          'The universe is transformation: our life is what our thoughts make it.',
        ],
      },
      {
        title: 'Book VI — Focus on the Work',
        paragraphs: [
          'The best way of avenging thyself is not to become like the wrongdoer.',
          'If a thing is difficult for thee to accomplish, do not suppose it impossible for man: but if anything is possible for man and conformable to his nature, think that this can be attained by thyself too.',
        ],
      },
    ],
  },
  {
    id: 'sample-art-of-war',
    title: 'The Art of War (Selections)',
    author: 'Sun Tzu',
    tagline: 'Timeless strategy on preparation, timing, and leverage',
    chapters: [
      {
        title: 'Preface',
        paragraphs: [
          'Translated by Lionel Giles (1910, Public Domain). A concise manual of strategy built on winning through preparation rather than brute force.',
        ],
      },
      {
        title: 'Chapter 1: Laying Plans',
        paragraphs: [
          'The art of war is of vital importance to the State. It is a matter of life and death, a road either to safety or to ruin. Hence it is a subject of inquiry which can on no account be neglected.',
          'All warfare is based on deception. Hence, when we are able to attack, we must seem unable; when using our forces, we must appear inactive; when we are near, we must make the enemy believe we are far away.',
          'The general who wins a battle makes many calculations in his temple ere the battle is fought. The general who loses a battle makes but few calculations beforehand.',
        ],
      },
      {
        title: 'Chapter 3: Attack by Stratagem',
        paragraphs: [
          'In the practical art of war, the best thing of all is to take the enemy’s country whole and intact; to shatter and destroy it is not so good.',
          'Hence to fight and conquer in all your battles is not supreme excellence; supreme excellence consists in breaking the enemy’s resistance without fighting.',
          'If you know the enemy and know yourself, you need not fear the result of a hundred battles. If you know yourself but not the enemy, for every victory gained you will also suffer a defeat.',
        ],
      },
      {
        title: 'Chapter 6: Weak Points and Strong',
        paragraphs: [
          'Whoever is first in the field and awaits the coming of the enemy will be fresh for the fight; whoever is second in the field and has to hasten to battle will arrive exhausted.',
          'Let your plans be dark and impenetrable as night, and when you move, fall like a thunderbolt.',
        ],
      },
    ],
  },
  {
    id: 'sample-as-a-man-thinketh',
    title: 'As a Man Thinketh (Selections)',
    author: 'James Allen',
    tagline: 'Short reflections on how attention shapes character',
    chapters: [
      {
        title: 'Foreword',
        paragraphs: [
          'First published in 1903 (Public Domain), this pocket essay was written as a quiet companion rather than a long treatise—meant to be read in brief pauses.',
        ],
      },
      {
        title: 'Chapter 1: Thought and Character',
        paragraphs: [
          'Mind is the Master-power that moulds and makes, and Man is Mind, and evermore he takes the tool of Thought, and, shaping what he wills, brings forth a thousand joys, a thousand ills.',
          'As a plant cannot exist without its seed, so every act of a man springs from the hidden seeds of thought, and could not have appeared without them.',
          'A man is literally what he thinks, his character being the complete sum of all his thoughts.',
        ],
      },
      {
        title: 'Chapter 2: Effect of Thought on Circumstances',
        paragraphs: [
          'A man’s mind may be likened to a garden, which may be intelligently cultivated or allowed to run wild; but whether cultivated or neglected, it must, and will, bring forth.',
          'Circumstance does not make the man; it reveals him to himself.',
          'Men are anxious to improve their circumstances, but are unwilling to improve themselves; they therefore remain bound.',
        ],
      },
      {
        title: 'Chapter 7: Serenity',
        paragraphs: [
          'Calmness of mind is one of the beautiful jewels of wisdom. It is the result of long and patient effort in self-control.',
          'The strong, calm man is always loved and revered. He is like a shade-giving tree in a thirsty land, or a sheltering rock in a storm.',
        ],
      },
    ],
  },
];

export function buildSampleBook(sampleId: string): { book: Book; cards: ScrollCard[] } | null {
  const sample = SAMPLE_BOOKS.find((s) => s.id === sampleId);
  if (!sample) return null;

  const now = Date.now();
  const cards = buildBookCards(sample.id, sample.chapters, {
    reflectionInterval: 6,
  });

  const book: Book = {
    id: sample.id,
    title: sample.title,
    author: sample.author,
    sourceType: 'demo',
    totalCards: cards.length,
    currentCardIndex: 0,
    createdAt: now,
    lastReadAt: now,
  };

  return { book, cards };
}
