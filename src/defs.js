'use strict';
// Definiciones estáticas del juego (según reglamento y datos extraídos del mod)

const POLICE = ['F', 'C', 'S']; // Federal (rojo), County (azul), SWAT (negro)

const NOTORIETY = {
  A: { levels: 7, penalty: [0, 10, 30, 40, 60, 80, 100], thresholds: [2, 5, 6] }, // 4-5 jugadores (nivel 1 = fila inferior)
  B: { levels: 6, penalty: [0, 10, 30, 50, 80, 100], thresholds: [2, 4, 5] },     // 1-3 jugadores
};

const BIZ = ['casino', 'bar', 'restaurant', 'gym', 'nightclub', 'art'];
const BIZ_GROUP = { casino: 0, bar: 0, restaurant: 0, gym: 1, nightclub: 1, art: 1 };
const GROUPS = [['casino', 'bar', 'restaurant'], ['gym', 'nightclub', 'art']];

// Tarjetas Escape Plan: valores en k$ ('I' = ingreso). Orden: casino,bar,restaurant | gym,nightclub,art | SH1,SH2,SH3
const ESCAPE_PLANS = [
  { casino: 'I', bar: 90, restaurant: 60, gym: 70, nightclub: 'I', art: 80, sh: [50, 100, 'I'] },
  { casino: 90, bar: 60, restaurant: 'I', gym: 'I', nightclub: 80, art: 70, sh: [100, 'I', 50] },
  { casino: 80, bar: 'I', restaurant: 70, gym: 50, nightclub: 100, art: 'I', sh: ['I', 60, 90] },
  { casino: 60, bar: 'I', restaurant: 90, gym: 80, nightclub: 70, art: 'I', sh: ['I', 50, 100] },
  { casino: 100, bar: 'I', restaurant: 50, gym: 90, nightclub: 60, art: 'I', sh: ['I', 80, 70] },
  { casino: 'I', bar: 70, restaurant: 80, gym: 100, nightclub: 'I', art: 50, sh: [60, 90, 'I'] },
  { casino: 50, bar: 100, restaurant: 'I', gym: 'I', nightclub: 90, art: 60, sh: [70, 'I', 80] },
  { casino: 70, bar: 80, restaurant: 'I', gym: 'I', nightclub: 50, art: 100, sh: [90, 'I', 60] },
  { casino: 'I', bar: 50, restaurant: 100, gym: 60, nightclub: 'I', art: 90, sh: [80, 70, 'I'] },
];

const LOCKERS = {
  black: { vals: [0, 70, 70, 100, 100], min: 5, draw: 0 },   // robar = nº de contactos
  green: { vals: [0, 60, 60, 60, 90], min: 1, draw: 1 },     // contactos + 1
  brown: { vals: [0, 80, 110, 110, 110], min: 8, draw: -1 }, // contactos - 1
};
const KEY_COLORS = ['black', 'green', 'brown'];

const EXIT_STACK = [0, 0, 50, 50, 70]; // 2 pilas de 5 fichas
const EXIT_COST = { 2: [0, 10], 3: [0, 5, 10], 4: [0, 5, 10, 10], 5: [0, 5, 5, 10, 10] };

const EQUIP = {
  vest: { cost: 2, avoid: ['F'] },
  hat: { cost: 2, avoid: ['C'] },
  helmet: { cost: 2, avoid: ['S'] },
  gasmask: { cost: 3, avoid: ['S', 'C'] },
};
const EQUIP_COPIES = 4;

const FIXERS = [
  { id: 'firstaid', cost: 1 }, { id: 'telephone', cost: 2 }, { id: 'disguise', cost: 2 }, { id: 'helicopter', cost: 1 },
  { id: 'idcard', cost: 4 }, { id: 'energydrink', cost: 2 }, { id: 'motorcycle', cost: 2 }, { id: 'safe', cost: 3 },
];

