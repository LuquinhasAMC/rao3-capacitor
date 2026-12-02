import type { ChapterContent } from '../types/chapter';
import type { Work, WorkChapterEntry, WorkDetail, WorkRating, WorkSymbols } from '../types/work';

/**
 * Obras locais de demonstração. Elas não existem no AO3 e só aparecem quando
 * a busca é exatamente o código abaixo — nunca em buscas normais, ranking ou
 * cache remoto. Todo o conteúdo é genérico e em inglês.
 */
export const TEST_WORKS_CODE = '!<test-works>!';

type TestChapter = { title: string; paragraphs: string[]; /** HTML cru (formatação rica) no lugar de `paragraphs`. */ html?: string[] };

type TestWorkFixture = {
  id: string;
  title: string;
  author: string;
  summary: string;
  fandom: string;
  rating: WorkRating;
  ratingLabel: string;
  ratingClass?: string;
  warnings: string[];
  warningClass?: string;
  categories: string[];
  categoryClass?: string;
  complete: boolean;
  totalChapters: number;
  relationships: string[];
  characters: string[];
  freeforms: string[];
  publishedAt: string;
  updatedAt: string;
  kudos: number;
  hits: number;
  bookmarks: number;
  comments: number;
  chapters: TestChapter[];
};

const paragraph = (text: string): string => `<p>${text}</p>`;

