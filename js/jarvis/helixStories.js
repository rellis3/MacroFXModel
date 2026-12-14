// js/jarvis/helixStories.js: THE EXPLAINER STORIES (owner, 2026-12-14: "stories like the kids in the playground with the marbles ... useful examples which explain what is
// happening"). One short, plain-English analogy per kind of release, for readers who are not traders: what the number measures and why a surprise in it moves prices.
// Layer 5 (narrative). Written by hand, checked once, never generated: no model call, no numbers, never which way anything will go. Read by the Letter's release pages
// (helixLetterCore.scenariosBlock) and free for the programmes to use.
//
// Rule for a new story: everyday objects, two to four sentences, it must explain the MECHANISM (why markets care), it must not hint at a direction for this week.

/** [test(family, event, kind), { title, text }]. The first match wins. */
const STORIES = [
  [(f, e, k) => k === 'cb', { title: 'The thermostat',
    text: 'A central bank is the thermostat for the economy. When prices run hot it turns the heating down by raising interest rates, which makes borrowing dearer and cools spending; when things go cold it turns the heat up. Everyone has already guessed where the dial will be set, so prices only jump when the bank turns it further, or less far, than the room expected, or hints at where it goes next.' }],
  [(f, e) => f === 'CPI' || /\bcpi\b|consumer price|inflation/i.test(e), { title: 'Marbles in the playground',
    text: 'Picture a playground where the children trade marbles for sweets. If someone hands out a lot more marbles but the sweet tin stays the same size, each marble gets fewer sweets: that is inflation. The inflation figure tells us how fast the price of sweets is rising, and the central bank, the teacher here, decides whether to take marbles back out of the playground. A higher reading than expected makes that more likely, which is why currencies and bonds move the moment it lands.' }],
  [(f, e) => /\bppi\b|producer price/i.test(e), { title: 'The bakery’s flour bill',
    text: 'Before bread gets dearer in the shop, the baker’s flour gets dearer at the mill. Producer prices measure that flour bill: what businesses pay for the things they make and pass on. It is an early glimpse of shop prices, so a surprise in it changes what people expect from the next inflation figure.' }],
  [(f, e) => /unemployment|jobless|claimant/i.test(e), { title: 'The queue at the job centre',
    text: 'The unemployment rate is the length of the queue of people looking for work. A small queue means employers have to compete for staff, which pushes wages up, and higher wages can keep inflation going. That is why the central bank watches the queue so closely.' }],
  [(f, e) => /JOBS$|^NFP$/.test(f ?? '') || /payroll|employment change|non-farm|average earnings|earnings/i.test(e), { title: 'The café taking on staff',
    text: 'Think of the economy as a high street of cafés. When customers are pouring in, every café hires more staff and pays more to keep them; when trade dries up, they stop hiring. The jobs report counts how many people the whole high street took on last month, and the wage figure shows how hard the cafés are competing for workers. Both feed straight into what the central bank does next.' }],
  [(f, e) => f === 'RETAIL' || /retail sales/i.test(e), { title: 'The tills at the shopping centre',
    text: 'Retail sales add up what went through the tills across the country’s shops last month. Shoppers are most of the economy, so a busy month says households feel confident and are spending, and a quiet one says they are tightening their belts.' }],
  [(f, e) => f === 'GDP' || /\bgdp\b/i.test(e), { title: 'The school fair’s takings',
    text: 'GDP is the total takings of the whole school fair: every stall, every cake, every raffle ticket, added up. It tells you whether the fair grew on last year. It arrives late and is often revised, so markets usually care more about how it compares with the guess than about the number itself.' }],
  [(f, e) => /pmi|ism|business confidence|sentiment|ifo|zew|gfk/i.test(e), { title: 'Asking the shopkeepers',
    text: 'A survey like this walks down the high street and asks shopkeepers and factory managers one question: is business better or worse than last month? Above 50 means more said better than worse. It is fast and simple, an early read on the economy before the hard numbers arrive.' }],
  [(f, e) => /trade balance|current account/i.test(e), { title: 'The family shopping basket',
    text: 'The trade balance compares what a country earns abroad with what it spends abroad, like a family comparing what its home-made jam earns at the fair with what it spends at other people’s stalls. When a country earns more than it spends, foreigners need more of its currency to pay it.' }],
  [() => true, { title: 'The weather forecast',
    text: 'Markets treat the forecast the way you treat the weather forecast: if rain is expected you have already packed an umbrella, and rain changes nothing. Only the surprise, sunshine when everyone packed umbrellas, makes people change plans. That is why the gap between the number and the forecast matters more than the number itself.' }],
];

/** The explainer story for a release: { title, text }. family: the release study family (js/releasePlaybook.js) or null; kind: 'cb' | 'data'. */
export function storyFor({ family = null, event = '', kind = 'data' } = {}) {
  const hit = STORIES.find(([t]) => t(family ?? null, String(event ?? ''), kind));
  return { ...hit[1] };
}
export const STORY_COUNT = STORIES.length;
