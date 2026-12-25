// Hotel content and prices. Edit this file to change rooms, menu, parking and rates.
export const HOTEL = { name: 'Nelum Bay', floors: 10, bays: 6 };
export const TYPES = {
  deluxe: { name: 'Garden Deluxe', floors: [1, 4], rate: 38500, size: '38 m²', bed: 'Queen bed', bedW: 1.6, sleeps: 2, wall: '#e4e2da', head: '#b5a48d', note: 'Palm-level balcony above the pool and garden.' },
  premier: { name: 'Ocean Premier', floors: [5, 8], rate: 58000, size: '44 m²', bed: 'King bed', bedW: 1.9, sleeps: 3, wall: '#d9dedb', head: '#7f9693', note: 'Clear of the palms, with the whole bay in view.' },
  suite: { name: 'Nelum Suite', floors: [9, 10], rate: 96000, size: '62 m²', bed: 'Super king bed', bedW: 2.15, sleeps: 4, wall: '#ded7cf', head: '#a08a7e', note: 'Top floors, widest horizon, lounge chair by the glass.' },
};
export const typeOf = f => f <= 4 ? 'deluxe' : f <= 8 ? 'premier' : 'suite';
export const ROOMS = [];
for (let f = 1; f <= HOTEL.floors; f++) for (let b = 1; b <= HOTEL.bays; b++) ROOMS.push({ id: f * 100 + b, floor: f, bay: b, type: typeOf(f) });
export const roomById = id => ROOMS.find(r => r.id === id);

export const LIGHTS = { warm: ['Warm', '#ffb878'], cool: ['Cool', '#dce9ff'], lagoon: ['Lagoon', '#58d6c9'], lotus: ['Lotus', '#ff86b8'] };
export const LINENS = { plaster: ['White', '#f4f3ee'], lagoon: ['Lagoon', '#3f8f92'], lotus: ['Lotus', '#dc7ba3'], leaf: ['Leaf', '#8fae7c'] };
export const DECOR = {
  none: { name: 'No decoration', price: 0 },
  honeymoon: { name: 'Honeymoon', price: 18000, note: 'Petal heart, candles and sparkling wine' },
  birthday: { name: 'Birthday', price: 14000, note: 'Balloons, bunting and a cake' },
};
export const PACKS = {
  breakfast: { name: 'Breakfast', price: 3800, per: 'guest per night', note: 'Hoppers, fruit and Ceylon tea by the sea' },
  candle: { name: 'Candlelight dinner', price: 24000, per: 'stay', note: 'Three courses for two on the deck' },
  welcome: { name: 'Welcome drinks', price: 1500, per: 'guest', note: 'King coconut handed over at reception' },
};
export const MENU = [
  { id: 'rice', cat: 'Meals', name: 'Rice and curry', price: 3400, note: 'Red rice, dhal, beetroot, pol sambol and papadam on banana leaf.', tag: 'Vegan' },
  { id: 'hopper', cat: 'Meals', name: 'Egg hoppers', price: 2200, note: 'Three crisp rice-flour bowls with lunu miris.', tag: 'Vegetarian' },
  { id: 'prawn', cat: 'Meals', name: 'Jaffna prawn curry', price: 5600, note: 'Lagoon prawns in roasted chilli and coconut, served in clay.', tag: 'Hot, contains shellfish' },
  { id: 'coconut', cat: 'Drinks', name: 'King coconut', price: 900, note: 'Thambili, chilled and cut at the table.', tag: 'No added sugar' },
  { id: 'cooler', cat: 'Drinks', name: 'Passion fruit cooler', price: 1600, note: 'Passion fruit, lime, mint and soda.', tag: 'Alcohol free' },
  { id: 'tea', cat: 'Drinks', name: 'Ceylon tea', price: 1100, note: 'Single-estate Nuwara Eliya leaf with ginger.', tag: 'Hot' },
  { id: 'watalappam', cat: 'Desserts', name: 'Watalappam', price: 1700, note: 'Coconut custard with kithul jaggery and cashew.', tag: 'Contains egg and nuts' },
  { id: 'curd', cat: 'Desserts', name: 'Curd and treacle', price: 1500, note: 'Buffalo curd in its clay pot with kithul treacle.', tag: 'Contains dairy' },
  { id: 'pudding', cat: 'Desserts', name: 'Chocolate biscuit pudding', price: 1800, note: 'Layered biscuit and dark chocolate, chilled overnight.', tag: 'Contains dairy and gluten' },
];
export const EV_FEE = 3500, VALET_FEE = 2000;
export const SLOTS = [];
for (const row of ['A', 'B']) for (let i = 1; i <= 10; i++) SLOTS.push({
  id: row + i, row, i, x: 23 + (i - 1) * 2.8, z: row === 'A' ? -11.6 : 1.6,
  ev: row === 'A' && i <= 4, access: row === 'B' && i <= 2,
  taken: [2, 6, 7, 10].includes(i) && row === 'A' || [4, 5, 9].includes(i) && row === 'B',
});
// Things you can inspect inside the room. area = where the marker is visible from.
export const SPOTS = [
  { id: 'bed', area: 'main', p: [4.3, .95, 7.9], title: t => t.bed, text: 'Orthopaedic mattress, 400-thread cotton and four pillows. Change the linen colour in the panel.' },
  { id: 'tv', area: 'main', p: [8.62, 1.5, 8], title: () => '55-inch smart TV', text: 'Netflix and YouTube with your own login, cleared at check-out.', act: ['tv', 'Turn TV on or off'] },
  { id: 'ac', area: 'main', p: [8.5, 2.42, 10], title: () => 'Quiet air conditioning', text: 'Set from 18 to 28 °C. It pauses when the balcony door is open.' },
  { id: 'coffee', area: 'main', p: [8.45, 1.15, 6.45], title: () => 'Coffee machine and minibar', text: 'Six capsules and Ceylon tea restocked daily. Minibar drinks are charged at check-out.' },
  { id: 'wifi', area: 'main', p: [8.45, 1.0, 9.4], title: () => 'High-speed Wi-Fi', text: 'Free in every room, on the balcony and by the pool.' },
  { id: 'curtain', area: 'main', p: [3.75, 1.7, 10.7], title: () => 'Blackout curtains', text: 'Full-height curtains across the glass wall.', act: ['curtain', 'Open or close curtains'] },
  { id: 'shower', area: 'bath', p: [3.75, 2.1, 2.95], title: () => 'Rain shower', text: 'Solar-heated water with a separate hand shower.' },
  { id: 'vanity', area: 'bath', p: [5.2, 1.2, 4.95], title: () => 'Vanity and toiletries', text: 'Hairdryer, robes and coconut-oil soap made in Galle.' },
  { id: 'view', area: 'balcony', p: [5.4, 1.35, 13.1], title: (t, r) => `The view from floor ${r.floor}`, text: 'This is drawn at the height of the room you picked. Choose another floor and it changes.' },
  { id: 'lounger', area: 'balcony', p: [4.2, .7, 12.2], title: () => 'Two loungers', text: 'Shaded until late morning, with sun in the afternoon.' },
];
export const money = n => 'LKR ' + Math.round(n).toLocaleString('en-US');