const FIXTURES: TestWorkFixture[] = [
  {
    id: 'tw-lantern',
    title: 'The Lantern at the Edge of Winter',
    author: 'Mira Vale',
    summary:
      'A snowstorm, a stubborn lantern, and two neighbors who finally talk. A quiet story about finding warmth in the smallest places.',
    fandom: 'Original Work',
    rating: 'General',
    ratingLabel: 'General Audiences',
    ratingClass: 'rating-general-audience',
    warnings: ['No Archive Warnings Apply'],
    warningClass: 'warning-no',
    categories: ['Gen'],
    categoryClass: 'category-gen',
    complete: true,
    totalChapters: 1,
    relationships: [],
    characters: ['Mira', 'Tomas'],
    freeforms: ['Fluff', 'Winter', 'Found Family', 'Cozy', 'Snowed In'],
    publishedAt: '02 Dec 2025',
    updatedAt: '02 Dec 2025',
    kudos: 1840,
    hits: 15320,
    bookmarks: 214,
    comments: 96,
    chapters: [
      {
        title: 'The Lantern at the Edge of Winter',
        paragraphs: [
          'The snow began before noon and did not stop. By evening the street had disappeared under a soft white blanket, and the only light came from the old lantern on Mira\'s porch.',
          'She had meant to fix the loose shutter hours ago. Instead she stood at the window with a cup of tea going cold in her hands, watching the lantern sway in the wind.',
          'Across the road, a light flickered on. Tomas waved from his kitchen, then pointed at the lantern and made a questioning gesture. Mira shrugged. The lantern had survived worse winters than this one.',
          'Ten minutes later there was a knock at her door. Tomas stood on the step with a toolbox in one hand and two fresh cups of tea balanced in the other. "You looked like you could use company," he said.',
          'They spent the evening tightening screws and telling stories that neither of them had thought about in years. The storm went on outside, patient and loud, but the little house at the edge of winter felt warm enough.',
        ],
      },
    ],
  },
  {
    id: 'tw-salt',
    title: 'Salt and Starlight',
    author: 'Jonah Reed',
    summary:
      'A map with no destination, a ship with a broken compass, and a captain who refuses to admit she is lost. The sea has other plans.',
    fandom: 'Original Work',
    rating: 'Teen',
    ratingLabel: 'Teen And Up Audiences',
    ratingClass: 'rating-teen',
    warnings: ['No Archive Warnings Apply'],
    warningClass: 'warning-no',
    categories: ['F/M'],
    categoryClass: 'category-het',
    complete: false,
    totalChapters: 8,
    relationships: ['Elara Voss/Jonah Reed'],
    characters: ['Captain Elara Voss', 'Jonah Reed'],
    freeforms: ['Adventure', 'Pirates', 'Slow Burn', 'Magic', 'Quest'],
    publishedAt: '14 Sep 2025',
    updatedAt: '21 Jan 2026',
    kudos: 932,
    hits: 8740,
    bookmarks: 188,
    comments: 74,
    chapters: [
      {
        title: 'The Tide Remembers',
        paragraphs: [
          'The compass had been spinning for three days. Elara kept it on the chart table anyway, as if stubbornness might convince it to point north.',
          'Jonah found her there before dawn, surrounded by maps and cold coffee. "We could ask someone for directions," he offered.',
          'The look she gave him could have curdled milk. Outside, the sea slapped against the hull and the first gray light of morning crept across the deck.',
          'Neither of them noticed the small green spark that rose from the compass needle and drifted toward the open window.',
        ],
      },
      {
        title: 'A Map of Small Things',
        paragraphs: [
          'The island was not on any chart. It appeared at noon, gray and green and impossibly quiet, with a harbor just deep enough for a ship that had no business being there.',
          'Elara walked the beach with her boots in her hand. Jonah followed a few steps behind, collecting shells and pretending not to watch her.',
          '"You feel it too," he said finally. It was not a question.',
          'She stopped at the waterline. Somewhere beyond the trees, something was humming a song she almost remembered.',
        ],
      },
      {
        title: 'What the Storm Took',
        paragraphs: [
          'The storm arrived without warning, as storms at sea tend to do. One moment the sky was clear; the next, the horizon had folded into a wall of black.',
          'Elara shouted orders until her voice went raw. Jonah tied down the last of the crates and felt the deck tilt beneath him like a living thing.',
          'When the wind finally eased, they were still afloat. The compass was not. It lay in pieces on the chart table, its needle pointing straight down.',
          'Elara picked up the largest piece and turned it over in her palm. "Well," she said. "I suppose we navigate by starlight now."',
        ],
      },
      {
        title: 'The Green Spark',
        paragraphs: [
          'That night the green spark returned. It circled the mast twice, then drifted west, slow enough to follow.',
          'Jonah watched Elara watch it. She did not order them to change course. She did not say anything at all.',
          'But in the morning, the ship was already pointing west, and the crew had stopped asking questions.',
        ],
      },
    ],
  },
  {
    id: 'tw-orbit',
    title: 'A Quiet Kind of Orbit',
    author: 'Rook Almeida',
    summary:
      'Two scientists, one failing station, and a decade of conversations they never quite finished. Some orbits take a long time to close.',
    fandom: 'Original Work',
    rating: 'Mature',
    ratingLabel: 'Mature',
    ratingClass: 'rating-mature',
    warnings: ['Creator Chose Not To Use Archive Warnings'],
    warningClass: 'warning-choosenotto',
    categories: ['M/M'],
    categoryClass: 'category-slash',
    complete: true,
    totalChapters: 3,
    relationships: ['Ilan/Rook'],
    characters: ['Ilan', 'Rook'],
    freeforms: ['Sci-Fi', 'Angst', 'Happy Ending', 'Space Station', 'Pining'],
    publishedAt: '07 Jun 2025',
    updatedAt: '19 Aug 2025',
    kudos: 2410,
    hits: 21890,
    bookmarks: 336,
    comments: 154,
    chapters: [
      {
        title: 'Signal Drift',
        paragraphs: [
          'The station had been dying for eleven years. Ilan had stopped counting the warnings, the flickering lights, the doors that opened a half second too late.',
          'Rook still counted everything. It was one of the things Ilan loved about him, though he had never found a way to say so.',
          'They met in the observation deck at the end of every shift, two cups of synthetic coffee between them, and watched the planet turn below.',
          '"We should talk about the evacuation order," Rook said.',
          '"We should," Ilan agreed. Neither of them moved.',
        ],
      },
      {
        title: 'The Long Way Around',
        paragraphs: [
          'The evacuation was scheduled for the morning. Ilan packed his notes, then unpacked them, then packed them again.',
          'Rook appeared in the doorway with a bottle of something that was definitely not regulation. "I thought we could skip the part where we pretend this is fine."',
          'They sat on the floor of the lab and drank and did not talk about the station, or the order, or the fact that they had been circling each other for years.',
          '"I don\'t want to leave," Ilan said at last. It was not about the station.',
          'Rook set down his glass. "Then don\'t."',
        ],
      },
      {
        title: 'A Quiet Kind of Orbit',
        paragraphs: [
          'The station was still dying when they came back. It would always be dying. But the lights held, and the doors opened on time, and the observation deck still had the best view in the system.',
          'Ilan found Rook there at the end of his shift, two cups of synthetic coffee in his hands.',
          '"You stayed," Ilan said.',
          '"So did you."',
          'Below them, the planet turned. Above them, the stars went on doing what stars do. Neither of them said anything for a long time, and for once, that was enough.',
        ],
      },
    ],
  },
  {
    id: 'tw-small-hours',
    title: 'Small Hours',
    author: 'Bea Noronha',
    summary:
      'Nadia cannot sleep. Bea keeps the kitchen light on. Between midnight and morning, they figure out what they have been trying to say.',
    fandom: 'Original Work',
    rating: 'Explicit',
    ratingLabel: 'Explicit',
    ratingClass: 'rating-explicit',
    warnings: ['Creator Chose Not To Use Archive Warnings'],
    warningClass: 'warning-choosenotto',
    categories: ['F/F'],
    categoryClass: 'category-femslash',
    complete: false,
    totalChapters: 5,
    relationships: ['Nadia/Bea'],
    characters: ['Nadia', 'Bea'],
    freeforms: ['Romance', 'Domestic', 'Hurt/Comfort', 'Insomnia', 'Confessions'],
    publishedAt: '11 Nov 2025',
    updatedAt: '03 Feb 2026',
    kudos: 668,
    hits: 7120,
    bookmarks: 121,
    comments: 63,
    chapters: [
      {
        title: '2:13 A.M.',
        paragraphs: [
          'The apartment was never fully dark. Bea left the kitchen light on when she worked late, and Nadia had stopped pretending it bothered her.',
          'At 2:13 she gave up on sleep and padded into the kitchen. Bea looked up from her laptop, unsurprised.',
          '"Tea?" Bea asked.',
          '"Please."',
          'They sat across from each other while the kettle heated, and the silence was careful in the way that silence gets when there is too much to say.',
        ],
      },
      {
        title: 'The Space Between',
        paragraphs: [
          'Nadia wrapped both hands around her mug. "You don\'t have to stay up for me."',
          '"I know." Bea closed the laptop. "I wanted to."',
          'The refrigerator hummed. Somewhere down the hall, a neighbor\'s dog barked once and went quiet.',
          'Nadia looked at Bea and felt the familiar ache of wanting to be brave. "I\'m not very good at this part," she said.',
          'Bea reached across the table and covered Nadia\'s hand with her own. "Neither am I. We can be bad at it together."',
        ],
      },
    ],
  },
  {
    id: 'tw-cartographer',
    title: "The Cartographer's Apprentice",
    author: 'Samir Hale',
    summary:
      'Ivo has drawn every road in the kingdom except the one that leads away from home. When Master Wren asks for an apprentice, the map finally has somewhere to go.',
    fandom: 'Original Work',
    rating: 'Not Rated',
    ratingLabel: 'Not Rated',
    warnings: ['No Archive Warnings Apply'],
    warningClass: 'warning-no',
    categories: ['Gen', 'M/M'],
    categoryClass: 'category-multi',
    complete: true,
    totalChapters: 6,
    relationships: ['Ivo & Master Wren'],
    characters: ['Ivo', 'Master Wren'],
    freeforms: ['Fantasy', 'Maps', 'Mentorship', 'Adventure', 'Found Family'],
    publishedAt: '23 Mar 2025',
    updatedAt: '30 Jul 2025',
    kudos: 3102,
    hits: 28640,
    bookmarks: 448,
    comments: 201,
    chapters: [
      {
        title: 'The Edge of the Map',
        paragraphs: [
          'Ivo had drawn the kingdom a hundred times. Every river, every road, every stubborn hill that refused to fit on a single sheet of paper.',
          'What he had never drawn was the land beyond the eastern mountains. The maps simply stopped there, as if the world had agreed to end politely at the border.',
          'When Master Wren came to the shop, she carried a blank scroll and a question. "Can you draw what you cannot see?"',
          'Ivo looked at the empty paper for a long time. Then he picked up his pen.',
        ],
      },
      {
        title: 'Ink and Distance',
        paragraphs: [
          'The first week was nothing but walking. Master Wren did not talk much, and Ivo did not ask where they were going.',
          'At night she spread the scroll across her knees and marked the places they had been. Ivo watched her hands, steady and sure, and understood that a map was not a picture of a place. It was a record of paying attention.',
          'On the eighth day, they reached a valley that was not on any map Ivo had ever seen.',
        ],
      },
      {
        title: 'The Kindness of Strangers',
        paragraphs: [
          'The village in the valley had no name, or none that anyone would share. They fed Ivo and Master Wren without being asked and gave them a room with a window that faced the sunrise.',
          'Ivo asked why they were being so kind. The innkeeper shrugged. "Travelers are rare. We like to make them stay a little longer."',
          'Master Wren laughed, and Ivo realized he had never heard her do that before.',
        ],
      },
      {
        title: 'A Road That Was Not There',
        paragraphs: [
          'They found the road on the far side of the valley. It was old and half overgrown, and it led into the mountains without any pretense of going anywhere else.',
          'Master Wren stopped at the first switchback. "This is where the map ends," she said.',
          '"Then we draw a new one."',
          'She looked at him for a long moment. Then she handed him the pen.',
        ],
      },
      {
        title: 'What the Mountains Keep',
        paragraphs: [
          'The pass was colder than Ivo had expected. They walked single file, wrapped in every layer they owned, and the wind did its best to erase their footprints.',
          'At the summit, the world opened. There were plains beyond the mountains, and rivers, and a sky so wide it made Ivo feel like a punctuation mark at the end of a very long sentence.',
          'Master Wren stood beside him and said nothing. There was nothing to say. He unrolled the scroll and began to draw.',
        ],
      },
      {
        title: 'The Map Goes On',
        paragraphs: [
          'They returned in the spring with a scroll that took three tables to unroll. The shop filled with people who wanted to see the edge of the world.',
          'Ivo answered their questions and pretended not to notice Master Wren watching him from the door.',
          'That night she set a new blank scroll on his desk. "For the next one," she said.',
          'He did not ask where it would lead. He already knew the answer: somewhere off the edge of the map.',
        ],
      },
    ],
  },
  {
    id: 'tw-formatting',
    title: 'Marks on the Page',
    author: 'Ada Quint',
    summary:
      'A short demonstration chapter: italics, bold, nested marks, links, lists and quotes inside the reader. Written to check that formatting never swallows the spaces between words.',
    fandom: 'Original Work',
    rating: 'General',
    ratingLabel: 'General Audiences',
    ratingClass: 'rating-general-audience',
    warnings: ['No Archive Warnings Apply'],
    warningClass: 'warning-no',
    categories: ['Gen'],
    categoryClass: 'category-gen',
    complete: true,
    totalChapters: 2,
    relationships: [],
    characters: ['Narrator'],
    freeforms: ['Meta', 'Formatting', 'Reference'],
    publishedAt: '12 Mar 2026',
    updatedAt: '12 Mar 2026',
    kudos: 42,
    hits: 610,
    bookmarks: 7,
    comments: 3,
    chapters: [
      {
        title: 'Every Mark Has Its Place',
        paragraphs: [],
        html: [
          '<p>Plain text opens the page, and then <em>a slanted word</em> leans into the line. Right after it, <strong>a heavier phrase</strong> lands, followed by <em><strong>both marks at once</strong></em> and a <span>span that changes nothing</span> in the middle of the sentence.</p>',
          '<p>Nested marks keep their spaces too: <em>she said <strong>very quietly</strong> that it was fine</em>, and then the room went still. An <i>older italic</i> sits next to a <b>bold neighbour</b> without gluing anything together.</p>',
          '<p>A <a href="https://archiveofourown.org">link to the Archive</a> interrupts the sentence, and the <em>words after it</em> still breathe. Punctuation between marks stays put: commas, semicolons; dashes — and dots.</p>',
          '<blockquote><p>Quoted lines are indented and kept apart, <em>still with spaces</em> between every word they carry.</p></blockquote>',
          '<h2>A heading with marks</h2>',
          '<p>Lists below check the same spacing rule inside each item.</p>',
          '<ul><li>First bullet with <strong>emphasis</strong> inside it.</li><li>Second bullet, <em>no</em> glued words.</li><li>Third bullet with <a href="https://archiveofourown.org">an inline link</a> in the middle.</li></ul>',
          '<p>Line one of a pair.<br />Line two after a break, <em>still readable</em>.</p>',
          '<pre><code>const map = draw(\'edge\');</code></pre>',
          '<hr />',
          '<p>Closing plain paragraph, so the chapter ends the way it began: one word after another, with every space in place.</p>',
        ],
      },
      {
        title: 'A Second Chapter',
        paragraphs: [
          'Two chapters exist here so the reader shows the chapter controls, including the drag mode on the chapter number.',
          'Nothing else is needed: this page exists to be a destination and an origin for the swap.',
        ],
      },
    ],
  },
];