// Cartas de contacto (mod: 33). step: 'T' travel, 'A' avoid, 'B' ambos. star = +1 notoriedad al usarla.
const CONTACTS = [];
const addC = (n, id, cost, star, step, extra) => { for (let i = 0; i < n; i++) CONTACTS.push(Object.assign({ id, cost, star, step }, extra || {})); };
addC(1, 'bribeC', 2, false, 'A', { move: 'C' }); addC(1, 'bribeF', 2, false, 'A', { move: 'F' }); addC(1, 'bribeS', 2, false, 'A', { move: 'S' });
addC(1, 'sewer', 2, false, 'T'); addC(3, 'informer', 3, false, 'T'); addC(1, 'medevac', 0, false, 'T');
addC(2, 'medic', 2, false, 'A'); addC(1, 'jetski', 0, false, 'T'); addC(1, 'chopper', 3, false, 'T'); addC(1, 'fixer', 4, false, 'T');
addC(1, 'generalstore', 2, false, 'T'); addC(1, 'gang', 3, false, 'B'); addC(1, 'spy1', 2, false, 'T');
addC(1, 'snitchF', 1, true, 'A', { rm: 'F' }); addC(1, 'snitchC', 1, true, 'A', { rm: 'C' }); addC(1, 'snitchS', 1, true, 'A', { rm: 'S' });
addC(1, 'spy2', 3, true, 'T'); addC(1, 'spy3', 3, true, 'T');
addC(1, 'rallyS', 1, true, 'A', { move: 'S' }); addC(1, 'rallyF', 1, true, 'A', { move: 'F' }); addC(1, 'rallyC', 1, true, 'A', { move: 'C' });
addC(1, 'stunt', 1, true, 'A'); addC(1, 'fighter', 2, true, 'A', { avoid: ['C', 'S'] }); addC(1, 'gang2', 2, true, 'B', { gang: true });
addC(1, 'chopper2', 2, true, 'T'); addC(1, 'boxer', 2, true, 'A', { avoid: ['F', 'S'] }); addC(1, 'fastcar', 3, true, 'A');
addC(1, 'ninja', 2, true, 'A', { avoid: ['F', 'C'] }); addC(1, 'fixer3', 3, true, 'T'); addC(1, 'sewer1', 1, true, 'T');
// ids con sufijo para efectos: normalizar
const CONTACT_KIND = (id) => id.replace(/[CFS]$/, '').replace(/[23]$/, (m) => m).replace('gang2', 'gang').replace('chopper2', 'chopper')
  .replace('fixer3', 'fixer').replace('sewer1', 'sewer');

// Activos de jugador (7): 3 "mover policía", avoid-tile, master key, heal, extra action
const ASSETS = ['extra', 'moveF', 'moveC', 'moveS', 'avoid', 'masterkey', 'heal'];
const ASSET_ITEM_SLOTS = ['moveF', 'moveC', 'moveS'];    // 3 en espacios de objetos (setup: escudos de policía)
const ASSET_CONTACT_SLOTS = ['avoid', 'masterkey', 'heal']; // 3 en espacios de contacto

// Mazo de Sandra: [ubicación, notoriedad(+/-), cubo?, efecto]
const SANDRA = [
  ['sh2', 1, 'sh'], ['sh3', 1, 'sh'], ['storeA', 0, 'storeA'], ['exit2', 0, 'exit'], ['gym', 1, 'biz'], ['sh1', 1, 'sh'], ['art', 1, 'biz'],
  ['restaurant', 1, 'biz'], ['exit3', 0, 'exit'], ['storeB', 0, 'storeB'], ['storeD', 0, 'storeD'], ['nightclub', 1, 'biz'], ['exit1', 0, 'exit'],
  ['casino', 1, 'biz'], ['bar', 1, 'biz'], ['storeC', 0, 'storeC'],
];
// signo de notoriedad de Sandra: + (negocios, tiendas A y C) / - (casas seguras, tiendas B y D, salidas cerradas)
const SANDRA_NOTO = { sh1: -1, sh2: -1, sh3: -1, storeA: 1, storeB: -1, storeC: 1, storeD: -1, exit1: -1, exit2: -1, exit3: -1,
  casino: 1, bar: 1, restaurant: 1, gym: 1, nightclub: 1, art: 1 };

module.exports = { POLICE, NOTORIETY, BIZ, BIZ_GROUP, GROUPS, ESCAPE_PLANS, LOCKERS, KEY_COLORS, EXIT_STACK, EXIT_COST, EQUIP, EQUIP_COPIES,
  FIXERS, CONTACTS, ASSETS, ASSET_ITEM_SLOTS, ASSET_CONTACT_SLOTS, SANDRA, SANDRA_NOTO };