const FIXTURE_BY_ID = new Map(FIXTURES.map((f) => [f.id, f]));

const stripTags = (s: string): string => s.replace(/<[^>]+>/g, ' ');

const wordCount = (chapter: TestChapter): number =>
  (chapter.html ? chapter.html.map(stripTags).join(' ') : chapter.paragraphs.join(' '))
    .split(/\s+/)
    .filter(Boolean).length;

function symbolsFor(f: TestWorkFixture): WorkSymbols {
  return {
    rating: f.ratingLabel,
    ratingClass: f.ratingClass,
    warnings: f.warnings,
    warningClass: f.warningClass,
    categories: f.categories,
    categoryClass: f.categoryClass,
    complete: f.complete ? 'Complete Work' : 'Work in Progress',
    completeClass: f.complete ? 'complete-yes' : 'complete-no',
  };
}

function chapterEntries(f: TestWorkFixture): WorkChapterEntry[] {
  return f.chapters.map((c, i) => ({
    index: i + 1,
    id: `${f.id}-c${i + 1}`,
    title: c.title,
    publishedAt: f.publishedAt,
  }));
}

function toWork(f: TestWorkFixture): Work {
  const posted = f.chapters.length;
  return {
    id: f.id,
    title: f.title,
    author: f.author,
    fandoms: [f.fandom],
    rating: f.rating,
    ratingClass: f.ratingClass,
    warnings: f.warnings,
    relationships: f.relationships,
    characters: f.characters,
    freeforms: f.freeforms,
    summary: f.summary,
    symbols: symbolsFor(f),
    language: 'English',
    updatedAt: f.updatedAt,
    publishedAt: f.publishedAt,
    stats: {
      words: f.chapters.reduce((sum, c) => sum + wordCount(c), 0),
      chapters: `${posted}/${f.totalChapters}`,
      chaptersPosted: posted,
      chaptersTotal: f.totalChapters,
      kudos: f.kudos,
      hits: f.hits,
      bookmarks: f.bookmarks,
      comments: f.comments,
    },
  };
}

function toDetail(f: TestWorkFixture): WorkDetail {
  const chapters = chapterEntries(f);
  return {
    ...toWork(f),
    prefaceHtml: '',
    associations: [],
    chapters,
    nChapters: chapters.length,
    chaptersUnknown: false,
  };
}

export function isTestWorksCode(query: string): boolean {
  return query.trim() === TEST_WORKS_CODE;
}

export function isTestWorkId(id: string): boolean {
  return FIXTURE_BY_ID.has(id);
}

/** Resultados do código secreto: só a primeira página, independente de filtros. */
export function searchTestWorks(page: number): Work[] {
  if (page !== 1) return [];
  return FIXTURES.map(toWork);
}

export function getTestWorkDetail(id: string): WorkDetail | null {
  const fixture = FIXTURE_BY_ID.get(id);
  return fixture ? toDetail(fixture) : null;
}

export function getTestChapter(workId: string, chapterId: string): ChapterContent | null {
  const fixture = FIXTURE_BY_ID.get(workId);
  if (!fixture) return null;
  const index = fixture.chapters.findIndex((_, i) => `${fixture.id}-c${i + 1}` === chapterId);
  const chapter = fixture.chapters[index];
  if (!chapter) return null;
  const html = chapter.html ? chapter.html.join('') : chapter.paragraphs.map(paragraph).join('');
  return {
    id: chapterId,
    workId,
    number: index + 1,
    title: chapter.title,
    html,
    prevChapterId: index > 0 ? `${fixture.id}-c${index}` : null,
    nextChapterId: index < fixture.chapters.length - 1 ? `${fixture.id}-c${index + 2}` : null,
    wordCount: wordCount(chapter),
  };
}
